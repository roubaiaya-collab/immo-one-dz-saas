
import uuid

from django.conf import settings
from rest_framework import serializers

from .models import Property, PropertyMedia

ALLOWED_IMAGE_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}


class PropertySerializer(serializers.ModelSerializer):
    photo_count = serializers.IntegerField(source="media.count", read_only=True)

    class Meta:
        model = Property
        fields = [
            "id", "agency_id", "reference", "property_type", "transaction_type",
            "price", "address", "city", "zone", "surface", "rooms", "bedrooms",
            "status", "owner_id", "agent_id", "photo_count", "created_at", "updated_at",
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


class PropertyMediaSerializer(serializers.ModelSerializer):
    class Meta:
        model = PropertyMedia
        fields = ["id", "file", "created_at"]
        read_only_fields = ["id", "created_at"]

    def validate_file(self, value):
        if value.size > settings.MAX_PHOTO_SIZE:
            raise serializers.ValidationError("La photo dépasse 5 Mo.")
        # Le type vient du contenu réel de l'image, pas du nom du fichier.
        extension = ALLOWED_IMAGE_TYPES.get(getattr(value, "content_type", None))
        if extension is None:
            raise serializers.ValidationError("Formats acceptés : JPEG, PNG ou WebP.")
        value.name = f"{uuid.uuid4().hex}{extension}"
        return value



