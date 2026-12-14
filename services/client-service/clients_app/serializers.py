from rest_framework import serializers
from .models import Client, SearchProfile, Interaction


class AgencyClientValidationMixin:
    """Makes sure a SearchProfile or Interaction only links to a Client from the same agency."""

    def validate_client(self, client):
        request = self.context.get("request")
        if request and client.agency_id != request.user.agency_id:
            raise serializers.ValidationError("Client introuvable dans votre agence.")
        return client


class SearchProfileSerializer(AgencyClientValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = SearchProfile
        fields = "__all__"
        read_only_fields = ["id", "agency_id", "created_at"]

    def validate(self, data):
        budget_min = data.get("budget_min", getattr(self.instance, "budget_min", 0))
        budget_max = data.get("budget_max", getattr(self.instance, "budget_max", 0))
        if budget_min > budget_max:
            raise serializers.ValidationError(
                "Le budget minimum ne peut pas dépasser le budget maximum."
            )
        return data


class InteractionSerializer(AgencyClientValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = Interaction
        fields = "__all__"
        read_only_fields = ["id", "agency_id", "date"]


class ClientSerializer(serializers.ModelSerializer):
    search_profiles = SearchProfileSerializer(many=True, read_only=True)
    interactions = InteractionSerializer(many=True, read_only=True)

    class Meta:
        model = Client
        fields = "__all__"
        read_only_fields = ["id", "agency_id", "created_at"]
