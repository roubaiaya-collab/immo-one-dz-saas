from unittest import mock

from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import SimpleTestCase, override_settings


class ConsumePropertyEventsCommandTests(SimpleTestCase):

    @override_settings(INSIGHTS_SERVICE_AUTH_TOKEN="")
    def test_command_refuses_without_a_service_token(self):
        with self.assertRaises(CommandError) as context:
            call_command("consume_property_events")

        self.assertIn(
            "INSIGHTS_SERVICE_AUTH_TOKEN",
            str(context.exception),
        )

    @override_settings(
        INSIGHTS_SERVICE_AUTH_TOKEN="configured-token",
        PROPERTIES_SERVICE_URL="http://properties.test",
        CLIENTS_SERVICE_URL="http://clients.test",
    )
    @mock.patch(
        "matching.management.commands.consume_property_events."
        "build_consumer"
    )
    def test_command_starts_the_consumer(self, build_consumer):
        consumer = mock.Mock()
        build_consumer.return_value = consumer

        call_command(
            "consume_property_events",
            max_messages=0,
        )

        consumer.run.assert_called_once_with(max_messages=0)
        self.assertEqual(build_consumer.call_count, 1)
