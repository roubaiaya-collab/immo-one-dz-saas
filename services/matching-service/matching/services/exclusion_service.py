from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from matching.models import (
    PropertyExclusion,
    Recommendation,
    RecommendationHistory,
    RejectionReason,
)


class ExclusionError(Exception):
    """
    Raised when a rejection or exclusion cancellation is not allowed.
    """


@transaction.atomic
def reject_recommendation(
    recommendation_id,
    agency_id,
    reason_id,
    actor_id,
    comment=None,
):
    """
    Reject a recommendation and create an active property exclusion.

    The recommendation must belong to ``agency_id``. It becomes inactive
    with reason ``property_rejected``. Its score and commercial status are
    preserved. A converted recommendation cannot be rejected.
    """

    recommendation = Recommendation.objects.select_for_update().get(
        id=recommendation_id,
        agency_id=agency_id,
    )

    if recommendation.is_converted:
        raise ExclusionError(
            "A converted recommendation cannot be rejected."
        )

    if actor_id is None:
        raise ExclusionError(
            "An actor ID is required to reject a recommendation."
        )

    reason = (
        RejectionReason.objects.filter(
            id=reason_id,
            is_active=True,
        )
        .filter(
            Q(agency_id__isnull=True)
            | Q(agency_id=recommendation.agency_id)
        )
        .first()
    )

    if reason is None:
        raise ExclusionError(
            "Rejection reason not found or not available for this agency."
        )

    has_active_exclusion = PropertyExclusion.objects.filter(
        agency_id=recommendation.agency_id,
        client_id=recommendation.client_id,
        property_id=recommendation.property_id,
        status=PropertyExclusion.Status.ACTIVE,
    ).exists()

    if has_active_exclusion:
        raise ExclusionError(
            "An active exclusion already exists for this client "
            "and property."
        )

    exclusion = PropertyExclusion.objects.create(
        agency_id=recommendation.agency_id,
        client_id=recommendation.client_id,
        property_id=recommendation.property_id,
        reason=reason,
        reason_label_snapshot=reason.label,
        comment=comment,
        excluded_by_user_id=actor_id,
        status=PropertyExclusion.Status.ACTIVE,
    )

    previous_state = recommendation.compatibility_state
    previous_status = recommendation.commercial_status

    recommendation.compatibility_state = "inactive"
    recommendation.inactive_reason = "property_rejected"
    recommendation.save(
        update_fields=[
            "compatibility_state",
            "inactive_reason",
            "updated_at",
        ]
    )

    RecommendationHistory.objects.create(
        recommendation=recommendation,
        event_type="property_rejected",
        previous_compatibility_state=previous_state,
        new_compatibility_state="inactive",
        previous_commercial_status=previous_status,
        new_commercial_status=previous_status,
        actor_type=RecommendationHistory.ActorType.USER,
        actor_id=actor_id,
        reason_code="property_rejected",
        comment=comment,
        metadata={
            "exclusion_id": str(exclusion.id),
            "rejection_reason_id": str(reason.id),
        },
    )

    return recommendation, exclusion


@transaction.atomic
def cancel_exclusion(exclusion_id, agency_id, actor_id=None):
    """
    Cancel an active exclusion belonging to ``agency_id``.

    Behavior:

    - The exclusion is marked ``cancelled`` and records the cancelling
      actor and timestamp.
    - The recommendation remains inactive.
    - The recommendation's commercial status is reset to ``new``, unless
      it is converted. This follows the approved database business rule.
    - The cancellation is recorded in recommendation history when a
      recommendation exists.
    - Matching is not launched automatically. A future matching run
      re-evaluates the client-property pair and may reactivate it when
      it is eligible.
    """

    exclusion = PropertyExclusion.objects.select_for_update().get(
        id=exclusion_id,
        agency_id=agency_id,
    )

    if exclusion.status != PropertyExclusion.Status.ACTIVE:
        raise ExclusionError(
            "Only an active exclusion can be cancelled."
        )

    recommendation = Recommendation.objects.filter(
        agency_id=exclusion.agency_id,
        client_id=exclusion.client_id,
        property_id=exclusion.property_id,
    ).first()

    exclusion.status = PropertyExclusion.Status.CANCELLED
    exclusion.cancelled_by_user_id = actor_id
    exclusion.cancelled_at = timezone.now()
    exclusion.save(
        update_fields=[
            "status",
            "cancelled_by_user_id",
            "cancelled_at",
        ]
    )

    if recommendation is not None:
        previous_status = recommendation.commercial_status

        if (
            not recommendation.is_converted
            and recommendation.commercial_status != "new"
        ):
            recommendation.commercial_status = "new"
            recommendation.save(
                update_fields=[
                    "commercial_status",
                    "updated_at",
                ]
            )

        RecommendationHistory.objects.create(
            recommendation=recommendation,
            event_type="exclusion_cancelled",
            previous_compatibility_state=(
                recommendation.compatibility_state
            ),
            new_compatibility_state=(
                recommendation.compatibility_state
            ),
            previous_commercial_status=previous_status,
            new_commercial_status=(
                recommendation.commercial_status
            ),
            actor_type=RecommendationHistory.ActorType.USER,
            actor_id=actor_id,
            reason_code="exclusion_cancelled",
            metadata={"exclusion_id": str(exclusion.id)},
        )

    return exclusion
