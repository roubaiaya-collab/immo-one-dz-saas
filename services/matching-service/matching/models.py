import uuid

from django.db import models
from django.db.models import Q


class Recommendation(models.Model):

    class CompatibilityState(models.TextChoices):
        ACTIVE = "active", "Active"
        INACTIVE = "inactive", "Inactive"

    class CommercialStatus(models.TextChoices):
        NEW = "new", "New"
        CONTACTED = "contacted", "Contacted"
        INTERESTED = "interested", "Interested"
        VISIT_SCHEDULED = "visit_scheduled", "Visit Scheduled"
        NEGOTIATION = "negotiation", "Negotiation"

    class InactiveReason(models.TextChoices):
        PROPERTY_INELIGIBLE = "property_ineligible", "Property Ineligible"
        SCORE_BELOW_THRESHOLD = "score_below_threshold", "Score Below Threshold"
        REQUIRED_CRITERIA_FAILED = "required_criteria_failed", "Required Criteria Failed"
        CLIENT_INACTIVE = "client_inactive", "Client Inactive"
        CLIENT_DELETED = "client_deleted", "Client Deleted"
        PROPERTY_REJECTED = "property_rejected", "Property Rejected"
        CONVERTED = "converted", "Converted"
        INSUFFICIENT_DATA = "insufficient_data", "Insufficient Data"

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )

    agency_id = models.UUIDField(db_index=True)
    client_id = models.UUIDField()
    property_id = models.UUIDField()

    score = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True
    )

    compatibility_state = models.CharField(
        max_length=20,
        choices=CompatibilityState.choices,
        default=CompatibilityState.INACTIVE
    )

    commercial_status = models.CharField(
        max_length=30,
        choices=CommercialStatus.choices,
        default=CommercialStatus.NEW
    )

    scoring_configuration = models.ForeignKey(
        "ScoringConfiguration",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="recommendations"
    )

    inactive_reason = models.CharField(
        max_length=50,
        choices=InactiveReason.choices,
        null=True,
        blank=True
    )

    is_converted = models.BooleanField(default=False)
    converted_at = models.DateTimeField(null=True, blank=True)
    converted_by_user_id = models.UUIDField(null=True, blank=True)

    last_calculated_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "recommendations"
        constraints = [
            models.UniqueConstraint(
                fields=["agency_id", "client_id", "property_id"],
                name="unique_agency_client_property"
            ),

            models.CheckConstraint(
                condition=(
                    Q(score__isnull=True)
                    | Q(score__gte=0, score__lte=100)
                ),
                name="recommendation_score_range"
            ),

            models.CheckConstraint(
                condition=Q(
                    compatibility_state__in=["active", "inactive"]
                ),
               name="valid_recommendation_compatibility_state"
            ),

            models.CheckConstraint(
                condition=Q(
                    commercial_status__in=[
                        "new",
                        "contacted",
                        "interested",
                        "visit_scheduled",
                        "negotiation"
                    ]
                ),
                name="valid_recommendation_commercial_status"
            ),

            models.CheckConstraint(
                condition=(
                    Q(inactive_reason__isnull=True)
                    | Q(inactive_reason__in=[
                        "property_ineligible",
                        "score_below_threshold",
                        "required_criteria_failed",
                        "client_inactive",
                        "client_deleted",
                        "property_rejected",
                        "converted",
                        "insufficient_data"
                    ])
                ),
                name="valid_recommendation_inactive_reason"
            ),

            models.CheckConstraint(
                condition=(
                    Q(compatibility_state="inactive")
                    | Q(score__isnull=False, score__gte=50)
                ),
                name="active_recommendation_minimum_score"
            ),

            models.CheckConstraint(
                condition=(
                    Q(is_converted=False)
                    | Q(compatibility_state="inactive")
                ),
                name="converted_recommendation_inactive"
            ),
        ]

        indexes = [
            models.Index(
                fields=["agency_id", "client_id"],
                name="rec_agency_client_idx"
            ),
            models.Index(
                fields=["agency_id", "property_id"],
                name="rec_agency_property_idx"
            ),
            models.Index(
                fields=["agency_id", "compatibility_state"],
                name="rec_agency_state_idx"
            ),
        ]

    def __str__(self):
        return (
            f"Recommendation {self.id} "
            f"(client={self.client_id}, property={self.property_id})"
        )


class RecommendationHistory(models.Model):

    class ActorType(models.TextChoices):
        USER = "user", "User"
        PLATFORM_ADMIN = "platform_admin", "Platform Administrator"
        SYSTEM = "system", "System"

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )

    recommendation = models.ForeignKey(
        Recommendation,
        on_delete=models.PROTECT,
        related_name="history"
    )

    event_type = models.CharField(max_length=50)

    previous_compatibility_state = models.CharField(
        max_length=20,
        null=True,
        blank=True
    )

    new_compatibility_state = models.CharField(
        max_length=20,
        null=True,
        blank=True
    )

    previous_commercial_status = models.CharField(
        max_length=30,
        null=True,
        blank=True
    )

    new_commercial_status = models.CharField(
        max_length=30,
        null=True,
        blank=True
    )

    actor_type = models.CharField(
        max_length=20,
        choices=ActorType.choices
    )

    actor_id = models.UUIDField(null=True, blank=True)

    reason_code = models.CharField(
        max_length=50,
        null=True,
        blank=True
    )

    comment = models.TextField(null=True, blank=True)

    metadata = models.JSONField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "recommendation_history"

        indexes = [
            models.Index(
                fields=["recommendation", "created_at"],
                name="rec_history_date_idx"
            ),
        ]

        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.event_type} - {self.recommendation_id}"


class PropertyExclusion(models.Model):

    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        CANCELLED = "cancelled", "Cancelled"

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )

    agency_id = models.UUIDField(db_index=True)
    client_id = models.UUIDField()
    property_id = models.UUIDField()

    reason = models.ForeignKey(
        "RejectionReason",
        on_delete=models.PROTECT,
        related_name="exclusions"
    )

    reason_label_snapshot = models.CharField(max_length=255)

    comment = models.TextField(null=True, blank=True)

    excluded_by_user_id = models.UUIDField()
    excluded_at = models.DateTimeField(auto_now_add=True)

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ACTIVE
    )

    cancelled_by_user_id = models.UUIDField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "property_exclusions"

        constraints = [
            models.UniqueConstraint(
                fields=["agency_id", "client_id", "property_id"],
                condition=models.Q(status="active"),
                name="unique_active_property_exclusion"
            ),
        ]

        indexes = [
            models.Index(
                fields=["agency_id", "client_id"],
                name="exclusion_agency_client_idx"
            ),
        ]

    def __str__(self):
        return (
            f"Exclusion (client={self.client_id}, "
            f"property={self.property_id})"
        )


class RejectionReason(models.Model):

    class ReasonType(models.TextChoices):
        SYSTEM = "system", "System"
        AGENCY = "agency", "Agency"

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )

    agency_id = models.UUIDField(
        null=True,
        blank=True,
        db_index=True
    )

    label = models.CharField(max_length=255)

    reason_type = models.CharField(
        max_length=20,
        choices=ReasonType.choices
    )

    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "rejection_reasons"
        constraints = [
            models.CheckConstraint(
                condition=(
                    Q(reason_type="system", agency_id__isnull=True)
                    | Q(reason_type="agency", agency_id__isnull=False)
                ),
            name="rejection_reason_type_agency_consistency"
        ),
        ]
        indexes = [
            models.Index(
                fields=["agency_id", "is_active"],
                name="rejection_agency_active_idx"
            ),
        ]

    def __str__(self):
        return self.label


class ScoringConfiguration(models.Model):

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )

    version = models.PositiveIntegerField(unique=True)

    is_active = models.BooleanField(default=False)

    created_by_admin_id = models.UUIDField()

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "scoring_configurations"

        constraints = [
            models.UniqueConstraint(
                fields=["is_active"],
                condition=Q(is_active=True),
                name="unique_active_scoring_configuration"
            ),
        ]

        ordering = ["-version"]

    def __str__(self):
        return f"Scoring Configuration v{self.version}"


class ScoringConfigurationWeight(models.Model):

    class Category(models.TextChoices):
        BUDGET = "budget", "Budget"
        LOCATION = "location", "Location"
        PROPERTY_TYPE = "property_type", "Property Type"
        SURFACE = "surface", "Surface"
        BEDROOMS = "bedrooms", "Bedrooms"
        OTHER_CHARACTERISTICS = (
            "other_characteristics",
            "Other Characteristics"
        )

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )

    configuration = models.ForeignKey(
        ScoringConfiguration,
        on_delete=models.PROTECT,
        related_name="weights"
    )

    category = models.CharField(
        max_length=30,
        choices=Category.choices
    )

    weight = models.DecimalField(
        max_digits=5,
        decimal_places=2
    )

    class Meta:
        db_table = "scoring_configuration_weights"

        constraints = [
            models.UniqueConstraint(
                fields=["configuration", "category"],
                name="unique_configuration_category"
            ),
            models.CheckConstraint(
                condition=Q(weight__gte=0, weight__lte=100),
                name="scoring_weight_range"
            ),
        ]

    def __str__(self):
        return f"{self.category}: {self.weight}%"


class ProcessedEvent(models.Model):

    class ProcessingStatus(models.TextChoices):
        PROCESSING = "processing", "Processing"
        SUCCEEDED = "succeeded", "Succeeded"
        FAILED = "failed", "Failed"

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )

    event_id = models.UUIDField(unique=True)

    event_type = models.CharField(max_length=100)

    status = models.CharField(
        max_length=20,
        choices=ProcessingStatus.choices,
        default=ProcessingStatus.PROCESSING
    )

    error_message = models.TextField(null=True, blank=True)

    received_at = models.DateTimeField(auto_now_add=True)

    processed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "processed_events"

        indexes = [
            models.Index(
                fields=["status", "received_at"],
                name="processed_event_status_idx"
            ),
        ]

    def __str__(self):
        return f"{self.event_type} - {self.status}"