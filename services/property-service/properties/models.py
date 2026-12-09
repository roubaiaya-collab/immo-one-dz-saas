from django.db import models

import uuid


class Property(models.Model):
    """Un bien immobilier d'une agence."""

    class PropertyType(models.TextChoices):
        APARTMENT = "apartment", "Appartement"
        VILLA = "villa", "Villa"
        HOUSE = "house", "Maison"
        LAND = "land", "Terrain"
        COMMERCIAL = "commercial", "Local commercial"
        OFFICE = "office", "Bureau"

    class TransactionType(models.TextChoices):
        SALE = "sale", "Vente"
        RENT = "rent", "Location"

    class Status(models.TextChoices):
        AVAILABLE = "available", "Disponible"
        RESERVED = "reserved", "Réservé"
        NEGOTIATING = "negotiating", "En négociation"
        SOLD = "sold", "Vendu"
        RENTED = "rented", "Loué"
        ARCHIVED = "archived", "Archivé"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    #pas de clé étrangère : l'agenceet l'agent vivent dans le service identity
    agency_id = models.UUIDField(db_index=True)
    reference = models.CharField(max_length=50)
    property_type = models.CharField(max_length=20, choices=PropertyType.choices)
    transaction_type = models.CharField(max_length=10, choices=TransactionType.choices)
    price = models.DecimalField(max_digits=14, decimal_places=2)
    address = models.CharField(max_length=255)
    city = models.CharField(max_length=100)
    zone = models.CharField(max_length=100, blank=True)
    surface = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    rooms = models.PositiveSmallIntegerField(null=True, blank=True)
    bedrooms = models.PositiveSmallIntegerField(null=True, blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.AVAILABLE
    )
    owner_id = models.UUIDField(null=True, blank=True)  # client du service clients
    agent_id = models.UUIDField(null=True, blank=True)  # utilisateur d'identity
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["agency_id", "reference"], name="unique_reference_per_agency"
            )
        ]

    def __str__(self):
        return f"{self.reference} ({self.city})"



def photo_path(instance, filename):
    return f"properties/{instance.agency_id}/{filename}"


class PropertyMedia(models.Model):
    """Photo d'un bien."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    agency_id = models.UUIDField(db_index=True)
    property = models.ForeignKey(
        Property, on_delete=models.CASCADE, related_name="media"
    )
    file = models.ImageField(upload_to=photo_path)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]


