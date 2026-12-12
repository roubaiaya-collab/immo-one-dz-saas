from django.db import models

import uuid

from django.contrib.auth.models import AbstractUser
from django.contrib.auth.models import UserManager as DjangoUserManager
from django.core.exceptions import ValidationError
from django.db import models


class Agency(models.Model):
    """Une agence immobilière cliente de la platforme."""

    class Status(models.TextChoices):
        PENDING = "pending", "En attente"
        ACTIVE = "active", "Active"
        SUSPENDED = "suspended", "Suspendue"

    id = models. UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=150)
    address = models.CharField(max_length=255, blank=True)
    phone = models.CharField(max_length=30, blank=True)
    email = models.EmailField(blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name


class UserManager(DjangoUserManager):
    """Gestionnaire d'utilisateurs : createsuperuser crée un super_admin sans agence."""

    def create_superuser(self, username, email=None, password=None, **extra_fields):
        extra_fields.setdefault("role", "super_admin")
        extra_fields.setdefault("agency", None)
        return super().create_superuser(username, email, password, **extra_fields)


class User(AbstractUser):
    """Utilisateur de la plateforme (extension du modèle Django)."""

    class Role(models.TextChoices):
        SUPER_ADMIN = "super_admin", "Super administrateur"
        ADMIN = "admin", "Administrateur d'agence"
        MANAGER = "manager", "Manager"
        AGENT = "agent", "Agent"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True)
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.AGENT)
    agency = models.ForeignKey(
        Agency,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="users",
    )
    objects = UserManager()


    def clean(self):
        super().clean()
        if self.role == self.Role.SUPER_ADMIN and self.agency_id is not None:
            raise ValidationError("Le super administrateur ne doit pas être rattaché à une agence.")
        if self.role != self.Role.SUPER_ADMIN and self.agency_id is None:
            raise ValidationError("Ce rôle doit être rattaché à une agence.")

    def __str__(self):
        return f"{self.username} ({self.role})"


class Plan(models.Model):
    """Forfait d'abonnement (Starter, Pro, Enterprise)."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    code = models.SlugField(max_length=30, unique=True)
    name = models.CharField(max_length=60)
    price = models.DecimalField(max_digits=10, decimal_places=2)  # en DZD par mois
    max_agents = models.PositiveIntegerField()
    max_properties = models.PositiveIntegerField()
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return self.name


class Subscription(models.Model):
    """Abonnement d'une agence : son forfait actuel et sa date de fin."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    agency = models.OneToOneField(
        Agency, on_delete=models.CASCADE, related_name="subscription"
    )
    plan = models.ForeignKey(
        Plan, on_delete=models.PROTECT, related_name="subscriptions"
    )
    started_at = models.DateTimeField()
    ends_at = models.DateTimeField()

    def __str__(self):
        return f"{self.agency} - {self.plan}"


class Payment(models.Model):
    """Tentative de paiement (simulé) d'un forfait."""

    class Status(models.TextChoices):
        PENDING = "pending", "En attente"
        PAID = "paid", "Payé"
        FAILED = "failed", "Échoué"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    agency = models.ForeignKey(Agency, on_delete=models.CASCADE, related_name="payments")
    plan = models.ForeignKey(Plan, on_delete=models.PROTECT, related_name="payments")
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    status = models.CharField(
        max_length=10, choices=Status.choices, default=Status.PENDING
    )
    provider = models.CharField(max_length=30, default="simulated")
    invoice_number = models.CharField(max_length=30, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.agency} - {self.plan} ({self.status})"

