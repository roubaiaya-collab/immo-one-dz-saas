from matching.services.scoring_service import (
    calculate_global_score,
    check_required_criteria,
    is_property_eligible,
    is_score_eligible,
)


def evaluate_compatibility(
    published,
    available,
    required_checks,
    category_scores,
    category_weights,
):
    """
    Evaluate property compatibility with a client's profile.
    """

    if not is_property_eligible(published, available):
        return {
            "compatibility_state": "inactive",
            "score": None,
            "inactive_reason": "property_ineligible",
        }

    if not check_required_criteria(required_checks):
        return {
            "compatibility_state": "inactive",
            "score": None,
            "inactive_reason": "required_criteria_failed",
        }

    score = calculate_global_score(
        category_scores,
        category_weights,
    )

    if score is None:
        return {
            "compatibility_state": "inactive",
            "score": None,
            "inactive_reason": "insufficient_data",
        }

    if not is_score_eligible(score):
        return {
            "compatibility_state": "inactive",
            "score": score,
            "inactive_reason": "score_below_threshold",
        }

    return {
        "compatibility_state": "active",
        "score": score,
        "inactive_reason": None,
    }