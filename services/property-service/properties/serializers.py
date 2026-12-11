from rest_framework import serializers

from .models import Property


class PropertySerializer(serializers.ModelSerializer):
    class Meta:
        model = Property
        fields = [
            "id", "agency_id", "reference", "property_type", "transaction_type",
            "price", "address", "city", "zone", "surface", "rooms", "bedrooms",
            "status", "owner_id", "agent_id", "created_at", "updated_at",
        ]
        # L'agence et l'agent viennent du jeton, jamais de la requête.
        read_only_fields = ["id", "agency_id", "agent_id", "created_at", "updated_at"]

    def validate_price(self, value):
        if value <= 0:
            raise serializers.ValidationError("Le prix doit être supérieur à 0.")
        return value

    def validate_surface(self, value):
        if value is not None and value <= 0:
            raise serializers.ValidationError("La surface doit être supérieure à 0.")
        return value

    def validate_reference(self, value):
        agency_id = self.context["request"].user.agency_id
        existing = Property.objects.filter(agency_id=agency_id, reference=value)
        if self.instance:
            existing = existing.exclude(pk=self.instance.pk)
        if existing.exists():
            raise serializers.ValidationError(
                "Cette référence existe déjà dans votre agence."
            )
        return value