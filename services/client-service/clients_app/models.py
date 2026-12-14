import uuid
from django.db import models

class Client(models.Model):
    CLIENT_TYPE = [
        ('buyer', 'Acheteur'),
        ('tenant', 'Locataire'),
        ('owner', 'Propriétaire'),
    ]
    STATUS_CHOICES = [
        ('active', 'Actif'),
        ('pending', 'En négociation'),
        ('inactive', 'Inactif'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    agency_id = models.UUIDField(db_index=True)
    assigned_agent_id = models.UUIDField(null=True, blank=True)
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    phone = models.CharField(max_length=20)
    email = models.EmailField(blank=True, null=True)
    client_type = models.CharField(max_length=20, choices=CLIENT_TYPE, default='buyer')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='active')
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.first_name} {self.last_name} ({self.client_type})"

class SearchProfile(models.Model):
    TRANSACTION_TYPES = [
        ('sale', 'Achat'),
        ('rent', 'Location'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    agency_id = models.UUIDField(db_index=True)
    client = models.ForeignKey(Client, on_delete=models.CASCADE, related_name='search_profiles')
    transaction_type = models.CharField(max_length=20, choices=TRANSACTION_TYPES, default='sale')
    property_type = models.CharField(max_length=50) # e.g. Appartement, Villa, Terrain
    budget_min = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    budget_max = models.DecimalField(max_digits=12, decimal_places=2)
    zones = models.CharField(max_length=255) # e.g. Alger, Oran
    surface_min = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    rooms_min = models.IntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def clean(self):
        from django.core.exceptions import ValidationError
        if self.budget_min > self.budget_max:
            raise ValidationError("Le budget minimum ne peut pas dépasser le budget maximum.")

class Interaction(models.Model):
    INTERACTION_TYPES = [
        ('call', 'Appel'),
        ('email', 'Email'),
        ('meeting', 'Réunion'),
        ('note', 'Note'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    agency_id = models.UUIDField(db_index=True)
    client = models.ForeignKey(Client, on_delete=models.CASCADE, related_name='interactions')
    agent_id = models.UUIDField()
    interaction_type = models.CharField(max_length=20, choices=INTERACTION_TYPES)
    notes = models.TextField()
    date = models.DateTimeField(auto_now_add=True)

