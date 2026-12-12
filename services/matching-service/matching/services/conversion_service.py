
from django.db import transaction
from django.utils import timezone

from matching.models import Recommendation, RecommendationHistory


@transaction.atomic
def convert_recommendation(recommendation_id, actor_id):
    """
    Mark a recommendation as converted.
    """

    recommendation = Recommendation.objects.select_for_update().get(
        id=recommendation_id
    )

    if recommendation.is_converted:
        raise ValueError("Recommendation is already converted.")

    previous_state = recommendation.compatibility_state
    previous_status = recommendation.commercial_status

    recommendation.is_converted = True
    recommendation.compatibility_state = "inactive"
    recommendation.inactive_reason = "converted"
    recommendation.converted_at = timezone.now()
    recommendation.converted_by_user_id = actor_id

    recommendation.save(
        update_fields=[
            "is_converted",
            "compatibility_state",
            "inactive_reason",
            "converted_at",
            "converted_by_user_id",
            "updated_at",
        ]
    )

    RecommendationHistory.objects.create(
        recommendation=recommendation,
        event_type="converted",
        previous_compatibility_state=previous_state,
        new_compatibility_state="inactive",
        previous_commercial_status=previous_status,
        new_commercial_status=previous_status,
        actor_type=RecommendationHistory.ActorType.USER,
        actor_id=actor_id,
        reason_code="converted",
    )

    return recommendation
