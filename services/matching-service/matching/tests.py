
from decimal import Decimal

from django.test import SimpleTestCase

from matching.services.scoring_service import calculate_range_score , calculate_location_score, calculate_property_type_score, calculate_bedrooms_score, calculate_feature_score, calculate_global_score, is_score_eligible, check_required_criteria, is_property_eligible

from matching.services.matching_engine import evaluate_compatibility

from django.test import TestCase
from matching.models import (
    Recommendation,
    RecommendationHistory,
    PropertyExclusion,
    RejectionReason,
)
from matching.services.recommendation_service import save_recommendation
from uuid import uuid4

from matching.services.commercial_status_service import update_commercial_status
from matching.services.conversion_service import convert_recommendation

class CalculateRangeScoreTests(SimpleTestCase):

    def test_value_at_minimum_returns_zero(self):
        result = calculate_range_score(
            1000, 1000, 2000, 3000
        )
        self.assertEqual(result, Decimal("0.00"))

    def test_value_between_minimum_and_ideal(self):
        result = calculate_range_score(
            1500, 1000, 2000, 3000
        )
        self.assertEqual(result, Decimal("50.00"))

    def test_value_at_ideal_returns_one_hundred(self):
        result = calculate_range_score(
            2000, 1000, 2000, 3000
        )
        self.assertEqual(result, Decimal("100.00"))

    def test_value_between_ideal_and_maximum(self):
        result = calculate_range_score(
            2500, 1000, 2000, 3000
        )
        self.assertEqual(result, Decimal("50.00"))

    def test_value_at_maximum_returns_zero(self):
        result = calculate_range_score(
            3000, 1000, 2000, 3000
        )
        self.assertEqual(result, Decimal("0.00"))

    def test_value_outside_range_returns_zero(self):
        below = calculate_range_score(
            500, 1000, 2000, 3000
        )
        above = calculate_range_score(
            3500, 1000, 2000, 3000
        )

        self.assertEqual(below, Decimal("0.00"))
        self.assertEqual(above, Decimal("0.00"))

    def test_missing_information_returns_none(self):
        result = calculate_range_score(
            None, 1000, 2000, 3000
        )
        self.assertIsNone(result)

    def test_invalid_boundaries_raise_error(self):
        with self.assertRaises(ValueError):
            calculate_range_score(
                1500, 2000, 1000, 3000
            )


class CalculateLocationScoreTests(SimpleTestCase):

    def test_requested_municipality_returns_100(self):
        result = calculate_location_score(
            "requested_municipality"
        )
        self.assertEqual(result, Decimal("100.00"))

    def test_neighboring_municipality_returns_75(self):
        result = calculate_location_score(
            "neighboring_municipality"
        )
        self.assertEqual(result, Decimal("75.00"))

    def test_same_region_returns_50(self):
        result = calculate_location_score("same_region")
        self.assertEqual(result, Decimal("50.00"))

    def test_outside_desired_region_returns_zero(self):
        result = calculate_location_score(
            "outside_desired_region"
        )
        self.assertEqual(result, Decimal("0.00"))

    def test_missing_location_returns_none(self):
        result = calculate_location_score(None)
        self.assertIsNone(result)

    def test_invalid_location_relation_raises_error(self):
        with self.assertRaises(ValueError):
            calculate_location_score("unknown_location")


class CalculatePropertyTypeScoreTests(SimpleTestCase):

    def test_exact_type_returns_100(self):
        result = calculate_property_type_score("exact")
        self.assertEqual(result, Decimal("100.00"))

    def test_equivalent_type_returns_50(self):
        result = calculate_property_type_score("equivalent")
        self.assertEqual(result, Decimal("50.00"))

    def test_different_type_returns_zero(self):
        result = calculate_property_type_score("different")
        self.assertEqual(result, Decimal("0.00"))

    def test_missing_type_returns_none(self):
        result = calculate_property_type_score(None)
        self.assertIsNone(result)

    def test_invalid_relation_raises_error(self):
        with self.assertRaises(ValueError):
            calculate_property_type_score("unknown")

class CalculateBedroomsScoreTests(SimpleTestCase):

    def test_ideal_value_returns_100(self):
        result = calculate_bedrooms_score(3, 1, 3, 5)
        self.assertEqual(result, Decimal("100.00"))

    def test_minimum_value_returns_50(self):
        result = calculate_bedrooms_score(1, 1, 3, 5)
        self.assertEqual(result, Decimal("50.00"))

    def test_maximum_value_returns_50(self):
        result = calculate_bedrooms_score(5, 1, 3, 5)
        self.assertEqual(result, Decimal("50.00"))

    def test_value_between_minimum_and_ideal_returns_50(self):
        result = calculate_bedrooms_score(2, 1, 3, 5)
        self.assertEqual(result, Decimal("50.00"))

    def test_value_between_ideal_and_maximum_returns_50(self):
        result = calculate_bedrooms_score(4, 1, 3, 5)
        self.assertEqual(result, Decimal("50.00"))

    def test_value_below_minimum_returns_zero(self):
        result = calculate_bedrooms_score(0, 1, 3, 5)
        self.assertEqual(result, Decimal("0.00"))

    def test_value_above_maximum_returns_zero(self):
        result = calculate_bedrooms_score(6, 1, 3, 5)
        self.assertEqual(result, Decimal("0.00"))

    def test_missing_value_returns_none(self):
        result = calculate_bedrooms_score(None, 1, 3, 5)
        self.assertIsNone(result)

    def test_missing_boundary_returns_none(self):
        result = calculate_bedrooms_score(3, 1, None, 5)
        self.assertIsNone(result)

    def test_invalid_boundaries_raise_error(self):
        with self.assertRaises(ValueError):
            calculate_bedrooms_score(3, 5, 3, 1)

class CalculateFeatureScoreTests(SimpleTestCase):

    def test_requested_and_available_feature_returns_100(self):
        result = calculate_feature_score(True, True)
        self.assertEqual(result, Decimal("100.00"))

    def test_requested_but_unavailable_feature_returns_zero(self):
        result = calculate_feature_score(True, False)
        self.assertEqual(result, Decimal("0.00"))

    def test_unknown_availability_returns_none(self):
        result = calculate_feature_score(True, None)
        self.assertIsNone(result)

    def test_feature_not_requested_returns_none(self):
        result = calculate_feature_score(False, True)
        self.assertIsNone(result)

    def test_unknown_request_returns_none(self):
        result = calculate_feature_score(None, True)
        self.assertIsNone(result)

    def test_unknown_request_and_availability_returns_none(self):
        result = calculate_feature_score(None, None)
        self.assertIsNone(result)

class CalculateGlobalScoreTests(SimpleTestCase):

    def setUp(self):
        self.weights = {
            "budget": 25,
            "location": 25,
            "property_type": 15,
            "surface": 15,
            "bedrooms": 10,
            "features": 10,
        }

    def test_all_categories_evaluable(self):
        scores = {
            "budget": Decimal("100"),
            "location": Decimal("75"),
            "property_type": Decimal("100"),
            "surface": Decimal("100"),
            "bedrooms": Decimal("50"),
            "features": Decimal("100"),
        }

        result = calculate_global_score(scores, self.weights)

        self.assertEqual(result, Decimal("88.75"))

    def test_unknown_category_is_ignored_and_weights_normalized(self):
        scores = {
            "budget": Decimal("100"),
            "location": Decimal("75"),
            "property_type": Decimal("100"),
            "surface": None,
            "bedrooms": Decimal("50"),
            "features": Decimal("100"),
        }

        result = calculate_global_score(scores, self.weights)

        self.assertEqual(result, Decimal("86.76"))

    def test_all_categories_unknown_returns_none(self):
        scores = {
            "budget": None,
            "location": None,
            "property_type": None,
            "surface": None,
            "bedrooms": None,
            "features": None,
        }

        result = calculate_global_score(scores, self.weights)

        self.assertIsNone(result)

    def test_zero_weight_categories_are_ignored(self):
        scores = {
            "budget": Decimal("100"),
            "location": Decimal("50"),
        }

        weights = {
            "budget": 0,
            "location": 25,
        }

        result = calculate_global_score(scores, weights)

        self.assertEqual(result, Decimal("50.00"))

    def test_negative_weight_raises_error(self):
        scores = {"budget": Decimal("80")}
        weights = {"budget": -10}

        with self.assertRaises(ValueError):
            calculate_global_score(scores, weights)

    def test_weight_above_100_raises_error(self):
        scores = {"budget": Decimal("80")}
        weights = {"budget": 110}

        with self.assertRaises(ValueError):
            calculate_global_score(scores, weights)

    def test_score_below_zero_raises_error(self):
        scores = {"budget": Decimal("-5")}
        weights = {"budget": 25}

        with self.assertRaises(ValueError):
            calculate_global_score(scores, weights)

    def test_score_above_100_raises_error(self):
        scores = {"budget": Decimal("105")}
        weights = {"budget": 25}

        with self.assertRaises(ValueError):
            calculate_global_score(scores, weights)

    def test_different_categories_raise_error(self):
        scores = {"budget": Decimal("80")}
        weights = {"location": 25}

        with self.assertRaises(ValueError):
            calculate_global_score(scores, weights)

class IsScoreEligibleTests(SimpleTestCase):

    def test_score_above_threshold_is_eligible(self):
        self.assertTrue(is_score_eligible(75))

    def test_score_equal_to_threshold_is_eligible(self):
        self.assertTrue(is_score_eligible(50))

    def test_score_below_threshold_is_not_eligible(self):
        self.assertFalse(is_score_eligible(49.99))

    def test_zero_score_is_not_eligible(self):
        self.assertFalse(is_score_eligible(0))

    def test_none_score_is_not_eligible(self):
        self.assertFalse(is_score_eligible(None))

    def test_decimal_score_is_supported(self):
        self.assertTrue(is_score_eligible(Decimal("50.50")))

    def test_negative_score_is_not_eligible(self):
        self.assertFalse(is_score_eligible(-10))

    def test_score_above_100_is_eligible(self):
        self.assertTrue(is_score_eligible(110))

class CheckRequiredCriteriaTests(SimpleTestCase):

    def test_all_criteria_satisfied(self):
        self.assertTrue(
            check_required_criteria([True, True, True])
        )

    def test_one_criterion_not_satisfied(self):
        self.assertFalse(
            check_required_criteria([True, False, True])
        )

    def test_unknown_required_criterion(self):
        self.assertFalse(
            check_required_criteria([True, None, True])
        )

    def test_no_required_criteria(self):
        self.assertTrue(
            check_required_criteria([])
        )

class IsPropertyEligibleTests(SimpleTestCase):

    def test_published_and_available_property(self):
        self.assertTrue(is_property_eligible(True, True))

    def test_unpublished_property(self):
        self.assertFalse(is_property_eligible(False, True))

    def test_unavailable_property(self):
        self.assertFalse(is_property_eligible(True, False))

    def test_unpublished_and_unavailable_property(self):
        self.assertFalse(is_property_eligible(False, False))

    def test_unknown_publication_status(self):
        self.assertFalse(is_property_eligible(None, True))

    def test_unknown_availability_status(self):
        self.assertFalse(is_property_eligible(True, None))

class EvaluateCompatibilityTests(SimpleTestCase):

    def setUp(self):
        self.weights = {
            "budget": 25,
            "location": 25,
            "property_type": 15,
            "surface": 15,
            "bedrooms": 10,
            "features": 10,
        }

        self.scores = {
            "budget": Decimal("100"),
            "location": Decimal("75"),
            "property_type": Decimal("100"),
            "surface": Decimal("100"),
            "bedrooms": Decimal("50"),
            "features": Decimal("100"),
        }

    def test_eligible_property_returns_active(self):
        result = evaluate_compatibility(
            True, True, [True, True], self.scores, self.weights
        )

        self.assertEqual(result["compatibility_state"], "active")
        self.assertEqual(result["score"], Decimal("88.75"))
        self.assertIsNone(result["inactive_reason"])

    def test_unpublished_property_is_inactive(self):
        result = evaluate_compatibility(
            False, True, [True], self.scores, self.weights
        )

        self.assertEqual(result["inactive_reason"], "property_ineligible")

    def test_unavailable_property_is_inactive(self):
        result = evaluate_compatibility(
            True, False, [True], self.scores, self.weights
        )

        self.assertEqual(result["inactive_reason"], "property_ineligible")

    def test_failed_required_criterion(self):
        result = evaluate_compatibility(
            True, True, [True, False], self.scores, self.weights
        )

        self.assertEqual(
            result["inactive_reason"], "required_criteria_failed"
        )

    def test_unknown_required_criterion(self):
        result = evaluate_compatibility(
            True, True, [True, None], self.scores, self.weights
        )

        self.assertEqual(
            result["inactive_reason"], "required_criteria_failed"
        )

    def test_score_below_threshold(self):
        scores = self.scores.copy()
        scores["budget"] = Decimal("0")
        scores["location"] = Decimal("0")
        scores["property_type"] = Decimal("0")
        scores["surface"] = Decimal("0")
        scores["bedrooms"] = Decimal("0")
        scores["features"] = Decimal("0")

        result = evaluate_compatibility(
            True, True, [True], scores, self.weights
        )

        self.assertEqual(result["compatibility_state"], "inactive")
        self.assertEqual(result["score"], Decimal("0.00"))
        self.assertEqual(result["inactive_reason"], "score_below_threshold")

    def test_insufficient_data(self):
        scores = {category: None for category in self.weights}

        result = evaluate_compatibility(
            True, True, [True], scores, self.weights
        )

        self.assertIsNone(result["score"])
        self.assertEqual(result["inactive_reason"], "insufficient_data")


class SaveRecommendationTests(TestCase):

    def setUp(self):
        self.agency_id = uuid4()
        self.client_id = uuid4()
        self.property_id = uuid4()

    def test_create_new_recommendation(self):
        result = {
            "score": Decimal("80.00"),
            "compatibility_state": "active",
            "inactive_reason": None,
        }

        recommendation = save_recommendation(
            self.agency_id,
            self.client_id,
            self.property_id,
            result,
        )

        self.assertIsNotNone(recommendation.id)
        self.assertEqual(recommendation.score, Decimal("80.00"))
        self.assertEqual(recommendation.compatibility_state, "active")
        self.assertEqual(recommendation.commercial_status, "new")

    def test_update_existing_recommendation_preserves_commercial_status(self):
        initial_result = {
            "score": Decimal("80.00"),
            "compatibility_state": "active",
            "inactive_reason": None,
        }

        recommendation = save_recommendation(
            self.agency_id,
            self.client_id,
            self.property_id,
            initial_result,
        )

        recommendation.commercial_status = "contacted"
        recommendation.save()

        updated_result = {
            "score": Decimal("45.00"),
            "compatibility_state": "inactive",
            "inactive_reason": "score_below_threshold",
        }

        updated_recommendation = save_recommendation(
            self.agency_id,
            self.client_id,
            self.property_id,
            updated_result,
        )

        self.assertEqual(updated_recommendation.score, Decimal("45.00"))
        self.assertEqual(updated_recommendation.compatibility_state, "inactive")
        self.assertEqual(updated_recommendation.inactive_reason, "score_below_threshold")
        self.assertEqual(updated_recommendation.commercial_status, "contacted")

    def test_converted_recommendation_is_not_modified(self):
        initial_result = {
            "score": Decimal("80.00"),
            "compatibility_state": "active",
            "inactive_reason": None,
        }

        recommendation = save_recommendation(
            self.agency_id,
            self.client_id,
            self.property_id,
            initial_result,
        )

        recommendation.is_converted = True
        recommendation.compatibility_state = "inactive"
        recommendation.inactive_reason = "converted"
        recommendation.save()

        new_result = {
            "score": Decimal("95.00"),
            "compatibility_state": "active",
            "inactive_reason": None,
        }

        updated_recommendation = save_recommendation(
            self.agency_id,
            self.client_id,
            self.property_id,
            new_result,
        )

        self.assertEqual(updated_recommendation.score, Decimal("80.00"))
        self.assertEqual(updated_recommendation.compatibility_state, "inactive")
        self.assertEqual(updated_recommendation.inactive_reason, "converted")
        self.assertTrue(updated_recommendation.is_converted)



class RecommendationExclusionTests(TestCase):

    def setUp(self):
        self.agency_id = uuid4()
        self.client_id = uuid4()
        self.property_id = uuid4()
        self.agent_id = uuid4()

        self.reason = RejectionReason.objects.create(
            label="Does not match client needs",
            reason_type=RejectionReason.ReasonType.SYSTEM,
            agency_id=None,
        )

    def create_exclusion(self, status):
        return PropertyExclusion.objects.create(
            agency_id=self.agency_id,
            client_id=self.client_id,
            property_id=self.property_id,
            reason=self.reason,
            reason_label_snapshot=self.reason.label,
            excluded_by_user_id=self.agent_id,
            status=status,
        )

    def test_active_exclusion_blocks_recommendation(self):
        self.create_exclusion(PropertyExclusion.Status.ACTIVE)

        result = {
            "score": Decimal("90.00"),
            "compatibility_state": "active",
            "inactive_reason": None,
        }

        recommendation = save_recommendation(
            self.agency_id,
            self.client_id,
            self.property_id,
            result,
        )

        self.assertEqual(recommendation.score, Decimal("90.00"))
        self.assertEqual(recommendation.compatibility_state, "inactive")
        self.assertEqual(recommendation.inactive_reason, "property_rejected")

    def test_cancelled_exclusion_does_not_block_recommendation(self):
        self.create_exclusion(PropertyExclusion.Status.CANCELLED)

        result = {
            "score": Decimal("90.00"),
            "compatibility_state": "active",
            "inactive_reason": None,
        }

        recommendation = save_recommendation(
            self.agency_id,
            self.client_id,
            self.property_id,
            result,
        )

        self.assertEqual(recommendation.score, Decimal("90.00"))
        self.assertEqual(recommendation.compatibility_state, "active")
        self.assertIsNone(recommendation.inactive_reason)


class RecommendationHistoryTests(TestCase):

    def setUp(self):
        self.agency_id = uuid4()
        self.client_id = uuid4()
        self.property_id = uuid4()

        self.initial_result = {
            "score": Decimal("80.00"),
            "compatibility_state": "active",
            "inactive_reason": None,
        }

    def test_creation_records_history(self):
        recommendation = save_recommendation(
            self.agency_id,
            self.client_id,
            self.property_id,
            self.initial_result,
        )

        history = RecommendationHistory.objects.get(
            recommendation=recommendation
        )

        self.assertEqual(history.event_type, "created")
        self.assertIsNone(history.previous_compatibility_state)
        self.assertEqual(history.new_compatibility_state, "active")
        self.assertEqual(history.new_commercial_status, "new")
        self.assertEqual(history.actor_type, "system")
        self.assertEqual(history.metadata["new_score"], "80.00")

    def test_recalculation_with_changes_records_history(self):
        recommendation = save_recommendation(
            self.agency_id,
            self.client_id,
            self.property_id,
            self.initial_result,
        )

        updated_result = {
            "score": Decimal("45.00"),
            "compatibility_state": "inactive",
            "inactive_reason": "score_below_threshold",
        }

        save_recommendation(
            self.agency_id,
            self.client_id,
            self.property_id,
            updated_result,
        )

        self.assertEqual(
            RecommendationHistory.objects.filter(
                recommendation=recommendation
            ).count(),
            2,
        )

        history = RecommendationHistory.objects.filter(
            recommendation=recommendation,
            event_type="recalculated",
        ).get()

        self.assertEqual(history.previous_compatibility_state, "active")
        self.assertEqual(history.new_compatibility_state, "inactive")
        self.assertEqual(history.metadata["previous_score"], "80.00")
        self.assertEqual(history.metadata["new_score"], "45.00")

    def test_recalculation_without_changes_does_not_create_history(self):
        recommendation = save_recommendation(
            self.agency_id,
            self.client_id,
            self.property_id,
            self.initial_result,
        )

        save_recommendation(
            self.agency_id,
            self.client_id,
            self.property_id,
            self.initial_result,
        )

        self.assertEqual(
            RecommendationHistory.objects.filter(
                recommendation=recommendation
            ).count(),
            1,
        )

    def test_converted_recommendation_does_not_get_new_history(self):
        recommendation = save_recommendation(
            self.agency_id,
            self.client_id,
            self.property_id,
            self.initial_result,
        )

        recommendation.is_converted = True
        recommendation.compatibility_state = "inactive"
        recommendation.inactive_reason = "converted"
        recommendation.save()

        updated_result = {
            "score": Decimal("95.00"),
            "compatibility_state": "active",
            "inactive_reason": None,
        }

        save_recommendation(
            self.agency_id,
            self.client_id,
            self.property_id,
            updated_result,
        )

        self.assertEqual(
            RecommendationHistory.objects.filter(
                recommendation=recommendation
            ).count(),
            1,
        )


class CommercialStatusServiceTests(TestCase):

    def setUp(self):
        self.agency_id = uuid4()
        self.client_id = uuid4()
        self.property_id = uuid4()
        self.agent_id = uuid4()

        self.recommendation = Recommendation.objects.create(
            agency_id=self.agency_id,
            client_id=self.client_id,
            property_id=self.property_id,
            score=Decimal("80.00"),
            compatibility_state="active",
            commercial_status="new",
        )

    def test_update_commercial_status(self):
        updated = update_commercial_status(
            self.recommendation.id,
            "contacted",
            self.agent_id,
        )

        self.assertEqual(updated.commercial_status, "contacted")

    def test_status_change_creates_history(self):
        update_commercial_status(
            self.recommendation.id,
            "interested",
            self.agent_id,
        )

        history = RecommendationHistory.objects.get(
            recommendation=self.recommendation,
            event_type="commercial_status_changed",
        )

        self.assertEqual(history.previous_commercial_status, "new")
        self.assertEqual(history.new_commercial_status, "interested")
        self.assertEqual(history.actor_type, "user")
        self.assertEqual(history.actor_id, self.agent_id)

    def test_same_status_does_not_create_history(self):
        update_commercial_status(
            self.recommendation.id,
            "new",
            self.agent_id,
        )

        self.assertFalse(
            RecommendationHistory.objects.filter(
                recommendation=self.recommendation
            ).exists()
        )

    def test_invalid_status_is_rejected(self):
        with self.assertRaises(ValueError):
            update_commercial_status(
                self.recommendation.id,
                "invalid_status",
                self.agent_id,
            )

    def test_converted_recommendation_cannot_be_updated(self):
        self.recommendation.is_converted = True
        self.recommendation.compatibility_state = "inactive"
        self.recommendation.inactive_reason = "converted"
        self.recommendation.save()

        with self.assertRaises(ValueError):
            update_commercial_status(
                self.recommendation.id,
                "contacted",
                self.agent_id,
            )

    def test_score_and_compatibility_remain_unchanged(self):
        update_commercial_status(
            self.recommendation.id,
            "negotiation",
            self.agent_id,
        )

        self.recommendation.refresh_from_db()

        self.assertEqual(self.recommendation.score, Decimal("80.00"))
        self.assertEqual(self.recommendation.compatibility_state, "active")



class ConversionServiceTests(TestCase):

    def setUp(self):
        self.agency_id = uuid4()
        self.client_id = uuid4()
        self.property_id = uuid4()
        self.agent_id = uuid4()

        self.recommendation = Recommendation.objects.create(
            agency_id=self.agency_id,
            client_id=self.client_id,
            property_id=self.property_id,
            score=Decimal("85.00"),
            compatibility_state="active",
            commercial_status="negotiation",
        )

    def test_conversion_marks_recommendation_as_converted(self):
        converted = convert_recommendation(
            self.recommendation.id,
            self.agent_id,
        )

        self.assertTrue(converted.is_converted)
        self.assertEqual(converted.compatibility_state, "inactive")
        self.assertEqual(converted.inactive_reason, "converted")

    def test_conversion_records_date_and_actor(self):
        converted = convert_recommendation(
            self.recommendation.id,
            self.agent_id,
        )

        self.assertIsNotNone(converted.converted_at)
        self.assertEqual(converted.converted_by_user_id, self.agent_id)

    def test_conversion_preserves_score_and_commercial_status(self):
        converted = convert_recommendation(
            self.recommendation.id,
            self.agent_id,
        )

        self.assertEqual(converted.score, Decimal("85.00"))
        self.assertEqual(converted.commercial_status, "negotiation")

    def test_conversion_creates_history(self):
        convert_recommendation(
            self.recommendation.id,
            self.agent_id,
        )

        history = RecommendationHistory.objects.get(
            recommendation=self.recommendation,
            event_type="converted",
        )

        self.assertEqual(history.previous_compatibility_state, "active")
        self.assertEqual(history.new_compatibility_state, "inactive")
        self.assertEqual(history.previous_commercial_status, "negotiation")
        self.assertEqual(history.new_commercial_status, "negotiation")
        self.assertEqual(history.actor_type, "user")
        self.assertEqual(history.actor_id, self.agent_id)

    def test_already_converted_recommendation_is_rejected(self):
        convert_recommendation(
            self.recommendation.id,
            self.agent_id,
        )

        with self.assertRaises(ValueError):
            convert_recommendation(
                self.recommendation.id,
                self.agent_id,
            )
