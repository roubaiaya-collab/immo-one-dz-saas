
from django.db import transaction

from matching.models import Recommendation, RecommendationHistory


@transaction.atomic
def update_commercial_status(
    recommendation_id,
    new_status,
    actor_id,
):
    """
    Update the commercial status of a recommendation.
    """

    recommendation = Recommendation.objects.select_for_update().get(
        id=recommendation_id
    )

    valid_statuses = Recommendation.CommercialStatus.values

    if new_status not in valid_statuses:
        raise ValueError("Invalid commercial status.")

    if recommendation.is_converted:
        raise ValueError(
            "Cannot update the status of a converted recommendation."
        )

    previous_status = recommendation.commercial_status

    if previous_status == new_status:
        return recommendation

    recommendation.commercial_status = new_status
    recommendation.save(
        update_fields=["commercial_status", "updated_at"]
    )

    RecommendationHistory.objects.create(
        recommendation=recommendation,
        event_type="commercial_status_changed",
        previous_compatibility_state=recommendation.compatibility_state,
        new_compatibility_state=recommendation.compatibility_state,
        previous_commercial_status=previous_status,
        new_commercial_status=new_status,
        actor_type=RecommendationHistory.ActorType.USER,
        actor_id=actor_id,
    )

    return recommendation
