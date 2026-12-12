"""Run the Insights RabbitMQ consumer.

The consumer is a standalone process; it does not start the HTTP server.

Example:
    python manage.py consume_property_events
"""

from django.core.management.base import BaseCommand, CommandError

from matching.integration.factory import (
    build_auth,
    build_consumer,
    build_processor,
)


class Command(BaseCommand):
    help = (
        "Consume property.created / property.updated events and run the "
        "matching engine."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--max-messages",
            type=int,
            default=None,
            help=(
                "Stop after handling this many messages (useful for "
                "smoke tests). The default is to run until interrupted."
            ),
        )

    def handle(self, *args, **options):
        auth = build_auth()

        if not getattr(auth, "is_configured", False):
            raise CommandError(
                "INSIGHTS_SERVICE_AUTH_TOKEN is not configured. The "
                "consumer refuses to call the Properties and Clients "
                "APIs without a service credential."
            )

        processor = build_processor(auth_provider=auth)
        consumer = build_consumer(processor=processor)

        self.stdout.write(
            "Starting Insights property-event consumer..."
        )

        consumer.run(max_messages=options["max_messages"])
