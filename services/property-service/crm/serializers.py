from rest_framework import serializers

from properties.models import Property

from .models import Client, SearchProfile, Visit


VISIT_STATUS_TRANSITIONS = {
    Visit.Status.PENDING: {Visit.Status.CONFIRMED, Visit.Status.CANCELLED},
    Visit.Status.CONFIRMED: {Visit.Status.COMPLETED, Visit.Status.CANCELLED},
    Visit.Status.COMPLETED: set(),
    Visit.Status.CANCELLED: set(),
}


def _current_agency_id(serializer):
    request = serializer.context.get("request")
    return getattr(getattr(request, "user", None), "agency_id", None)


class ClientSerializer(serializers.ModelSerializer):
    class Meta:
        model = Client
        fields = [
            "id",
            "agency_id",
            "name",
            "email",
            "phone",
            "client_type",
            "commercial_status",
            "follow_up_status",
            "notes",
            "created_by_id",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "agency_id",
            "created_by_id",
            "created_at",
            "updated_at",
        ]

    def validate_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Le nom du client est obligatoire.")
        return value

    def validate_phone(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Le téléphone du client est obligatoire.")
        return value


class ClientAgentUpdateSerializer(serializers.ModelSerializer):
    """Champs qu'un agent peut modifier sur un client."""

    class Meta:
        model = Client
        fields = ["follow_up_status", "notes"]


class SearchProfileSerializer(serializers.ModelSerializer):
    client_name = serializers.CharField(source="client.name", read_only=True)

    class Meta:
        model = SearchProfile
        fields = [
            "id",
            "agency_id",
            "client",
            "client_name",
            "transaction_type",
            "property_type",
            "city",
            "budget",
            "surface_min",
            "rooms_min",
            "notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "agency_id",
            "client_name",
            "created_at",
            "updated_at",
        ]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        agency_id = _current_agency_id(self)
        if agency_id:
            self.fields["client"].queryset = Client.objects.filter(
                agency_id=agency_id
            )

    def validate_client(self, value):
        agency_id = _current_agency_id(self)
        if agency_id and str(value.agency_id) != str(agency_id):
            raise serializers.ValidationError(
                "Ce client n'appartient pas à votre agence."
            )
        return value

    def validate_city(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("La ville est obligatoire.")
        return value

    def validate_budget(self, value):
        if value <= 0:
            raise serializers.ValidationError("Le budget doit être supérieur à 0.")
        return value

    def validate_surface_min(self, value):
        if value is not None and value <= 0:
            raise serializers.ValidationError(
                "La surface minimale doit être supérieure à 0."
            )
        return value

    def validate_rooms_min(self, value):
        if value is not None and value < 1:
            raise serializers.ValidationError(
                "Le nombre de pièces minimum doit être supérieur ou égal à 1."
            )
        return value


class VisitSerializer(serializers.ModelSerializer):
    client_name = serializers.CharField(source="client.name", read_only=True)
    property_reference = serializers.SerializerMethodField()

    class Meta:
        model = Visit
        fields = [
            "id",
            "agency_id",
            "client",
            "client_name",
            "property",
            "property_reference",
            "created_by_id",
            "scheduled_date",
            "scheduled_time",
            "duration_minutes",
            "visit_type",
            "status",
            "notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "agency_id",
            "client_name",
            "property_reference",
            "created_by_id",
            "created_at",
            "updated_at",
        ]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        agency_id = _current_agency_id(self)
        if agency_id:
            self.fields["client"].queryset = Client.objects.filter(
                agency_id=agency_id
            )
            self.fields["property"].queryset = Property.objects.filter(
                agency_id=agency_id
            )

    def get_property_reference(self, obj):
        return obj.property.reference if obj.property else None

    def validate_client(self, value):
        agency_id = _current_agency_id(self)
        if agency_id and str(value.agency_id) != str(agency_id):
            raise serializers.ValidationError(
                "Ce client n'appartient pas à votre agence."
            )
        return value

    def validate_property(self, value):
        if value is None:
            return value
        agency_id = _current_agency_id(self)
        if agency_id and str(value.agency_id) != str(agency_id):
            raise serializers.ValidationError(
                "Ce bien n'appartient pas à votre agence."
            )
        return value

    def validate_duration_minutes(self, value):
        if value is not None and value < 1:
            raise serializers.ValidationError(
                "La durée doit être supérieure ou égale à 1 minute."
            )
        return value

    def validate(self, attrs):
        instance = self.instance
        if instance is not None:
            new_status = attrs.get("status", instance.status)
            if new_status != instance.status:
                allowed = VISIT_STATUS_TRANSITIONS.get(instance.status, set())
                if new_status not in allowed:
                    raise serializers.ValidationError(
                        {
                            "status": (
                                f"Transition de statut impossible : "
                                f"{instance.status} → {new_status}."
                            )
                        }
                    )

        scheduled_date = attrs.get(
            "scheduled_date",
            instance.scheduled_date if instance is not None else None,
        )
        scheduled_time = attrs.get(
            "scheduled_time",
            instance.scheduled_time if instance is not None else None,
        )
        status = attrs.get(
            "status",
            instance.status if instance is not None else Visit.Status.PENDING,
        )
        if (
            scheduled_date is not None
            and scheduled_time is not None
            and status in (Visit.Status.PENDING, Visit.Status.CONFIRMED)
        ):
            agency_id = _current_agency_id(self)
            if agency_id is None and instance is not None:
                agency_id = instance.agency_id

            request = self.context.get("request")
            user = getattr(request, "user", None)
            agent_id = (
                instance.created_by_id
                if instance is not None
                else getattr(user, "id", None)
            )
            if agency_id and agent_id:
                conflicts = Visit.objects.filter(
                    agency_id=agency_id,
                    created_by_id=agent_id,
                    scheduled_date=scheduled_date,
                    scheduled_time=scheduled_time,
                    status__in=[
                        Visit.Status.PENDING,
                        Visit.Status.CONFIRMED,
                    ],
                )
                if instance is not None:
                    conflicts = conflicts.exclude(pk=instance.pk)
                if conflicts.exists():
                    raise serializers.ValidationError(
                        "Conflit d'horaire : cet agent a déjà une visite prévue "
                        "à cette date et à cette heure."
                    )
        return attrs
