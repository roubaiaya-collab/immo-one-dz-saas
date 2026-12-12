import urllib.error
import uuid

from django.test import SimpleTestCase

from matching.integration.auth import (
    CallableTokenAuthProvider,
    ServiceAuthError,
    StaticTokenAuthProvider,
    UnconfiguredAuthProvider,
    build_auth_provider,
)
from matching.integration.http import (
    JsonHttpClient,
    ResourceNotFound,
    ServiceAuthenticationError,
    ServiceResponseError,
    ServiceUnavailable,
)
from matching.integration.properties import (
    PropertiesApiClient,
    PropertyDataError,
    normalize_property,
)
from matching.integration.search_profiles import (
    SearchProfileDataError,
    SearchProfilesApiClient,
    is_active,
    normalize_search_profile,
)
from matching.tests_integration_support import (
    AGENCY_ID,
    CLIENT_ID,
    OTHER_AGENCY_ID,
    PROFILE_ID,
    PROPERTY_ID,
    FakeAuthProvider,
    FakeOpener,
    FakeResponse,
    property_api_payload,
    search_profile_api_payload,
)


def http_error(status_code):
    return urllib.error.HTTPError(
        "http://service.test/resource",
        status_code,
        "error",
        None,
        None,
    )


class AuthProviderTests(SimpleTestCase):

    def test_static_provider_returns_bearer_header(self):
        provider = StaticTokenAuthProvider(" token-value ")

        self.assertEqual(
            provider.get_authorization_header(AGENCY_ID),
            "Bearer token-value",
        )

    def test_static_provider_without_token_fails_loudly(self):
        provider = StaticTokenAuthProvider("")

        self.assertFalse(provider.is_configured)
        with self.assertRaises(ServiceAuthError):
            provider.get_authorization_header()

    def test_callable_provider_receives_agency(self):
        received = []
        provider = CallableTokenAuthProvider(
            lambda agency_id: received.append(agency_id) or "abc"
        )

        header = provider.get_authorization_header(AGENCY_ID)

        self.assertEqual(header, "Bearer abc")
        self.assertEqual(received, [AGENCY_ID])

    def test_callable_provider_rejects_empty_token(self):
        provider = CallableTokenAuthProvider(lambda agency_id: "")

        with self.assertRaises(ServiceAuthError):
            provider.get_authorization_header()

    def test_unconfigured_provider_never_sends_a_request(self):
        provider = UnconfiguredAuthProvider()

        self.assertFalse(provider.is_configured)
        with self.assertRaises(ServiceAuthError):
            provider.get_authorization_header(AGENCY_ID)

    def test_build_auth_provider_prefers_callable(self):
        provider = build_auth_provider(
            token="ignored",
            token_provider=lambda agency_id: "dynamic",
        )

        self.assertEqual(
            provider.get_authorization_header(),
            "Bearer dynamic",
        )

    def test_build_auth_provider_uses_token(self):
        provider = build_auth_provider(token="configured")

        self.assertEqual(
            provider.get_authorization_header(),
            "Bearer configured",
        )

    def test_build_auth_provider_without_credentials_is_unconfigured(self):
        provider = build_auth_provider(token="")

        self.assertFalse(provider.is_configured)


class JsonHttpClientTests(SimpleTestCase):

    def make_client(self, responses, **kwargs):
        opener = FakeOpener(responses)
        client = JsonHttpClient(
            "http://service.test:8003",
            auth_provider=FakeAuthProvider(),
            opener=opener,
            **kwargs,
        )
        return client, opener

    def test_get_json_sends_auth_and_timeout(self):
        client, opener = self.make_client(
            [FakeResponse({"id": "1"})],
            timeout=2.5,
        )

        payload = client.get_json(
            "/api/v1/thing/",
            params={"agency_id": str(AGENCY_ID)},
            agency_id=AGENCY_ID,
        )

        self.assertEqual(payload, {"id": "1"})
        call = opener.calls[0]
        self.assertEqual(
            call["url"],
            "http://service.test:8003/api/v1/thing/"
            f"?agency_id={AGENCY_ID}",
        )
        self.assertEqual(
            call["headers"]["Authorization"],
            "Bearer test-service-token",
        )
        self.assertEqual(call["timeout"], 2.5)

    def test_http_404_is_permanent(self):
        client, _ = self.make_client([http_error(404)])

        with self.assertRaises(ResourceNotFound) as context:
            client.get_json("/missing/")

        self.assertFalse(context.exception.retryable)
        self.assertEqual(context.exception.status_code, 404)

    def test_http_500_is_retryable(self):
        client, _ = self.make_client([http_error(500)])

        with self.assertRaises(ServiceUnavailable) as context:
            client.get_json("/broken/")

        self.assertTrue(context.exception.retryable)

    def test_http_400_is_permanent(self):
        client, _ = self.make_client([http_error(400)])

        with self.assertRaises(ServiceResponseError) as context:
            client.get_json("/bad-request/")

        self.assertFalse(context.exception.retryable)

    def test_http_401_raises_authentication_error(self):
        client, _ = self.make_client([http_error(401)])

        with self.assertRaises(ServiceAuthenticationError):
            client.get_json("/private/")

    def test_timeout_is_retryable(self):
        client, _ = self.make_client([TimeoutError()])

        with self.assertRaises(ServiceUnavailable) as context:
            client.get_json("/slow/")

        self.assertTrue(context.exception.retryable)

    def test_invalid_json_is_permanent(self):
        client, _ = self.make_client(
            [FakeResponse(raw=b"not-json")]
        )

        with self.assertRaises(ServiceResponseError) as context:
            client.get_json("/broken/")

        self.assertFalse(context.exception.retryable)

    def test_unconfigured_auth_blocks_the_request(self):
        opener = FakeOpener([FakeResponse({})])
        client = JsonHttpClient(
            "http://service.test",
            auth_provider=UnconfiguredAuthProvider(),
            opener=opener,
        )

        with self.assertRaises(ServiceAuthenticationError):
            client.get_json("/thing/")

        self.assertEqual(opener.calls, [])

    def test_pagination_follows_next_link(self):
        next_url = (
            "http://service.test:8003/api/v1/things/?page=2"
        )
        client, opener = self.make_client(
            [
                FakeResponse(
                    {
                        "count": 2,
                        "next": next_url,
                        "previous": None,
                        "results": [{"id": "1"}],
                    }
                ),
                FakeResponse(
                    {
                        "count": 2,
                        "next": None,
                        "previous": None,
                        "results": [{"id": "2"}],
                    }
                ),
            ]
        )

        results = client.get_paginated_results("/api/v1/things/")

        self.assertEqual(results, [{"id": "1"}, {"id": "2"}])
        self.assertEqual(opener.calls[1]["url"], next_url)

    def test_pagination_rejects_foreign_origin(self):
        client, _ = self.make_client(
            [
                FakeResponse(
                    {
                        "count": 1,
                        "next": "http://evil.test/api/v1/things/",
                        "results": [],
                    }
                ),
            ]
        )

        with self.assertRaises(ServiceResponseError):
            client.get_paginated_results("/api/v1/things/")

    def test_pagination_limit_is_enforced(self):
        next_url = "http://service.test:8003/api/v1/things/?page=2"
        client, _ = self.make_client(
            [
                FakeResponse(
                    {
                        "next": next_url,
                        "results": [],
                    }
                ),
            ],
            max_pages=1,
        )

        with self.assertRaises(ServiceResponseError):
            client.get_paginated_results("/api/v1/things/")

    def test_plain_list_response_is_supported(self):
        client, _ = self.make_client(
            [FakeResponse([{"id": "1"}])]
        )

        self.assertEqual(
            client.get_paginated_results("/api/v1/things/"),
            [{"id": "1"}],
        )


class PropertiesNormalizationTests(SimpleTestCase):

    def test_full_property_is_normalized(self):
        data = normalize_property(
            property_api_payload(
                features={"parking": True, "balcony": False}
            ),
            PROPERTY_ID,
        )

        self.assertEqual(data["id"], str(PROPERTY_ID))
        self.assertEqual(data["agency_id"], str(AGENCY_ID))
        self.assertEqual(data["municipality"], "Bab Ezzouar")
        self.assertEqual(data["region"], "Algiers")
        self.assertEqual(data["property_type"], "apartment")
        self.assertTrue(data["published"])
        self.assertTrue(data["available"])
        self.assertEqual(data["features"]["parking"], True)

    def test_amenities_list_becomes_features(self):
        data = normalize_property(
            property_api_payload(amenities=["parking", "balcony"]),
            PROPERTY_ID,
        )

        self.assertEqual(
            data["features"],
            {"parking": True, "balcony": True},
        )

    def test_archived_property_is_not_published_or_available(self):
        data = normalize_property(
            property_api_payload(status="archived"),
            PROPERTY_ID,
        )

        self.assertFalse(data["published"])
        self.assertFalse(data["available"])

    def test_reserved_property_is_published_but_not_available(self):
        data = normalize_property(
            property_api_payload(status="reserved"),
            PROPERTY_ID,
        )

        self.assertTrue(data["published"])
        self.assertFalse(data["available"])

    def test_explicit_booleans_win(self):
        data = normalize_property(
            property_api_payload(
                status="archived",
                published=True,
                available=True,
            ),
            PROPERTY_ID,
        )

        self.assertTrue(data["published"])
        self.assertTrue(data["available"])

    def test_property_identifier_mismatch_is_rejected(self):
        raw = property_api_payload(
            property_id=OTHER_AGENCY_ID
        )

        with self.assertRaises(PropertyDataError):
            normalize_property(raw, PROPERTY_ID)

    def test_missing_identifier_falls_back_to_requested_id(self):
        raw = property_api_payload()
        del raw["id"]

        data = normalize_property(raw, PROPERTY_ID)

        self.assertEqual(data["id"], str(PROPERTY_ID))

    def test_invalid_agency_identifier_is_rejected(self):
        with self.assertRaises(PropertyDataError):
            normalize_property(
                property_api_payload(agency_id="bad"),
                PROPERTY_ID,
            )

    def test_client_uses_property_path_and_agency(self):
        opener = FakeOpener(
            [FakeResponse(property_api_payload())]
        )
        auth = FakeAuthProvider()
        client = PropertiesApiClient(
            "http://properties.test",
            auth_provider=auth,
            http_client=JsonHttpClient(
                "http://properties.test",
                auth_provider=auth,
                opener=opener,
            ),
        )

        data = client.get_property(PROPERTY_ID, agency_id=AGENCY_ID)

        self.assertEqual(data["id"], str(PROPERTY_ID))
        self.assertIn(str(PROPERTY_ID), opener.calls[0]["url"])
        self.assertEqual(auth.agency_ids, [AGENCY_ID])


class SearchProfileNormalizationTests(SimpleTestCase):

    def test_active_flags(self):
        self.assertTrue(is_active({"is_active": True}))
        self.assertFalse(is_active({"is_active": False}))
        self.assertTrue(is_active({"active": True}))
        self.assertTrue(is_active({"status": "active"}))
        self.assertFalse(is_active({"status": "archived"}))
        self.assertFalse(is_active({}))

    def test_criteria_can_be_nested_or_direct(self):
        nested = normalize_search_profile(
            search_profile_api_payload()
        )
        direct = normalize_search_profile(
            {
                "id": str(PROFILE_ID),
                "client_id": str(CLIENT_ID),
                "is_active": True,
                "budget": {"maximum": 1000},
                "location": {"municipality": "Algiers"},
            }
        )

        self.assertIn("budget", nested.criteria)
        self.assertIn("budget", direct.criteria)
        self.assertIn("location", direct.criteria)
        self.assertNotIn("is_active", direct.criteria)

    def test_invalid_criteria_is_rejected(self):
        with self.assertRaises(SearchProfileDataError):
            normalize_search_profile(
                search_profile_api_payload(criteria="bad")
            )

    def test_missing_client_is_rejected(self):
        payload = search_profile_api_payload()
        del payload["client_id"]

        with self.assertRaises(SearchProfileDataError):
            normalize_search_profile(payload)

    def test_client_filters_inactive_and_foreign_profiles(self):
        opener = FakeOpener(
            [
                FakeResponse(
                    {
                        "count": 3,
                        "next": None,
                        "previous": None,
                        "results": [
                            search_profile_api_payload(
                                agency_id=AGENCY_ID
                            ),
                            search_profile_api_payload(
                                profile_id=OTHER_AGENCY_ID,
                                client_id=uuid.UUID(
                                    "66666666-6666-6666-6666-666666666666"
                                ),
                                is_active=False,
                            ),
                            search_profile_api_payload(
                                profile_id=OTHER_AGENCY_ID,
                                client_id=uuid.UUID(
                                    "77777777-7777-7777-7777-777777777777"
                                ),
                                agency_id=OTHER_AGENCY_ID,
                            ),
                        ],
                    }
                )
            ]
        )
        auth = FakeAuthProvider()
        client = SearchProfilesApiClient(
            "http://clients.test",
            auth_provider=auth,
            http_client=JsonHttpClient(
                "http://clients.test",
                auth_provider=auth,
                opener=opener,
            ),
        )

        profiles = client.list_active_profiles(AGENCY_ID)

        self.assertEqual(len(profiles), 1)
        self.assertEqual(profiles[0].id, PROFILE_ID)
        self.assertEqual(auth.agency_ids, [AGENCY_ID])

    def test_malformed_profile_fails_the_call(self):
        opener = FakeOpener(
            [
                FakeResponse(
                    {
                        "next": None,
                        "results": [
                            {
                                "id": "bad",
                                "client_id": "bad",
                                "is_active": True,
                            }
                        ],
                    }
                )
            ]
        )
        client = SearchProfilesApiClient(
            "http://clients.test",
            auth_provider=FakeAuthProvider(),
            http_client=JsonHttpClient(
                "http://clients.test",
                auth_provider=FakeAuthProvider(),
                opener=opener,
            ),
        )

        with self.assertRaises(SearchProfileDataError):
            client.list_active_profiles(AGENCY_ID)


class ClientErrorPropagationTests(SimpleTestCase):

    def test_properties_http_error_propagates_with_retry_flag(self):
        opener = FakeOpener([http_error(503)])
        client = PropertiesApiClient(
            "http://properties.test",
            auth_provider=FakeAuthProvider(),
            http_client=JsonHttpClient(
                "http://properties.test",
                auth_provider=FakeAuthProvider(),
                opener=opener,
            ),
        )

        with self.assertRaises(ServiceUnavailable):
            client.get_property(PROPERTY_ID, agency_id=AGENCY_ID)

    def test_search_profiles_http_error_propagates(self):
        opener = FakeOpener([http_error(404)])
        client = SearchProfilesApiClient(
            "http://clients.test",
            auth_provider=FakeAuthProvider(),
            http_client=JsonHttpClient(
                "http://clients.test",
                auth_provider=FakeAuthProvider(),
                opener=opener,
            ),
        )

        with self.assertRaises(ResourceNotFound):
            client.list_active_profiles(AGENCY_ID)
