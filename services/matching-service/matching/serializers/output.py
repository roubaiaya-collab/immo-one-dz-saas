from rest_framework import serializers

from matching.models import (
    PropertyExclusion,
    Recommendation,
    RecommendationHistory,
    RejectionReason,
)


class RecommendationSerializer(serializers.ModelSerializer):
    scoring_configuration_id = serializers.UUIDField(
        read_only=True,
        allow_null=True,
    )

    class Meta:
        model = Recommendation
        fields = [
            "id",
            "agency_id",
            "client_id",
            "property_id",
            "score",
            "compatibility_state",
            "inactive_reason",
            "commercial_status",
            "scoring_configuration_id",
            "is_converted",
            "converted_at",
            "converted_by_user_id",
            "last_calculated_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class RecommendationHistorySerializer(serializers.ModelSerializer):

    class Meta:
        model = RecommendationHistory
        fields = [
            "id",
            "recommendation_id",
            "event_type",
            "previous_compatibility_state",
            "new_compatibility_state",
            "previous_commercial_status",
            "new_commercial_status",
            "actor_type",
            "actor_id",
            "reason_code",
            "comment",
            "metadata",
            "created_at",
        ]
        read_only_fields = fields


class ExclusionSerializer(serializers.ModelSerializer):
    reason_id = serializers.UUIDField(read_only=True)

    class Meta:
        model = PropertyExclusion
        fields = [
            "id",
            "agency_id",
            "client_id",
            "property_id",
            "reason_id",
            "reason_label_snapshot",
            "comment",
            "excluded_by_user_id",
            "excluded_at",
            "status",
            "cancelled_by_user_id",
            "cancelled_at",
        ]
        read_only_fields = fields


class MatchingRunResponseSerializer(serializers.Serializer):
    count = serializers.IntegerField()
    results = RecommendationSerializer(many=True)


class RejectionResultSerializer(serializers.Serializer):
    recommendation = RecommendationSerializer()
    exclusion = ExclusionSerializer()


class RejectionReasonSerializer(serializers.ModelSerializer):
    is_system = serializers.SerializerMethodField()

    class Meta:
        model = RejectionReason
        fields = [
            "id",
            "agency_id",
            "label",
            "reason_type",
            "is_active",
            "is_system",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_is_system(self, obj) -> bool:
        return obj.agency_id is None

