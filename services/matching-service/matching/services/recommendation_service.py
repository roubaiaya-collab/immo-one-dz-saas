
from django.db import transaction
from django.utils import timezone

from matching.models import (
    Recommendation,
    RecommendationHistory,
    PropertyExclusion,
)


def _save_history(
    recommendation,
    event_type,
    previous_state,
    new_state,
    previous_status,
    new_status,
    previous_score,
    new_score,
    previous_reason,
    new_reason,
):
    RecommendationHistory.objects.create(
        recommendation=recommendation,
        event_type=event_type,
        previous_compatibility_state=previous_state,
        new_compatibility_state=new_state,
        previous_commercial_status=previous_status,
        new_commercial_status=new_status,
        actor_type=RecommendationHistory.ActorType.SYSTEM,
        reason_code=new_reason,
        metadata={
            "previous_score": (
                str(previous_score) if previous_score is not None else None
            ),
            "new_score": str(new_score) if new_score is not None else None,
            "previous_inactive_reason": previous_reason,
            "new_inactive_reason": new_reason,
        },
    )


@transaction.atomic
def save_recommendation(
    agency_id,
    client_id,
    property_id,
    evaluation_result,
    scoring_configuration=None,
):
    """
    Create or update a recommendation and record important changes.
    """

    result = evaluation_result.copy()

    # Check whether the property has an active exclusion.
    has_active_exclusion = PropertyExclusion.objects.filter(
        agency_id=agency_id,
        client_id=client_id,
        property_id=property_id,
        status=PropertyExclusion.Status.ACTIVE,
    ).exists()

    if has_active_exclusion:
        result["compatibility_state"] = "inactive"
        result["inactive_reason"] = "property_rejected"

    recommendation, created = Recommendation.objects.get_or_create(
        agency_id=agency_id,
        client_id=client_id,
        property_id=property_id,
        defaults={
            "score": result["score"],
            "compatibility_state": result["compatibility_state"],
            "inactive_reason": result["inactive_reason"],
            "scoring_configuration": scoring_configuration,
            "last_calculated_at": timezone.now(),
        },
    )

    # Expose creation for callers that must react only to new records (for
    # example the RabbitMQ integration publishing recommendation.created).
    # This is transient metadata; it changes no stored field or business rule.
    recommendation.was_created = created

    # A converted recommendation must never be reactivated automatically.
    if recommendation.is_converted:
        return recommendation

    if created:
        _save_history(
            recommendation=recommendation,
            event_type="created",
            previous_state=None,
            new_state=recommendation.compatibility_state,
            previous_status=None,
            new_status=recommendation.commercial_status,
            previous_score=None,
            new_score=recommendation.score,
            previous_reason=None,
            new_reason=recommendation.inactive_reason,
        )

        return recommendation

    # Keep the previous values for history.
    previous_state = recommendation.compatibility_state
    previous_status = recommendation.commercial_status
    previous_score = recommendation.score
    previous_reason = recommendation.inactive_reason
    previous_configuration_id = recommendation.scoring_configuration_id

    # Update compatibility information.
    recommendation.score = result["score"]
    recommendation.compatibility_state = result["compatibility_state"]
    recommendation.inactive_reason = result["inactive_reason"]
    recommendation.last_calculated_at = timezone.now()

    if scoring_configuration is not None:
        recommendation.scoring_configuration = scoring_configuration

    changed = (
        previous_score != recommendation.score
        or previous_state != recommendation.compatibility_state
        or previous_reason != recommendation.inactive_reason
        or (
            scoring_configuration is not None
            and previous_configuration_id != scoring_configuration.id
        )
    )

    recommendation.save()

    # Record history only when something important changed.
    if changed:
        _save_history(
            recommendation=recommendation,
            event_type="recalculated",
            previous_state=previous_state,
            new_state=recommendation.compatibility_state,
            previous_status=previous_status,
            new_status=recommendation.commercial_status,
            previous_score=previous_score,
            new_score=recommendation.score,
            previous_reason=previous_reason,
            new_reason=recommendation.inactive_reason,
        )

    return recommendation
