from decimal import Decimal
from uuid import uuid4

from django.test import TestCase

from matching.models import (
    PropertyExclusion,
    Recommendation,
    RejectionReason,
)
from matching.services.conversion_service import (
    convert_recommendation,
)
from matching.services.matching_orchestrator import (
    run_matching_for_client,
)
from matching.services.scoring_configuration_service import (
    ScoringConfigurationError,
    ensure_default_configuration,
)


FULL_PROFILE = {
    "budget": {
        "minimum": 1000,
        "ideal": 2000,
        "maximum": 3000,
    },
    "location": {
        "municipality": "Bab Ezzouar",
        "region": "Algiers",
        "neighboring_municipalities": ["Bordj El Kiffan"],
    },
    "property_type": {
        "value": "apartment",
    },
    "surface": {
        "minimum": 50,
        "ideal": 100,
        "maximum": 150,
    },
    "bedrooms": {
        "minimum": 1,
        "ideal": 3,
        "maximum": 5,
    },
    "other_characteristics": {
        "required": ["parking"],
        "preferred": ["balcony"],
    },
}


def make_property(property_id, **overrides):
    data = {
        "id": property_id,
        "price": 2000,
        "surface": 100,
        "bedrooms": 3,
        "municipality": "Bab Ezzouar",
        "region": "Algiers",
        "property_type": "apartment",
        "features": {
            "parking": True,
            "balcony": True,
        },
        "published": True,
        "available": True,
    }
    data.update(overrides)
    return data


class MatchingOrchestratorTests(TestCase):

    def setUp(self):
        self.configuration, _ = ensure_default_configuration()
        self.agency_id = uuid4()
        self.client_id = uuid4()
        self.actor_id = uuid4()

    def run_matching(self, profile, properties):
        return run_matching_for_client(
            agency_id=self.agency_id,
            client_id=self.client_id,
            client_profile=profile,
            properties=properties,
        )

    def test_creates_one_recommendation_per_property(self):
        property_ids = [uuid4(), uuid4()]

        recommendations = self.run_matching(
            FULL_PROFILE,
            [make_property(property_id) for property_id in property_ids],
        )

        self.assertEqual(len(recommendations), 2)
        self.assertEqual(
            Recommendation.objects.count(),
            2,
        )
        self.assertEqual(
            {
                recommendation.property_id
                for recommendation in recommendations
            },
            set(property_ids),
        )

    def test_creates_active_recommendation(self):
        property_id = uuid4()

        recommendations = self.run_matching(
            FULL_PROFILE,
            [make_property(property_id)],
        )

        recommendation = recommendations[0]

        self.assertEqual(
            recommendation.compatibility_state,
            "active",
        )
        self.assertEqual(
            recommendation.score,
            Decimal("100.00"),
        )
        self.assertEqual(
            recommendation.commercial_status,
            "new",
        )
        self.assertEqual(
            recommendation.scoring_configuration_id,
            self.configuration.id,
        )

    def test_creates_recommendation_below_threshold(self):
        profile = {
            "budget": {
                "minimum": 1000,
                "ideal": 2000,
                "maximum": 3000,
            }
        }

        recommendations = self.run_matching(
            profile,
            [make_property(uuid4(), price=1100)],
        )

        recommendation = recommendations[0]

        self.assertEqual(
            recommendation.compatibility_state,
            "inactive",
        )
        self.assertEqual(
            recommendation.score,
            Decimal("10.00"),
        )
        self.assertEqual(
            recommendation.inactive_reason,
            "score_below_threshold",
        )

    def test_unpublished_property_is_ineligible(self):
        recommendations = self.run_matching(
            FULL_PROFILE,
            [make_property(uuid4(), published=False)],
        )

        recommendation = recommendations[0]

        self.assertEqual(
            recommendation.compatibility_state,
            "inactive",
        )
        self.assertIsNone(recommendation.score)
        self.assertEqual(
            recommendation.inactive_reason,
            "property_ineligible",
        )

    def test_failed_required_criterion_creates_inactive(self):
        profile = {
            "budget": {
                "minimum": 1000,
                "ideal": 1200,
                "maximum": 1500,
                "required": True,
            }
        }

        recommendations = self.run_matching(
            profile,
            [make_property(uuid4(), price=2000)],
        )

        recommendation = recommendations[0]

        self.assertEqual(
            recommendation.compatibility_state,
            "inactive",
        )
        self.assertIsNone(recommendation.score)
        self.assertEqual(
            recommendation.inactive_reason,
            "required_criteria_failed",
        )

    def test_no_evaluable_categories_creates_inactive(self):
        recommendations = self.run_matching(
            {},
            [
                {
                    "id": uuid4(),
                    "published": True,
                    "available": True,
                }
            ],
        )

        recommendation = recommendations[0]

        self.assertEqual(
            recommendation.compatibility_state,
            "inactive",
        )
        self.assertIsNone(recommendation.score)
        self.assertEqual(
            recommendation.inactive_reason,
            "insufficient_data",
        )

    def test_existing_exclusion_is_respected(self):
        property_id = uuid4()
        reason = RejectionReason.objects.create(
            label="Does not match client needs",
            reason_type=RejectionReason.ReasonType.SYSTEM,
        )
        PropertyExclusion.objects.create(
            agency_id=self.agency_id,
            client_id=self.client_id,
            property_id=property_id,
            reason=reason,
            reason_label_snapshot=reason.label,
            excluded_by_user_id=self.actor_id,
            status=PropertyExclusion.Status.ACTIVE,
        )

        recommendations = self.run_matching(
            FULL_PROFILE,
            [make_property(property_id)],
        )

        recommendation = recommendations[0]

        self.assertEqual(
            recommendation.compatibility_state,
            "inactive",
        )
        self.assertEqual(
            recommendation.inactive_reason,
            "property_rejected",
        )
        self.assertEqual(
            recommendation.score,
            Decimal("100.00"),
        )

    def test_converted_recommendation_is_not_reactivated(self):
        property_id = uuid4()
        first_result = self.run_matching(
            FULL_PROFILE,
            [make_property(property_id)],
        )[0]
        convert_recommendation(
            first_result.id,
            self.actor_id,
        )

        second_result = self.run_matching(
            FULL_PROFILE,
            [make_property(property_id)],
        )[0]

        self.assertEqual(
            second_result.id,
            first_result.id,
        )
        self.assertTrue(second_result.is_converted)
        self.assertEqual(
            second_result.compatibility_state,
            "inactive",
        )
        self.assertEqual(
            second_result.inactive_reason,
            "converted",
        )
        self.assertEqual(
            second_result.score,
            Decimal("100.00"),
        )

    def test_results_are_sorted_without_score_last(self):
        high_id = uuid4()
        medium_id = uuid4()
        no_score_id = uuid4()

        recommendations = self.run_matching(
            FULL_PROFILE,
            [
                {
                    "id": no_score_id,
                    "published": True,
                    "available": True,
                },
                make_property(medium_id, price=1500),
                make_property(high_id),
            ],
        )

        self.assertEqual(
            [
                recommendation.property_id
                for recommendation in recommendations
            ],
            [high_id, medium_id, no_score_id],
        )
        self.assertEqual(
            [
                recommendation.score
                for recommendation in recommendations
            ],
            [
                Decimal("100.00"),
                Decimal("87.50"),
                None,
            ],
        )

    def test_rerun_updates_without_duplicating(self):
        property_id = uuid4()

        self.run_matching(
            FULL_PROFILE,
            [make_property(property_id)],
        )
        self.run_matching(
            FULL_PROFILE,
            [make_property(property_id)],
        )

        self.assertEqual(
            Recommendation.objects.count(),
            1,
        )

    def test_property_without_id_is_rejected(self):
        with self.assertRaises(ValueError):
            self.run_matching(
                FULL_PROFILE,
                [{"published": True, "available": True}],
            )

    def test_missing_active_configuration_is_rejected(self):
        self.configuration.weights.all().delete()
        self.configuration.delete()

        with self.assertRaises(ScoringConfigurationError):
            self.run_matching(
                FULL_PROFILE,
                [make_property(uuid4())],
            )
