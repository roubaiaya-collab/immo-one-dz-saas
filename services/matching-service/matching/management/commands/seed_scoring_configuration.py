from uuid import UUID

from django.core.management.base import BaseCommand, CommandError

from matching.services.scoring_configuration_service import (
    DEMO_ADMIN_ID,
    ScoringConfigurationError,
    ensure_default_configuration,
    validate_configuration,
)


class Command(BaseCommand):
    help = (
        "Create the default active scoring configuration with six "
        "categories and weights totalling 100. Safe to run more than once."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--admin-id",
            default=None,
            help=(
                "UUID of the administrator creating the configuration. "
                "Defaults to the demo-only ID "
                f"{DEMO_ADMIN_ID}."
            ),
        )

    def handle(self, *args, **options):
        admin_id = DEMO_ADMIN_ID
        if options["admin_id"]:
            try:
                admin_id = UUID(options["admin_id"])
            except ValueError:
                raise CommandError(
                    "--admin-id must be a valid UUID."
                )

        try:
            configuration, created = ensure_default_configuration(
                admin_id
            )
            weights = validate_configuration(configuration)
        except ScoringConfigurationError as error:
            raise CommandError(str(error)) from error

        if created:
            self.stdout.write(
                self.style.SUCCESS(
                    "Created active scoring configuration "
                    f"v{configuration.version}."
                )
            )
            if admin_id == DEMO_ADMIN_ID:
                self.stdout.write(
                    "Used the demo-only administrator ID "
                    f"{DEMO_ADMIN_ID}. "
                    "It does not represent a real user."
                )
        else:
            self.stdout.write(
                self.style.WARNING(
                    "Active scoring configuration "
                    f"v{configuration.version} already exists; "
                    "nothing was changed."
                )
            )

        self.stdout.write("Weights:")
        for category, weight in weights.items():
            self.stdout.write(f"  {category}: {weight}%")
