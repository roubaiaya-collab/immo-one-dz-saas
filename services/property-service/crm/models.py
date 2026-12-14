import uuid

from django.db import models

from properties.models import Property


class Client(models.Model):
    """Client d'une agence, avec ses statuts commercial et de suivi."""

    class ClientType(models.TextChoices):
        BUYER = "acheteur", "Acheteur"
        TENANT = "locataire", "Locataire"
        OWNER = "propriétaire", "Propriétaire"

    class CommercialStatus(models.TextChoices):
        PENDING = "En attente", "En attente"
        NEGOTIATING = "En négociation", "En négociation"
        SATISFIED = "Satisfait", "Satisfait"

    class FollowUpStatus(models.TextChoices):
        NEW = "Nouveau", "Nouveau"
        IN_PROGRESS = "En cours", "En cours"
        TO_FOLLOW_UP = "À relancer", "À relancer"
        CONVERTED = "Converti", "Converti"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    agency_id = models.UUIDField(db_index=True)
    name = models.CharField(max_length=150)
    email = models.EmailField()
    phone = models.CharField(max_length=30)
    client_type = models.CharField(max_length=20, choices=ClientType.choices)
    commercial_status = models.CharField(
        max_length=30,
        choices=CommercialStatus.choices,
        default=CommercialStatus.PENDING,
    )
    follow_up_status = models.CharField(
        max_length=30,
        choices=FollowUpStatus.choices,
        default=FollowUpStatus.NEW,
    )
    notes = models.TextField(blank=True)
    created_by_id = models.UUIDField(db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.name} ({self.get_client_type_display()})"


class SearchProfile(models.Model):
    """Profil de recherche rattaché à un client."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    agency_id = models.UUIDField(db_index=True)
    client = models.ForeignKey(
        Client, on_delete=models.CASCADE, related_name="search_profiles"
    )
    transaction_type = models.CharField(
        max_length=10, choices=Property.TransactionType.choices
    )
    property_type = models.CharField(
        max_length=20, choices=Property.PropertyType.choices
    )
    city = models.CharField(max_length=100)
    budget = models.DecimalField(max_digits=14, decimal_places=2)
    surface_min = models.DecimalField(
        max_digits=8, decimal_places=2, null=True, blank=True
    )
    rooms_min = models.PositiveSmallIntegerField(null=True, blank=True)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.client.name} - {self.get_property_type_display()} ({self.city})"


class Visit(models.Model):
    """Rendez-vous ou visite partagé entre le manager et l'agent."""

    class VisitType(models.TextChoices):
        VISIT = "Visite", "Visite"
        APPOINTMENT = "RDV", "RDV"
        FOLLOW_UP = "Relance", "Relance"
        MEETING = "Réunion", "Réunion"

    class Status(models.TextChoices):
        PENDING = "À confirmer", "À confirmer"
        CONFIRMED = "Confirmée", "Confirmée"
        COMPLETED = "Terminée", "Terminée"
        CANCELLED = "Annulée", "Annulée"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    agency_id = models.UUIDField(db_index=True)
    client = models.ForeignKey(
        Client, on_delete=models.CASCADE, related_name="visits"
    )
    property = models.ForeignKey(
        Property,
        on_delete=models.SET_NULL,
        related_name="visits",
        null=True,
        blank=True,
    )
    created_by_id = models.UUIDField(db_index=True)
    scheduled_date = models.DateField()
    scheduled_time = models.TimeField()
    duration_minutes = models.PositiveSmallIntegerField(default=60)
    visit_type = models.CharField(
        max_length=20, choices=VisitType.choices, default=VisitType.VISIT
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING
    )
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["scheduled_date", "scheduled_time", "created_at"]

    def __str__(self):
        return f"{self.client.name} - {self.scheduled_date} {self.scheduled_time}"
