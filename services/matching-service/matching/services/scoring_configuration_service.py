import uuid
from decimal import Decimal

from django.db import transaction

from matching.models import (
    ScoringConfiguration,
    ScoringConfigurationWeight,
)


# Demo-only administrator identifier. It does not represent a real
# authenticated administrator and must not be used as a real user ID.
DEMO_ADMIN_ID = uuid.UUID("00000000-0000-0000-0000-000000000001")

# Default V1 weights, in the order used by the scoring engine.
DEFAULT_WEIGHTS = {
    "budget": Decimal("25.00"),
    "location": Decimal("25.00"),
    "property_type": Decimal("15.00"),
    "surface": Decimal("15.00"),
    "bedrooms": Decimal("10.00"),
    "other_characteristics": Decimal("10.00"),
}

EXPECTED_TOTAL_WEIGHT = Decimal("100.00")


class ScoringConfigurationError(Exception):
    """
    Raised when scoring configuration data is missing or inconsistent.
    """


def validate_configuration(configuration):
    """
    Validate a configuration and return its weights as a dictionary.

    The dictionary uses the exact category names expected by the
    existing scoring engine, for example::

        {
            "budget": Decimal("25.00"),
            "location": Decimal("25.00"),
            ...
        }

    Raises ScoringConfigurationError when a category is missing,
    duplicated or unknown, or when the total weight is not 100.
    """

    weights = list(configuration.weights.all())
    categories = [weight.category for weight in weights]
    expected_categories = list(DEFAULT_WEIGHTS)

    missing = [
        category
        for category in expected_categories
        if category not in categories
    ]
    unknown = sorted(
        {
            category
            for category in categories
            if category not in DEFAULT_WEIGHTS
        }
    )
    duplicates = sorted(
        {
            category
            for category in categories
            if categories.count(category) > 1
        }
    )

    problems = []
    if missing:
        problems.append(
            "missing categories: " + ", ".join(missing)
        )
    if unknown:
        problems.append(
            "unknown categories: " + ", ".join(unknown)
        )
    if duplicates:
        problems.append(
            "duplicated categories: " + ", ".join(duplicates)
        )

    if problems:
        raise ScoringConfigurationError(
            "Scoring configuration v"
            f"{configuration.version} is inconsistent "
            f"({'; '.join(problems)})."
        )

    total_weight = sum(
        (weight.weight for weight in weights),
        Decimal("0.00"),
    )

    if total_weight != EXPECTED_TOTAL_WEIGHT:
        raise ScoringConfigurationError(
            "Scoring configuration v"
            f"{configuration.version} has a total weight of "
            f"{total_weight}, but exactly {EXPECTED_TOTAL_WEIGHT} "
            "is required."
        )

    weights_by_category = {
        weight.category: weight.weight
        for weight in weights
    }

    return {
        category: weights_by_category[category]
        for category in expected_categories
    }


def get_active_configuration():
    """
    Return the single active scoring configuration.

    Raises ScoringConfigurationError when no active configuration
    exists or when the data contains more than one active row.
    """

    try:
        return ScoringConfiguration.objects.get(is_active=True)
    except ScoringConfiguration.DoesNotExist:
        raise ScoringConfigurationError(
            "No active scoring configuration exists. "
            "Run 'python manage.py seed_scoring_configuration' first."
        )
    except ScoringConfiguration.MultipleObjectsReturned:
        raise ScoringConfigurationError(
            "More than one active scoring configuration exists. "
            "The database must contain exactly one active configuration."
        )


def get_active_weights(configuration=None):
    """
    Return the active configuration weights in a format directly
    usable by the existing scoring engine.
    """

    if configuration is None:
        configuration = get_active_configuration()

    return validate_configuration(configuration)


def ensure_default_configuration(admin_id=DEMO_ADMIN_ID):
    """
    Create the default active configuration if it does not exist.

    Returns a tuple (configuration, created).

    Existing data is never overwritten:

    - If a valid active configuration already exists, it is returned
      unchanged.
    - If configurations exist but none is active, an error is raised.
    - If the active configuration is inconsistent, an error is raised.
    """

    try:
        active_configuration = ScoringConfiguration.objects.get(
            is_active=True
        )
    except ScoringConfiguration.DoesNotExist:
        active_configuration = None
    except ScoringConfiguration.MultipleObjectsReturned:
        raise ScoringConfigurationError(
            "More than one active scoring configuration exists. "
            "The database must contain exactly one active configuration."
        )

    if active_configuration is not None:
        validate_configuration(active_configuration)
        return active_configuration, False

    if ScoringConfiguration.objects.exists():
        raise ScoringConfigurationError(
            "Scoring configurations exist but none is active. "
            "Resolve the existing data manually before running the "
            "seed command."
        )

    with transaction.atomic():
        configuration = ScoringConfiguration.objects.create(
            version=1,
            is_active=True,
            created_by_admin_id=admin_id,
        )

        ScoringConfigurationWeight.objects.bulk_create(
            [
                ScoringConfigurationWeight(
                    configuration=configuration,
                    category=category,
                    weight=weight,
                )
                for category, weight in DEFAULT_WEIGHTS.items()
            ]
        )

        # Fail loudly if the data we just created is not usable.
        validate_configuration(configuration)

    return configuration, True
