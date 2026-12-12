"""Serializers for the dashboard endpoint."""

from rest_framework import serializers

from matching.services.dashboard_service import (
    SOURCE_AVAILABLE,
    SOURCE_UNAVAILABLE,
)

AVAILABILITY_CHOICES = (SOURCE_AVAILABLE, SOURCE_UNAVAILABLE)


class DashboardDataSerializer(serializers.Serializer):
    """Counters. ``None`` only marks a counter of an unavailable service."""

    properties_count = serializers.IntegerField(allow_null=True)
    clients_count = serializers.IntegerField(allow_null=True)
    search_profiles_count = serializers.IntegerField(allow_null=True)
    visits_count = serializers.IntegerField(allow_null=True)

    recommendations_count = serializers.IntegerField()
    active_recommendations_count = serializers.IntegerField()
    converted_recommendations_count = serializers.IntegerField()

    recommendations_by_compatibility_state = serializers.DictField(
        child=serializers.IntegerField(),
    )
    recommendations_by_commercial_status = serializers.DictField(
        child=serializers.IntegerField(),
    )


class DashboardAvailabilitySerializer(serializers.Serializer):
    properties = serializers.ChoiceField(choices=AVAILABILITY_CHOICES)
    clients = serializers.ChoiceField(choices=AVAILABILITY_CHOICES)
    activities = serializers.ChoiceField(choices=AVAILABILITY_CHOICES)


class DashboardResponseSerializer(serializers.Serializer):
    data = DashboardDataSerializer()
    availability = DashboardAvailabilitySerializer()
    errors = serializers.DictField(
        child=serializers.CharField(),
        required=False,
    )


__all__ = [
    "AVAILABILITY_CHOICES",
    "DashboardAvailabilitySerializer",
    "DashboardDataSerializer",
    "DashboardResponseSerializer",
]
