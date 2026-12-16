import uuid
from decimal import Decimal

from django.test import override_settings
from rest_framework.test import APITestCase

from matching.models import (
    PropertyExclusion,
    Recommendation,
    RecommendationHistory,
    RejectionReason,
    ScoringConfiguration,
)
from matching.services.scoring_configuration_service import (
    ensure_default_configuration,
)
from matching.tests_api_support import (
    FULL_PROFILE,
    agency_headers,
    create_recommendation,
    make_property,
)
from matching.tests_auth_support import (
    PUBLIC_KEY_PEM,
    generate_key_pair,
    issue_token,
)

MATCHING_RUN_URL = "/api/v1/matching/run/"
RECOMMENDATION_LIST_URL = "/api/v1/recommendations/"
REJECTION_REASON_LIST_URL = "/api/v1/rejection-reasons/"


def recommendation_detail_url(recommendation_id):
    return f"/api/v1/recommendations/{recommendation_id}/"


def recommendation_history_url(recommendation_id):
    return f"/api/v1/recommendations/{recommendation_id}/history/"


def recommendation_commercial_status_url(recommendation_id):
    return (
        f"/api/v1/recommendations/{recommendation_id}"
        "/commercial-status/"
    )


def recommendation_convert_url(recommendation_id):
    return f"/api/v1/recommendations/{recommendation_id}/convert/"


def recommendation_reject_url(recommendation_id):
    return f"/api/v1/recommendations/{recommendation_id}/reject/"


def exclusion_cancel_url(exclusion_id):
    return f"/api/v1/exclusions/{exclusion_id}/cancel/"


def create_stored_recommendation(
    agency_id,
    client_id=None,
    property_id=None,
    **overrides,
):
    values = {
        "agency_id": agency_id,
        "client_id": client_id or uuid.uuid4(),
        "property_id": property_id or uuid.uuid4(),
        "score": Decimal("60.00"),
        "compatibility_state": "active",
        "inactive_reason": None,
        "commercial_status": "new",
    }
    values.update(overrides)
    return Recommendation.objects.create(**values)


def create_rejection_reason(
    agency_id=None,
    label="Reason",
    is_active=True,
):
    reason_type = (
        RejectionReason.ReasonType.SYSTEM
        if agency_id is None
        else RejectionReason.ReasonType.AGENCY
    )
    return RejectionReason.objects.create(
        agency_id=agency_id,
        label=label,
        reason_type=reason_type,
        is_active=is_active,
    )


@override_settings(JWT_PUBLIC_KEY=PUBLIC_KEY_PEM)
class MatchingApiTests(APITestCase):

    def setUp(self):
        ensure_default_configuration()
        self.agency_id = uuid.uuid4()
        self.client_id = uuid.uuid4()

    def payload(self, **overrides):
        data = {
            "client_id": str(self.client_id),
            "client_profile": FULL_PROFILE,
            "properties": [make_property()],
        }
        data.update(overrides)
        return data

    def test_valid_run_returns_recommendations(self):
        response = self.client.post(
            MATCHING_RUN_URL,
            self.payload(),
            format="json",
            **agency_headers(self.agency_id),
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)

        result = response.data["results"][0]
        self.assertEqual(result["client_id"], str(self.client_id))
        self.assertEqual(result["agency_id"], str(self.agency_id))
        self.assertEqual(result["compatibility_state"], "active")
        self.assertEqual(result["score"], "100.00")

        self.assertEqual(Recommendation.objects.count(), 1)

    def test_multiple_properties_create_multiple_results(self):
        response = self.client.post(
            MATCHING_RUN_URL,
            self.payload(
                properties=[
                    make_property(),
                    make_property(price=1500),
                    make_property(price=5000),
                ]
            ),
            format="json",
            **agency_headers(self.agency_id),
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 3)
        self.assertEqual(Recommendation.objects.count(), 3)

    def test_missing_authentication_is_rejected(self):
        response = self.client.post(
            MATCHING_RUN_URL,
            self.payload(),
            format="json",
        )

        self.assertEqual(response.status_code, 401)
        self.assertIn("detail", response.data)
        self.assertEqual(Recommendation.objects.count(), 0)

    def test_invalid_agency_claim_is_rejected(self):
        response = self.client.post(
            MATCHING_RUN_URL,
            self.payload(),
            format="json",
            **agency_headers("not-a-uuid"),
        )

        self.assertEqual(response.status_code, 401)
        self.assertIn("detail", response.data)
        self.assertEqual(Recommendation.objects.count(), 0)

    def test_missing_agency_claim_is_rejected(self):
        response = self.client.post(
            MATCHING_RUN_URL,
            self.payload(),
            format="json",
            **agency_headers(None),
        )

        self.assertEqual(response.status_code, 403)
        self.assertIn("detail", response.data)
        self.assertEqual(Recommendation.objects.count(), 0)

    def test_invalid_client_id_is_rejected(self):
        response = self.client.post(
            MATCHING_RUN_URL,
            self.payload(client_id="not-a-uuid"),
            format="json",
            **agency_headers(self.agency_id),
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("client_id", response.data)

    def test_missing_client_id_is_rejected(self):
        payload = self.payload()
        del payload["client_id"]

        response = self.client.post(
            MATCHING_RUN_URL,
            payload,
            format="json",
            **agency_headers(self.agency_id),
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("client_id", response.data)

    def test_missing_client_profile_is_rejected(self):
        payload = self.payload()
        del payload["client_profile"]

        response = self.client.post(
            MATCHING_RUN_URL,
            payload,
            format="json",
            **agency_headers(self.agency_id),
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("client_profile", response.data)

    def test_empty_properties_is_rejected(self):
        response = self.client.post(
            MATCHING_RUN_URL,
            self.payload(properties=[]),
            format="json",
            **agency_headers(self.agency_id),
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("properties", response.data)

    def test_invalid_property_id_is_rejected(self):
        response = self.client.post(
            MATCHING_RUN_URL,
            self.payload(
                properties=[make_property(id="not-a-uuid")]
            ),
            format="json",
            **agency_headers(self.agency_id),
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("properties", response.data)

    def test_invalid_numeric_property_value_is_rejected(self):
        response = self.client.post(
            MATCHING_RUN_URL,
            self.payload(properties=[make_property(price=-5)]),
            format="json",
            **agency_headers(self.agency_id),
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("properties", response.data)

    def test_body_agency_id_cannot_override_token_agency(self):
        response = self.client.post(
            MATCHING_RUN_URL,
            self.payload(agency_id=str(uuid.uuid4())),
            format="json",
            **agency_headers(self.agency_id),
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("agency_id", response.data)
        self.assertEqual(Recommendation.objects.count(), 0)

    def test_body_agency_id_matching_token_is_accepted(self):
        response = self.client.post(
            MATCHING_RUN_URL,
            self.payload(agency_id=str(self.agency_id)),
            format="json",
            **agency_headers(self.agency_id),
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(
            Recommendation.objects.get().agency_id,
            self.agency_id,
        )

    def test_super_admin_without_agency_claim_is_forbidden(self):
        response = self.client.post(
            MATCHING_RUN_URL,
            self.payload(),
            format="json",
            **agency_headers(None, role="super_admin"),
        )

        self.assertEqual(response.status_code, 403)
        self.assertIn("detail", response.data)
        self.assertEqual(Recommendation.objects.count(), 0)

    def test_missing_active_configuration_is_rejected(self):
        configuration = ScoringConfiguration.objects.get(is_active=True)
        configuration.weights.all().delete()
        configuration.delete()

        response = self.client.post(
            MATCHING_RUN_URL,
            self.payload(),
            format="json",
            **agency_headers(self.agency_id),
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("detail", response.data)
        self.assertEqual(Recommendation.objects.count(), 0)


@override_settings(JWT_PUBLIC_KEY=PUBLIC_KEY_PEM)
class RecommendationListApiTests(APITestCase):

    def setUp(self):
        self.agency_id = uuid.uuid4()
        self.other_agency_id = uuid.uuid4()
        self.client_id = uuid.uuid4()

    def test_lists_only_own_agency_recommendations(self):
        own = create_stored_recommendation(
            self.agency_id,
            client_id=self.client_id,
        )
        create_stored_recommendation(self.other_agency_id)

        response = self.client.get(
            RECOMMENDATION_LIST_URL,
            **agency_headers(self.agency_id),
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(
            response.data["results"][0]["id"],
            str(own.id),
        )

    def test_missing_authentication_is_rejected(self):
        response = self.client.get(RECOMMENDATION_LIST_URL)

        self.assertEqual(response.status_code, 401)
        self.assertIn("detail", response.data)

    def test_invalid_agency_claim_is_rejected(self):
        response = self.client.get(
            RECOMMENDATION_LIST_URL,
            **agency_headers("bad-uuid"),
        )

        self.assertEqual(response.status_code, 401)

    def test_missing_agency_claim_is_rejected(self):
        response = self.client.get(
            RECOMMENDATION_LIST_URL,
            **agency_headers(None),
        )

        self.assertEqual(response.status_code, 403)

    def test_filters_by_client(self):
        matching = create_stored_recommendation(
            self.agency_id,
            client_id=self.client_id,
        )
        create_stored_recommendation(self.agency_id)

        response = self.client.get(
            RECOMMENDATION_LIST_URL,
            {"client_id": str(self.client_id)},
            **agency_headers(self.agency_id),
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(
            response.data["results"][0]["id"],
            str(matching.id),
        )

    def test_filters_by_property(self):
        property_id = uuid.uuid4()
        matching = create_stored_recommendation(
            self.agency_id,
            property_id=property_id,
        )
        create_stored_recommendation(self.agency_id)

        response = self.client.get(
            RECOMMENDATION_LIST_URL,
            {"property_id": str(property_id)},
            **agency_headers(self.agency_id),
        )

        self.assertEqual(response.data["count"], 1)
        self.assertEqual(
            response.data["results"][0]["id"],
            str(matching.id),
        )

    def test_filters_by_compatibility_state(self):
        create_stored_recommendation(self.agency_id)
        inactive = create_stored_recommendation(
            self.agency_id,
            score=None,
            compatibility_state="inactive",
            inactive_reason="insufficient_data",
        )

        response = self.client.get(
            RECOMMENDATION_LIST_URL,
            {"compatibility_state": "inactive"},
            **agency_headers(self.agency_id),
        )

        self.assertEqual(response.data["count"], 1)
        self.assertEqual(
            response.data["results"][0]["id"],
            str(inactive.id),
        )

    def test_filters_by_commercial_status(self):
        create_stored_recommendation(self.agency_id)
        interested = create_stored_recommendation(
            self.agency_id,
            commercial_status="interested",
        )

        response = self.client.get(
            RECOMMENDATION_LIST_URL,
            {"commercial_status": "interested"},
            **agency_headers(self.agency_id),
        )

        self.assertEqual(response.data["count"], 1)
        self.assertEqual(
            response.data["results"][0]["id"],
            str(interested.id),
        )

    def test_filters_by_converted_state(self):
        create_stored_recommendation(self.agency_id)
        converted = create_stored_recommendation(
            self.agency_id,
            compatibility_state="inactive",
            inactive_reason="converted",
            is_converted=True,
        )

        response = self.client.get(
            RECOMMENDATION_LIST_URL,
            {"is_converted": "true"},
            **agency_headers(self.agency_id),
        )

        self.assertEqual(response.data["count"], 1)
        self.assertEqual(
            response.data["results"][0]["id"],
            str(converted.id),
        )

    def test_invalid_filter_value_is_rejected(self):
        response = self.client.get(
            RECOMMENDATION_LIST_URL,
            {"compatibility_state": "unknown"},
            **agency_headers(self.agency_id),
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("compatibility_state", response.data)

    def test_invalid_filter_uuid_is_rejected(self):
        response = self.client.get(
            RECOMMENDATION_LIST_URL,
            {"client_id": "not-a-uuid"},
            **agency_headers(self.agency_id),
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("client_id", response.data)

    def test_results_are_paginated(self):
        for _ in range(25):
            create_stored_recommendation(self.agency_id)

        first_page = self.client.get(
            RECOMMENDATION_LIST_URL,
            **agency_headers(self.agency_id),
        )
        second_page = self.client.get(
            RECOMMENDATION_LIST_URL,
            {"page": 2},
            **agency_headers(self.agency_id),
        )

        self.assertEqual(first_page.status_code, 200)
        self.assertEqual(first_page.data["count"], 25)
        self.assertEqual(len(first_page.data["results"]), 20)
        self.assertEqual(len(second_page.data["results"]), 5)

    def test_results_are_ordered_by_score_descending_without_score_last(self):
        low = create_stored_recommendation(
            self.agency_id,
            score=Decimal("55.00"),
        )
        high = create_stored_recommendation(
            self.agency_id,
            score=Decimal("95.00"),
        )
        unscored = create_stored_recommendation(
            self.agency_id,
            score=None,
            compatibility_state="inactive",
            inactive_reason="insufficient_data",
        )

        response = self.client.get(
            RECOMMENDATION_LIST_URL,
            **agency_headers(self.agency_id),
        )

        self.assertEqual(
            [result["id"] for result in response.data["results"]],
            [str(high.id), str(low.id), str(unscored.id)],
        )


@override_settings(JWT_PUBLIC_KEY=PUBLIC_KEY_PEM)
class RecommendationDetailApiTests(APITestCase):

    def setUp(self):
        self.agency_id = uuid.uuid4()
        self.recommendation = create_stored_recommendation(
            self.agency_id
        )

    def test_returns_own_recommendation(self):
        response = self.client.get(
            recommendation_detail_url(self.recommendation.id),
            **agency_headers(self.agency_id),
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.data["id"],
            str(self.recommendation.id),
        )
        self.assertEqual(
            response.data["agency_id"],
            str(self.agency_id),
        )
        self.assertEqual(response.data["score"], "60.00")
        self.assertIn("created_at", response.data)
        self.assertIn("updated_at", response.data)

    def test_missing_authentication_is_rejected(self):
        response = self.client.get(
            recommendation_detail_url(self.recommendation.id)
        )

        self.assertEqual(response.status_code, 401)

    def test_other_agency_recommendation_is_not_found(self):
        response = self.client.get(
            recommendation_detail_url(self.recommendation.id),
            **agency_headers(uuid.uuid4()),
        )

        self.assertEqual(response.status_code, 404)

    def test_unknown_recommendation_is_not_found(self):
        response = self.client.get(
            recommendation_detail_url(uuid.uuid4()),
            **agency_headers(self.agency_id),
        )

        self.assertEqual(response.status_code, 404)


@override_settings(JWT_PUBLIC_KEY=PUBLIC_KEY_PEM)
class RecommendationHistoryApiTests(APITestCase):

    def setUp(self):
        ensure_default_configuration()
        self.agency_id = uuid.uuid4()
        self.actor_id = uuid.uuid4()

    def test_empty_history_returns_empty_list(self):
        recommendation = create_stored_recommendation(self.agency_id)

        response = self.client.get(
            recommendation_history_url(recommendation.id),
            **agency_headers(self.agency_id),
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, [])

    def test_returns_history_in_chronological_order(self):
        recommendation = create_recommendation(
            agency_id=self.agency_id,
            client_id=uuid.uuid4(),
        )

        self.client.patch(
            recommendation_commercial_status_url(recommendation.id),
            {"commercial_status": "contacted"},
            format="json",
            **agency_headers(self.agency_id, self.actor_id),
        )
        self.client.post(
            recommendation_convert_url(recommendation.id),
            format="json",
            **agency_headers(self.agency_id, self.actor_id),
        )

        response = self.client.get(
            recommendation_history_url(recommendation.id),
            **agency_headers(self.agency_id),
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [entry["event_type"] for entry in response.data],
            ["created", "commercial_status_changed", "converted"],
        )

    def test_other_agency_history_is_not_found(self):
        other = create_stored_recommendation(uuid.uuid4())

        response = self.client.get(
            recommendation_history_url(other.id),
            **agency_headers(self.agency_id),
        )

        self.assertEqual(response.status_code, 404)

    def test_missing_authentication_is_rejected(self):
        recommendation = create_stored_recommendation(self.agency_id)

        response = self.client.get(
            recommendation_history_url(recommendation.id)
        )

        self.assertEqual(response.status_code, 401)


@override_settings(JWT_PUBLIC_KEY=PUBLIC_KEY_PEM)
class CommercialStatusApiTests(APITestCase):

    def setUp(self):
        ensure_default_configuration()
        self.agency_id = uuid.uuid4()
        self.actor_id = uuid.uuid4()
        self.recommendation = create_recommendation(
            agency_id=self.agency_id,
            client_id=uuid.uuid4(),
        )

    def test_missing_authentication_is_rejected(self):
        response = self.client.patch(
            recommendation_commercial_status_url(
                self.recommendation.id
            ),
            {"commercial_status": "contacted"},
            format="json",
        )

        self.assertEqual(response.status_code, 401)

    def test_valid_status_update(self):
        response = self.client.patch(
            recommendation_commercial_status_url(
                self.recommendation.id
            ),
            {"commercial_status": "contacted"},
            format="json",
            **agency_headers(self.agency_id, self.actor_id),
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.data["commercial_status"],
            "contacted",
        )

        history = RecommendationHistory.objects.filter(
            recommendation=self.recommendation,
            event_type="commercial_status_changed",
        ).get()
        self.assertEqual(history.previous_commercial_status, "new")
        self.assertEqual(history.new_commercial_status, "contacted")
        self.assertEqual(history.actor_id, self.actor_id)

    def test_invalid_status_is_rejected(self):
        response = self.client.patch(
            recommendation_commercial_status_url(
                self.recommendation.id
            ),
            {"commercial_status": "sold"},
            format="json",
            **agency_headers(self.agency_id, self.actor_id),
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("commercial_status", response.data)

    def test_missing_status_is_rejected(self):
        response = self.client.patch(
            recommendation_commercial_status_url(
                self.recommendation.id
            ),
            {},
            format="json",
            **agency_headers(self.agency_id, self.actor_id),
        )

        self.assertEqual(response.status_code, 400)

    def test_converted_recommendation_cannot_change_status(self):
        self.client.post(
            recommendation_convert_url(self.recommendation.id),
            format="json",
            **agency_headers(self.agency_id, self.actor_id),
        )

        response = self.client.patch(
            recommendation_commercial_status_url(
                self.recommendation.id
            ),
            {"commercial_status": "contacted"},
            format="json",
            **agency_headers(self.agency_id, self.actor_id),
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("detail", response.data)

    def test_other_agency_recommendation_is_not_found(self):
        response = self.client.patch(
            recommendation_commercial_status_url(
                self.recommendation.id
            ),
            {"commercial_status": "contacted"},
            format="json",
            **agency_headers(uuid.uuid4(), self.actor_id),
        )

        self.assertEqual(response.status_code, 404)

    def test_actor_identity_comes_from_token_not_header(self):
        spoofed_actor_id = uuid.uuid4()

        response = self.client.patch(
            recommendation_commercial_status_url(
                self.recommendation.id
            ),
            {"commercial_status": "contacted"},
            format="json",
            HTTP_X_ACTOR_ID=str(spoofed_actor_id),
            **agency_headers(self.agency_id, self.actor_id),
        )

        self.assertEqual(response.status_code, 200)

        history = RecommendationHistory.objects.get(
            recommendation=self.recommendation,
            event_type="commercial_status_changed",
        )
        self.assertEqual(history.actor_id, self.actor_id)
        self.assertNotEqual(history.actor_id, spoofed_actor_id)


@override_settings(JWT_PUBLIC_KEY=PUBLIC_KEY_PEM)
class ConversionApiTests(APITestCase):

    def setUp(self):
        ensure_default_configuration()
        self.agency_id = uuid.uuid4()
        self.actor_id = uuid.uuid4()
        self.recommendation = create_recommendation(
            agency_id=self.agency_id,
            client_id=uuid.uuid4(),
        )

    def test_successful_conversion(self):
        response = self.client.post(
            recommendation_convert_url(self.recommendation.id),
            format="json",
            **agency_headers(self.agency_id, self.actor_id),
        )

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["is_converted"])
        self.assertEqual(
            response.data["compatibility_state"],
            "inactive",
        )
        self.assertEqual(
            response.data["inactive_reason"],
            "converted",
        )
        self.assertIsNotNone(response.data["converted_at"])
        self.assertEqual(
            response.data["converted_by_user_id"],
            str(self.actor_id),
        )

    def test_already_converted_recommendation_is_rejected(self):
        self.client.post(
            recommendation_convert_url(self.recommendation.id),
            format="json",
            **agency_headers(self.agency_id, self.actor_id),
        )

        response = self.client.post(
            recommendation_convert_url(self.recommendation.id),
            format="json",
            **agency_headers(self.agency_id, self.actor_id),
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("detail", response.data)

    def test_other_agency_recommendation_is_not_found(self):
        response = self.client.post(
            recommendation_convert_url(self.recommendation.id),
            format="json",
            **agency_headers(uuid.uuid4(), self.actor_id),
        )

        self.assertEqual(response.status_code, 404)

    def test_missing_authentication_is_rejected(self):
        response = self.client.post(
            recommendation_convert_url(self.recommendation.id),
            format="json",
        )

        self.assertEqual(response.status_code, 401)


@override_settings(JWT_PUBLIC_KEY=PUBLIC_KEY_PEM)
class RejectionAndExclusionApiTests(APITestCase):

    def setUp(self):
        ensure_default_configuration()
        self.agency_id = uuid.uuid4()
        self.other_agency_id = uuid.uuid4()
        self.actor_id = uuid.uuid4()
        self.client_id = uuid.uuid4()
        self.property_id = uuid.uuid4()
        self.recommendation = create_recommendation(
            agency_id=self.agency_id,
            client_id=self.client_id,
            property_data=make_property(self.property_id),
        )
        self.system_reason = create_rejection_reason(
            label="Does not match client needs"
        )

    def reject(self, reason, recommendation=None, headers=None):
        recommendation = recommendation or self.recommendation
        if headers is None:
            headers = agency_headers(
                self.agency_id,
                self.actor_id,
            )
        return self.client.post(
            recommendation_reject_url(recommendation.id),
            {"reason_id": str(reason.id)},
            format="json",
            **headers,
        )

    def test_missing_authentication_is_rejected(self):
        response = self.client.post(
            recommendation_reject_url(self.recommendation.id),
            {"reason_id": str(self.system_reason.id)},
            format="json",
        )

        self.assertEqual(response.status_code, 401)

    def test_successful_rejection_with_system_reason(self):
        response = self.reject(self.system_reason)

        self.assertEqual(response.status_code, 201)
        self.assertEqual(
            response.data["recommendation"]["compatibility_state"],
            "inactive",
        )
        self.assertEqual(
            response.data["recommendation"]["inactive_reason"],
            "property_rejected",
        )
        self.assertEqual(
            response.data["recommendation"]["commercial_status"],
            "new",
        )
        self.assertEqual(response.data["exclusion"]["status"], "active")
        self.assertEqual(
            response.data["exclusion"]["reason_id"],
            str(self.system_reason.id),
        )

        exclusion = PropertyExclusion.objects.get(
            agency_id=self.agency_id
        )
        self.assertEqual(exclusion.reason_id, self.system_reason.id)
        self.assertEqual(
            exclusion.reason_label_snapshot,
            self.system_reason.label,
        )
        self.assertEqual(
            exclusion.excluded_by_user_id,
            self.actor_id,
        )

        self.assertTrue(
            RecommendationHistory.objects.filter(
                recommendation=self.recommendation,
                event_type="property_rejected",
            ).exists()
        )

    def test_rejection_with_agency_specific_reason(self):
        reason = create_rejection_reason(
            agency_id=self.agency_id,
            label="Agency says no",
        )

        response = self.reject(reason)

        self.assertEqual(response.status_code, 201)
        self.assertEqual(
            response.data["exclusion"]["reason_id"],
            str(reason.id),
        )

    def test_rejection_with_other_agency_reason_is_rejected(self):
        reason = create_rejection_reason(
            agency_id=self.other_agency_id,
            label="Other agency only",
        )

        response = self.reject(reason)

        self.assertEqual(response.status_code, 400)
        self.assertIn("detail", response.data)
        self.assertFalse(
            PropertyExclusion.objects.exists()
        )

    def test_rejection_with_unknown_reason_is_rejected(self):
        response = self.client.post(
            recommendation_reject_url(self.recommendation.id),
            {"reason_id": str(uuid.uuid4())},
            format="json",
            **agency_headers(self.agency_id, self.actor_id),
        )

        self.assertEqual(response.status_code, 400)

    def test_rejection_with_inactive_reason_is_rejected(self):
        reason = create_rejection_reason(
            agency_id=self.agency_id,
            label="Disabled",
            is_active=False,
        )

        response = self.reject(reason)

        self.assertEqual(response.status_code, 400)

    def test_rejection_with_invalid_reason_uuid_is_rejected(self):
        response = self.client.post(
            recommendation_reject_url(self.recommendation.id),
            {"reason_id": "not-a-uuid"},
            format="json",
            **agency_headers(self.agency_id, self.actor_id),
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("reason_id", response.data)

    def test_rejection_actor_comes_from_token_not_header(self):
        spoofed_actor_id = uuid.uuid4()

        response = self.client.post(
            recommendation_reject_url(self.recommendation.id),
            {"reason_id": str(self.system_reason.id)},
            format="json",
            HTTP_X_ACTOR_ID=str(spoofed_actor_id),
            **agency_headers(self.agency_id, self.actor_id),
        )

        self.assertEqual(response.status_code, 201)

        exclusion = PropertyExclusion.objects.get(
            agency_id=self.agency_id
        )
        self.assertEqual(
            exclusion.excluded_by_user_id,
            self.actor_id,
        )
        self.assertNotEqual(
            exclusion.excluded_by_user_id,
            spoofed_actor_id,
        )

    def test_converted_recommendation_cannot_be_rejected(self):
        self.client.post(
            recommendation_convert_url(self.recommendation.id),
            format="json",
            **agency_headers(self.agency_id, self.actor_id),
        )

        response = self.reject(self.system_reason)

        self.assertEqual(response.status_code, 400)
        self.assertFalse(
            PropertyExclusion.objects.exists()
        )

    def test_duplicate_active_exclusion_is_rejected(self):
        self.reject(self.system_reason)

        response = self.reject(self.system_reason)

        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            PropertyExclusion.objects.count(),
            1,
        )

    def test_other_agency_recommendation_cannot_be_rejected(self):
        response = self.client.post(
            recommendation_reject_url(self.recommendation.id),
            {"reason_id": str(self.system_reason.id)},
            format="json",
            **agency_headers(self.other_agency_id, self.actor_id),
        )

        self.assertEqual(response.status_code, 404)
        self.assertFalse(
            PropertyExclusion.objects.exists()
        )

    def test_exclusion_prevents_reactivation_on_next_run(self):
        self.reject(self.system_reason)

        response = self.client.post(
            MATCHING_RUN_URL,
            {
                "client_id": str(self.client_id),
                "client_profile": FULL_PROFILE,
                "properties": [make_property(self.property_id)],
            },
            format="json",
            **agency_headers(self.agency_id),
        )

        self.assertEqual(response.status_code, 200)
        result = response.data["results"][0]
        self.assertEqual(result["compatibility_state"], "inactive")
        self.assertEqual(result["inactive_reason"], "property_rejected")
        self.assertEqual(Recommendation.objects.count(), 1)

    def test_successful_exclusion_cancellation(self):
        reject_response = self.reject(self.system_reason)
        exclusion_id = reject_response.data["exclusion"]["id"]

        self.client.patch(
            recommendation_commercial_status_url(
                self.recommendation.id
            ),
            {"commercial_status": "contacted"},
            format="json",
            **agency_headers(self.agency_id, self.actor_id),
        )

        response = self.client.post(
            exclusion_cancel_url(exclusion_id),
            format="json",
            **agency_headers(self.agency_id, self.actor_id),
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], "cancelled")
        self.assertEqual(
            response.data["cancelled_by_user_id"],
            str(self.actor_id),
        )
        self.assertIsNotNone(response.data["cancelled_at"])

        self.recommendation.refresh_from_db()
        self.assertEqual(
            self.recommendation.commercial_status,
            "new",
        )
        self.assertTrue(
            RecommendationHistory.objects.filter(
                recommendation=self.recommendation,
                event_type="exclusion_cancelled",
            ).exists()
        )

    def test_cancellation_of_other_agency_exclusion_is_not_found(self):
        reject_response = self.reject(self.system_reason)
        exclusion_id = reject_response.data["exclusion"]["id"]

        response = self.client.post(
            exclusion_cancel_url(exclusion_id),
            format="json",
            **agency_headers(self.other_agency_id, self.actor_id),
        )

        self.assertEqual(response.status_code, 404)

        exclusion = PropertyExclusion.objects.get(id=exclusion_id)
        self.assertEqual(exclusion.status, "active")

    def test_cancelling_an_already_cancelled_exclusion_is_rejected(self):
        reject_response = self.reject(self.system_reason)
        exclusion_id = reject_response.data["exclusion"]["id"]

        self.client.post(
            exclusion_cancel_url(exclusion_id),
            format="json",
            **agency_headers(self.agency_id, self.actor_id),
        )
        response = self.client.post(
            exclusion_cancel_url(exclusion_id),
            format="json",
            **agency_headers(self.agency_id, self.actor_id),
        )

        self.assertEqual(response.status_code, 400)

    def test_matching_can_reactivate_after_cancellation(self):
        reject_response = self.reject(self.system_reason)
        exclusion_id = reject_response.data["exclusion"]["id"]

        self.client.post(
            exclusion_cancel_url(exclusion_id),
            format="json",
            **agency_headers(self.agency_id, self.actor_id),
        )

        response = self.client.post(
            MATCHING_RUN_URL,
            {
                "client_id": str(self.client_id),
                "client_profile": FULL_PROFILE,
                "properties": [make_property(self.property_id)],
            },
            format="json",
            **agency_headers(self.agency_id),
        )

        self.assertEqual(response.status_code, 200)
        result = response.data["results"][0]
        self.assertEqual(result["compatibility_state"], "active")
        self.assertEqual(result["score"], "100.00")
        self.assertEqual(Recommendation.objects.count(), 1)


@override_settings(JWT_PUBLIC_KEY=PUBLIC_KEY_PEM)
class RejectionReasonApiTests(APITestCase):

    def setUp(self):
        self.agency_id = uuid.uuid4()
        self.other_agency_id = uuid.uuid4()

    def get_reasons(self, agency_id=None):
        return self.client.get(
            REJECTION_REASON_LIST_URL,
            **agency_headers(agency_id or self.agency_id),
        )

    def test_returns_active_system_and_own_agency_reasons(self):
        system_reason = create_rejection_reason(
            label="System reason",
        )
        agency_reason = create_rejection_reason(
            agency_id=self.agency_id,
            label="Agency reason",
        )

        response = self.get_reasons()

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            {str(reason["id"]) for reason in response.data},
            {str(system_reason.id), str(agency_reason.id)},
        )

    def test_system_reason_is_marked_as_system(self):
        system_reason = create_rejection_reason(
            label="System reason",
        )

        response = self.get_reasons()

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 1)

        reason = response.data[0]
        self.assertEqual(reason["id"], str(system_reason.id))
        self.assertEqual(reason["label"], "System reason")
        self.assertEqual(reason["reason_type"], "system")
        self.assertIsNone(reason["agency_id"])
        self.assertTrue(reason["is_active"])
        self.assertTrue(reason["is_system"])

    def test_agency_reason_is_marked_as_agency(self):
        agency_reason = create_rejection_reason(
            agency_id=self.agency_id,
            label="Agency reason",
        )

        response = self.get_reasons()

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 1)

        reason = response.data[0]
        self.assertEqual(reason["id"], str(agency_reason.id))
        self.assertEqual(reason["reason_type"], "agency")
        self.assertEqual(
            reason["agency_id"],
            str(self.agency_id),
        )
        self.assertFalse(reason["is_system"])

    def test_inactive_reasons_are_excluded(self):
        create_rejection_reason(
            label="Inactive system reason",
            is_active=False,
        )
        create_rejection_reason(
            agency_id=self.agency_id,
            label="Inactive agency reason",
            is_active=False,
        )

        response = self.get_reasons()

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, [])

    def test_other_agency_reasons_are_never_exposed(self):
        other_reason = create_rejection_reason(
            agency_id=self.other_agency_id,
            label="Other agency reason",
        )

        own_response = self.get_reasons()
        other_response = self.get_reasons(self.other_agency_id)

        self.assertEqual(own_response.data, [])

        self.assertEqual(len(other_response.data), 1)
        self.assertEqual(
            other_response.data[0]["id"],
            str(other_reason.id),
        )

    def test_cross_agency_isolation_with_mixed_reasons(self):
        system_reason = create_rejection_reason(
            label="System reason",
        )
        own_reason = create_rejection_reason(
            agency_id=self.agency_id,
            label="Own reason",
        )
        other_reason = create_rejection_reason(
            agency_id=self.other_agency_id,
            label="Other reason",
        )

        response = self.get_reasons()

        returned_ids = {
            str(reason["id"]) for reason in response.data
        }
        self.assertEqual(
            returned_ids,
            {str(system_reason.id), str(own_reason.id)},
        )
        self.assertNotIn(str(other_reason.id), returned_ids)

    def test_missing_authentication_is_rejected(self):
        response = self.client.get(REJECTION_REASON_LIST_URL)

        self.assertEqual(response.status_code, 401)
        self.assertIn("detail", response.data)

    def test_invalid_agency_claim_is_rejected(self):
        response = self.client.get(
            REJECTION_REASON_LIST_URL,
            **agency_headers("not-a-uuid"),
        )

        self.assertEqual(response.status_code, 401)
        self.assertIn("detail", response.data)

    def test_missing_agency_claim_is_rejected(self):
        response = self.client.get(
            REJECTION_REASON_LIST_URL,
            **agency_headers(None),
        )

        self.assertEqual(response.status_code, 403)

    def test_empty_result_when_no_reasons_exist(self):
        response = self.get_reasons()

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, [])


@override_settings(JWT_PUBLIC_KEY=PUBLIC_KEY_PEM)
class AuthenticationIntegrationApiTests(APITestCase):
    """End-to-end token handling through the real API stack."""

    def setUp(self):
        ensure_default_configuration()
        self.agency_id = uuid.uuid4()

    def bearer(self, token):
        return {"HTTP_AUTHORIZATION": f"Bearer {token}"}

    def test_expired_token_is_rejected(self):
        token = issue_token(
            agency_id=self.agency_id,
            expires_in=-60,
        )

        response = self.client.get(
            RECOMMENDATION_LIST_URL,
            **self.bearer(token),
        )

        self.assertEqual(response.status_code, 401)
        self.assertIn("detail", response.data)

    def test_token_without_exp_is_rejected(self):
        token = issue_token(
            agency_id=self.agency_id,
            include_exp=False,
        )

        response = self.client.get(
            RECOMMENDATION_LIST_URL,
            **self.bearer(token),
        )

        self.assertEqual(response.status_code, 401)
        self.assertIn("detail", response.data)

    def test_refresh_token_is_rejected(self):
        token = issue_token(
            agency_id=self.agency_id,
            token_type="refresh",
        )

        response = self.client.get(
            RECOMMENDATION_LIST_URL,
            **self.bearer(token),
        )

        self.assertEqual(response.status_code, 401)
        self.assertIn("detail", response.data)

    def test_token_with_valid_future_exp_is_accepted(self):
        token = issue_token(
            agency_id=self.agency_id,
            expires_in=3600,
        )

        response = self.client.get(
            RECOMMENDATION_LIST_URL,
            **self.bearer(token),
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 0)

    def test_token_signed_with_unknown_key_is_rejected(self):
        other_private_key, _ = generate_key_pair()
        token = issue_token(
            agency_id=self.agency_id,
            private_key=other_private_key,
        )

        response = self.client.get(
            RECOMMENDATION_LIST_URL,
            **self.bearer(token),
        )

        self.assertEqual(response.status_code, 401)
        self.assertIn("detail", response.data)

    def test_malformed_token_is_rejected(self):
        for token in ("not-a-jwt", "a.b.c", ""):
            with self.subTest(token=token):
                response = self.client.get(
                    RECOMMENDATION_LIST_URL,
                    **self.bearer(token),
                )
                self.assertEqual(response.status_code, 401)

    def test_unknown_role_claim_is_rejected(self):
        token = issue_token(
            agency_id=self.agency_id,
            role="intern",
        )

        response = self.client.get(
            RECOMMENDATION_LIST_URL,
            **self.bearer(token),
        )

        self.assertEqual(response.status_code, 401)

    def test_manager_role_can_access_tenant_data(self):
        token = issue_token(
            agency_id=self.agency_id,
            role="manager",
        )

        response = self.client.get(
            RECOMMENDATION_LIST_URL,
            **self.bearer(token),
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 0)

    def test_super_admin_without_agency_cannot_use_tenant_endpoints(self):
        token = issue_token(agency_id=None, role="super_admin")

        list_response = self.client.get(
            RECOMMENDATION_LIST_URL,
            **self.bearer(token),
        )
        reasons_response = self.client.get(
            REJECTION_REASON_LIST_URL,
            **self.bearer(token),
        )

        self.assertEqual(list_response.status_code, 403)
        self.assertEqual(reasons_response.status_code, 403)

    def test_legacy_custom_headers_are_not_trusted(self):
        response = self.client.get(
            RECOMMENDATION_LIST_URL,
            HTTP_X_AGENCY_ID=str(self.agency_id),
            HTTP_X_ACTOR_ID=str(uuid.uuid4()),
        )

        self.assertEqual(response.status_code, 401)
        self.assertIn("detail", response.data)


@override_settings(JWT_PUBLIC_KEY=PUBLIC_KEY_PEM)
class OpenApiSchemaTests(APITestCase):

    def test_schema_is_generated(self):
        response = self.client.get("/api/v1/schema/")

        self.assertEqual(response.status_code, 200)
        content = response.content.decode()
        self.assertIn("/api/v1/matching/run/", content)
        self.assertIn("/api/v1/recommendations/", content)
        self.assertIn("bearerAuth", content)
        self.assertIn("scheme: bearer", content)
        self.assertNotIn("X-Agency-ID", content)
        self.assertNotIn("X-Actor-ID", content)

    def test_swagger_ui_is_available(self):
        response = self.client.get("/api/v1/docs/")

        self.assertEqual(response.status_code, 200)
