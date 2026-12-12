import urllib.error
import uuid

from django.db import DatabaseError
from django.test import SimpleTestCase, TestCase

from matching.integration.dashboard_clients import (
    CountDataError,
    ExternalCountClient,
    extract_count,
)
from matching.integration.http import (
    JsonHttpClient,
    ServiceAuthenticationError,
    ServiceUnavailable,
)
from matching.models import Recommendation
from matching.services.dashboard_service import (
    DashboardUnavailable,
    recommendation_statistics,
)
from matching.tests_dashboard_support import (
    FakeCountClient,
    build_dashboard_service_with_fakes,
    make_recommendation,
)
from matching.tests_integration_support import (
    AGENCY_ID,
    FakeAuthProvider,
    FakeOpener,
    FakeResponse,
)


class ExtractCountTests(SimpleTestCase):

    def test_plain_list_is_counted(self):
        self.assertEqual(
            extract_count([{"id": 1}, {"id": 2}]),
            2,
        )

    def test_empty_list_is_zero(self):
        self.assertEqual(extract_count([]), 0)

    def test_drf_count_is_used(self):
        payload = {
            "count": 42,
            "next": "http://service.test/api/v1/things/?page=2",
            "previous": None,
            "results": [{"id": 1}],
        }

        self.assertEqual(extract_count(payload), 42)

    def test_results_without_count_are_counted_when_single_page(self):
        payload = {
            "next": None,
            "previous": None,
            "results": [{"id": 1}, {"id": 2}],
        }

        self.assertEqual(extract_count(payload), 2)

    def test_results_without_count_and_more_pages_are_rejected(self):
        payload = {
            "next": "http://service.test/api/v1/things/?page=2",
            "results": [{"id": 1}],
        }

        with self.assertRaises(CountDataError):
            extract_count(payload)

    def test_invalid_payloads_are_rejected(self):
        for payload in (None, "text", 3, {"results": "bad"}, {}):
            with self.subTest(payload=payload):
                with self.assertRaises(CountDataError):
                    extract_count(payload)

    def test_negative_count_is_rejected(self):
        with self.assertRaises(CountDataError):
            extract_count({"count": -1})

    def test_boolean_count_is_rejected(self):
        with self.assertRaises(CountDataError):
            extract_count({"count": True})


class ExternalCountClientTests(SimpleTestCase):

    def build_client(self, responses, **kwargs):
        opener = FakeOpener(responses)
        auth = FakeAuthProvider()
        client = ExternalCountClient(
            "http://properties.test",
            "/api/v1/properties/",
            source_name="Properties",
            http_client=JsonHttpClient(
                "http://properties.test",
                auth_provider=auth,
                opener=opener,
                **kwargs,
            ),
        )
        return client, opener, auth

    def test_unpaginated_list_count_reuses_the_phase_four_transport(self):
        client, opener, auth = self.build_client(
            [FakeResponse([{"id": 1}, {"id": 2}, {"id": 3}])],
            timeout=2.5,
        )

        count = client.get_count(AGENCY_ID)

        self.assertEqual(count, 3)
        self.assertEqual(
            opener.calls[0]["url"],
            "http://properties.test/api/v1/properties/",
        )
        self.assertEqual(
            opener.calls[0]["headers"]["Authorization"],
            "Bearer test-service-token",
        )
        self.assertEqual(opener.calls[0]["timeout"], 2.5)
        self.assertEqual(auth.agency_ids, [AGENCY_ID])

    def test_paginated_count_field_is_used(self):
        client, _, _ = self.build_client(
            [
                FakeResponse(
                    {
                        "count": 120,
                        "next": "http://properties.test/x/?page=2",
                        "results": [{"id": 1}],
                    }
                )
            ]
        )

        self.assertEqual(client.get_count(AGENCY_ID), 120)

    def test_invalid_response_format_is_a_service_error(self):
        client, _, _ = self.build_client(
            [FakeResponse({"unexpected": "shape"})]
        )

        with self.assertRaises(CountDataError):
            client.get_count(AGENCY_ID)

    def test_timeout_is_reported_as_service_unavailable(self):
        client, _, _ = self.build_client([TimeoutError()])

        with self.assertRaises(ServiceUnavailable) as context:
            client.get_count(AGENCY_ID)

        self.assertTrue(context.exception.retryable)

    def test_authentication_rejection_is_reported(self):
        error = urllib.error.HTTPError(
            "http://properties.test/api/v1/properties/",
            401,
            "unauthorized",
            None,
            None,
        )
        client, _, _ = self.build_client([error])

        with self.assertRaises(ServiceAuthenticationError):
            client.get_count(AGENCY_ID)


class RecommendationStatisticsTests(TestCase):
    def test_empty_agency_returns_zeroes_and_all_statuses(self):
        other_agency_id = uuid.uuid4()
        make_recommendation(other_agency_id)

        stats = recommendation_statistics(uuid.uuid4())

        self.assertEqual(stats["recommendations_count"], 0)
        self.assertEqual(stats["active_recommendations_count"], 0)
        self.assertEqual(stats["converted_recommendations_count"], 0)
        self.assertEqual(
            stats["recommendations_by_compatibility_state"],
            {"active": 0, "inactive": 0},
        )
        self.assertEqual(
            set(stats["recommendations_by_commercial_status"]),
            {
                "new",
                "contacted",
                "interested",
                "visit_scheduled",
                "negotiation",
            },
        )
        self.assertEqual(
            sum(
                stats["recommendations_by_commercial_status"].values()
            ),
            0,
        )

    def test_only_the_requested_agency_is_counted(self):
        agency_id = uuid.uuid4()
        other_agency_id = uuid.uuid4()
        make_recommendation(agency_id)
        make_recommendation(agency_id)
        make_recommendation(other_agency_id)
        make_recommendation(other_agency_id)
        make_recommendation(other_agency_id)

        stats = recommendation_statistics(agency_id)

        self.assertEqual(stats["recommendations_count"], 2)

    def test_active_and_inactive_are_counted_separately(self):
        agency_id = uuid.uuid4()
        make_recommendation(agency_id)
        make_recommendation(agency_id)
        make_recommendation(
            agency_id,
            compatibility_state=Recommendation.CompatibilityState.INACTIVE,
        )

        stats = recommendation_statistics(agency_id)

        self.assertEqual(stats["recommendations_count"], 3)
        self.assertEqual(stats["active_recommendations_count"], 2)
        self.assertEqual(
            stats["recommendations_by_compatibility_state"],
            {"active": 2, "inactive": 1},
        )

    def test_converted_is_counted_and_never_active(self):
        agency_id = uuid.uuid4()
        make_recommendation(agency_id)
        make_recommendation(agency_id, is_converted=True)

        stats = recommendation_statistics(agency_id)

        self.assertEqual(stats["recommendations_count"], 2)
        self.assertEqual(stats["active_recommendations_count"], 1)
        self.assertEqual(stats["converted_recommendations_count"], 1)
        self.assertEqual(
            stats["recommendations_by_compatibility_state"],
            {"active": 1, "inactive": 1},
        )

    def test_commercial_status_breakdown_matches_model_choices(self):
        agency_id = uuid.uuid4()
        make_recommendation(
            agency_id,
            commercial_status=Recommendation.CommercialStatus.NEW,
        )
        make_recommendation(
            agency_id,
            commercial_status=Recommendation.CommercialStatus.CONTACTED,
        )
        make_recommendation(
            agency_id,
            commercial_status=Recommendation.CommercialStatus.CONTACTED,
        )

        stats = recommendation_statistics(agency_id)

        self.assertEqual(
            stats["recommendations_by_commercial_status"],
            {
                "new": 1,
                "contacted": 2,
                "interested": 0,
                "visit_scheduled": 0,
                "negotiation": 0,
            },
        )
        self.assertEqual(
            set(stats["recommendations_by_commercial_status"]),
            {choice.value for choice in Recommendation.CommercialStatus},
        )


class DashboardServiceTests(TestCase):

    def setUp(self):
        self.agency_id = uuid.uuid4()

    def test_all_sources_available(self):
        service, fakes = build_dashboard_service_with_fakes(
            properties=FakeCountClient(5),
            clients=FakeCountClient(7),
            search_profiles=FakeCountClient(9),
            activities=FakeCountClient(11),
        )
        make_recommendation(self.agency_id)

        payload = service.build(self.agency_id)

        self.assertEqual(payload["data"]["properties_count"], 5)
        self.assertEqual(payload["data"]["clients_count"], 7)
        self.assertEqual(payload["data"]["search_profiles_count"], 9)
        self.assertEqual(payload["data"]["visits_count"], 11)
        self.assertEqual(payload["data"]["recommendations_count"], 1)
        self.assertEqual(payload["data"]["active_recommendations_count"], 1)
        self.assertEqual(
            payload["data"]["converted_recommendations_count"], 0
        )
        self.assertEqual(
            payload["availability"],
            {
                "properties": "available",
                "clients": "available",
                "activities": "available",
            },
        )
        self.assertEqual(payload["errors"], {})

        for fake in fakes.values():
            self.assertEqual(fake.calls, [self.agency_id])

    def test_zero_from_a_source_is_a_legitimate_zero(self):
        service, _ = build_dashboard_service_with_fakes()

        payload = service.build(self.agency_id)

        self.assertEqual(payload["data"]["properties_count"], 0)
        self.assertEqual(payload["data"]["clients_count"], 0)
        self.assertEqual(payload["data"]["visits_count"], 0)
        self.assertEqual(payload["errors"], {})

    def test_properties_unavailable_does_not_break_the_dashboard(self):
        service, fakes = build_dashboard_service_with_fakes(
            properties=FakeCountClient(
                error=ServiceUnavailable("down")
            ),
            clients=FakeCountClient(2),
        )
        make_recommendation(self.agency_id)

        payload = service.build(self.agency_id)

        self.assertIsNone(payload["data"]["properties_count"])
        self.assertEqual(payload["data"]["clients_count"], 2)
        self.assertEqual(payload["data"]["recommendations_count"], 1)
        self.assertEqual(
            payload["availability"]["properties"], "unavailable"
        )
        self.assertEqual(
            payload["availability"]["clients"], "available"
        )
        self.assertIn("properties", payload["errors"])
        self.assertEqual(fakes["properties"].calls, [self.agency_id])

    def test_clients_unavailable_marks_both_clients_counters(self):
        service, fakes = build_dashboard_service_with_fakes(
            clients=FakeCountClient(
                error=ServiceUnavailable("down")
            ),
            search_profiles=FakeCountClient(4),
            properties=FakeCountClient(3),
        )

        payload = service.build(self.agency_id)

        self.assertIsNone(payload["data"]["clients_count"])
        self.assertIsNone(payload["data"]["search_profiles_count"])
        self.assertEqual(payload["data"]["properties_count"], 3)
        self.assertEqual(
            payload["availability"]["clients"], "unavailable"
        )
        # The second call is skipped once the service fails.
        self.assertEqual(fakes["search_profiles"].calls, [])

    def test_search_profiles_unavailable_marks_the_clients_service(self):
        service, _ = build_dashboard_service_with_fakes(
            clients=FakeCountClient(4),
            search_profiles=FakeCountClient(
                error=ServiceUnavailable("down")
            ),
        )

        payload = service.build(self.agency_id)

        self.assertIsNone(payload["data"]["clients_count"])
        self.assertIsNone(payload["data"]["search_profiles_count"])
        self.assertEqual(
            payload["availability"]["clients"], "unavailable"
        )

    def test_activities_unavailable(self):
        service, _ = build_dashboard_service_with_fakes(
            activities=FakeCountClient(
                error=ServiceUnavailable("timeout")
            ),
        )

        payload = service.build(self.agency_id)

        self.assertIsNone(payload["data"]["visits_count"])
        self.assertEqual(
            payload["availability"]["activities"], "unavailable"
        )
        self.assertIn("activities", payload["errors"])

    def test_authentication_failure_is_reported_as_unavailable(self):
        service, _ = build_dashboard_service_with_fakes(
            properties=FakeCountClient(
                error=ServiceAuthenticationError("rejected")
            ),
        )

        payload = service.build(self.agency_id)

        self.assertIsNone(payload["data"]["properties_count"])
        self.assertEqual(
            payload["availability"]["properties"], "unavailable"
        )

    def test_unexpected_client_error_is_reported_as_unavailable(self):
        service, _ = build_dashboard_service_with_fakes(
            properties=FakeCountClient(error=RuntimeError("boom")),
        )

        payload = service.build(self.agency_id)

        self.assertIsNone(payload["data"]["properties_count"])
        self.assertEqual(
            payload["availability"]["properties"], "unavailable"
        )

    def test_local_failure_raises_dashboard_unavailable(self):
        def failing_provider(agency_id):
            raise DatabaseError("database down")

        service, _ = build_dashboard_service_with_fakes(
            statistics_provider=failing_provider,
        )

        with self.assertRaises(DashboardUnavailable):
            service.build(self.agency_id)
