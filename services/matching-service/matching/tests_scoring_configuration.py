import uuid
from decimal import Decimal
from io import StringIO

from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase

from matching.models import (
    ScoringConfiguration,
    ScoringConfigurationWeight,
)
from matching.services.scoring_configuration_service import (
    DEFAULT_WEIGHTS,
    DEMO_ADMIN_ID,
    ScoringConfigurationError,
    ensure_default_configuration,
    get_active_configuration,
    get_active_weights,
)


def create_configuration(
    weights,
    version=1,
    is_active=True,
    admin_id=DEMO_ADMIN_ID,
):
    configuration = ScoringConfiguration.objects.create(
        version=version,
        is_active=is_active,
        created_by_admin_id=admin_id,
    )

    for category, weight in weights.items():
        ScoringConfigurationWeight.objects.create(
            configuration=configuration,
            category=category,
            weight=Decimal(str(weight)),
        )

    return configuration


class ScoringConfigurationServiceTests(TestCase):

    def test_creates_default_active_configuration(self):
        configuration, created = ensure_default_configuration()

        self.assertTrue(created)
        self.assertEqual(configuration.version, 1)
        self.assertTrue(configuration.is_active)
        self.assertEqual(
            configuration.created_by_admin_id,
            DEMO_ADMIN_ID,
        )
        self.assertEqual(configuration.weights.count(), 6)
        self.assertEqual(
            get_active_weights(),
            DEFAULT_WEIGHTS,
        )

    def test_get_active_configuration_returns_active_row(self):
        configuration, _ = ensure_default_configuration()

        self.assertEqual(
            get_active_configuration().id,
            configuration.id,
        )

    def test_get_active_weights_returns_engine_format(self):
        ensure_default_configuration()

        weights = get_active_weights()

        self.assertEqual(
            list(weights),
            list(DEFAULT_WEIGHTS),
        )
        self.assertEqual(weights["budget"], Decimal("25.00"))
        self.assertEqual(
            weights["other_characteristics"],
            Decimal("10.00"),
        )

    def test_get_active_configuration_fails_without_active_row(self):
        with self.assertRaises(ScoringConfigurationError) as context:
            get_active_configuration()

        self.assertIn(
            "No active scoring configuration",
            str(context.exception),
        )

    def test_missing_category_is_rejected(self):
        weights = dict(DEFAULT_WEIGHTS)
        del weights["bedrooms"]
        create_configuration(weights)

        with self.assertRaises(ScoringConfigurationError) as context:
            get_active_weights()

        message = str(context.exception)
        self.assertIn("missing categories", message)
        self.assertIn("bedrooms", message)

    def test_incorrect_total_weight_is_rejected(self):
        weights = dict(DEFAULT_WEIGHTS)
        weights["other_characteristics"] = Decimal("9.00")
        create_configuration(weights)

        with self.assertRaises(ScoringConfigurationError) as context:
            get_active_weights()

        self.assertIn("total weight", str(context.exception))
        self.assertIn("99.00", str(context.exception))

    def test_unknown_category_is_rejected(self):
        weights = dict(DEFAULT_WEIGHTS)
        weights["unexpected_category"] = Decimal("0.00")
        create_configuration(weights)

        with self.assertRaises(ScoringConfigurationError) as context:
            get_active_weights()

        self.assertIn(
            "unknown categories",
            str(context.exception),
        )
        self.assertIn(
            "unexpected_category",
            str(context.exception),
        )

    def test_existing_conflicting_configuration_is_not_overwritten(self):
        custom_weights = {
            "budget": "20",
            "location": "20",
            "property_type": "20",
            "surface": "15",
            "bedrooms": "15",
            "other_characteristics": "10",
        }
        configuration = create_configuration(custom_weights)

        returned_configuration, created = (
            ensure_default_configuration()
        )

        self.assertFalse(created)
        self.assertEqual(
            returned_configuration.id,
            configuration.id,
        )
        self.assertEqual(
            ScoringConfiguration.objects.count(),
            1,
        )
        self.assertEqual(
            get_active_weights()["budget"],
            Decimal("20.00"),
        )

        output = StringIO()
        call_command(
            "seed_scoring_configuration",
            stdout=output,
        )
        self.assertIn(
            "already exists",
            output.getvalue(),
        )

    def test_inconsistent_existing_configuration_is_rejected(self):
        weights = dict(DEFAULT_WEIGHTS)
        weights["budget"] = Decimal("20.00")
        create_configuration(weights)

        with self.assertRaises(ScoringConfigurationError):
            ensure_default_configuration()

        self.assertEqual(
            ScoringConfiguration.objects.count(),
            1,
        )

    def test_configurations_exist_but_none_is_active(self):
        create_configuration(
            DEFAULT_WEIGHTS,
            is_active=False,
        )

        with self.assertRaises(ScoringConfigurationError) as context:
            ensure_default_configuration()

        self.assertIn(
            "none is active",
            str(context.exception),
        )
        self.assertEqual(
            ScoringConfiguration.objects.count(),
            1,
        )


class SeedScoringConfigurationCommandTests(TestCase):

    def test_command_creates_configuration(self):
        output = StringIO()

        call_command(
            "seed_scoring_configuration",
            stdout=output,
        )

        self.assertIn(
            "Created active scoring configuration",
            output.getvalue(),
        )
        self.assertEqual(
            ScoringConfiguration.objects.count(),
            1,
        )
        self.assertEqual(
            ScoringConfigurationWeight.objects.count(),
            6,
        )

    def test_command_is_idempotent(self):
        first_output = StringIO()
        second_output = StringIO()

        call_command(
            "seed_scoring_configuration",
            stdout=first_output,
        )
        call_command(
            "seed_scoring_configuration",
            stdout=second_output,
        )

        self.assertIn(
            "Created active scoring configuration",
            first_output.getvalue(),
        )
        self.assertIn(
            "already exists",
            second_output.getvalue(),
        )
        self.assertEqual(
            ScoringConfiguration.objects.count(),
            1,
        )
        self.assertEqual(
            ScoringConfigurationWeight.objects.count(),
            6,
        )

    def test_command_accepts_custom_admin_id(self):
        admin_id = uuid.uuid4()
        output = StringIO()

        call_command(
            "seed_scoring_configuration",
            f"--admin-id={admin_id}",
            stdout=output,
        )

        configuration = get_active_configuration()
        self.assertEqual(
            configuration.created_by_admin_id,
            admin_id,
        )
        self.assertNotIn(
            "demo-only",
            output.getvalue(),
        )

    def test_command_rejects_invalid_admin_id(self):
        with self.assertRaises(CommandError):
            call_command(
                "seed_scoring_configuration",
                "--admin-id=not-a-uuid",
                stdout=StringIO(),
            )

        self.assertFalse(
            ScoringConfiguration.objects.exists()
        )

    def test_command_reports_inconsistent_configuration(self):
        weights = dict(DEFAULT_WEIGHTS)
        del weights["location"]
        create_configuration(weights)

        with self.assertRaises(CommandError) as context:
            call_command(
                "seed_scoring_configuration",
                stdout=StringIO(),
            )

        self.assertIn(
            "missing categories",
            str(context.exception),
        )
