from decimal import Decimal

from matching.services.input_builder import build_scoring_inputs
from matching.services.matching_engine import evaluate_compatibility
from matching.services.recommendation_service import save_recommendation
from matching.services.scoring_configuration_service import (
    get_active_configuration,
    get_active_weights,
)


def _get_property_id(property_data):
    if not isinstance(property_data, dict):
        raise ValueError("Each property must be a dictionary.")

    property_id = property_data.get("id")
    if property_id is None:
        property_id = property_data.get("property_id")

    if property_id is None or (
        isinstance(property_id, str) and not property_id.strip()
    ):
        raise ValueError(
            "Each property must include a non-empty 'id'."
        )

    return property_id


def _score_sort_key(recommendation):
    # Recommendations without a score are placed last.
    if recommendation.score is None:
        return (True, Decimal("0"))

    return (False, -recommendation.score)


def run_matching_for_client(
    agency_id,
    client_id,
    client_profile,
    properties,
):
    """
    Run matching for one client against a list of candidate properties.

    The active scoring configuration is used for every property. Each
    result is persisted through the existing recommendation service, so
    exclusions, conversion rules and history are preserved.

    Returns the saved recommendations sorted by descending score, with
    recommendations that have no score placed last.
    """

    configuration = get_active_configuration()
    weights = get_active_weights(configuration)

    recommendations = []

    for property_data in properties:
        inputs = build_scoring_inputs(
            client_profile,
            property_data,
        )

        evaluation_result = evaluate_compatibility(
            inputs["published"],
            inputs["available"],
            inputs["required_checks"],
            inputs["category_scores"],
            weights,
        )

        recommendation = save_recommendation(
            agency_id=agency_id,
            client_id=client_id,
            property_id=_get_property_id(property_data),
            evaluation_result=evaluation_result,
            scoring_configuration=configuration,
        )

        recommendations.append(recommendation)

    return sorted(recommendations, key=_score_sort_key)
