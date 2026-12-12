import json

import pika
from django.test import SimpleTestCase

from matching.integration.consumer import (
    RETRY_HEADER,
    PropertyEventConsumer,
)
from matching.integration.contracts import parse_property_event
from matching.integration.processor import (
    EventProcessingError,
    ProcessingOutcome,
)
from matching.tests_integration_support import (
    FakeChannel,
    fake_method,
    fake_properties,
    property_event,
)


class StubProcessor:
    def __init__(self, outcome=ProcessingOutcome.PROCESSED, error=None):
        self.outcome = outcome
        self.error = error
        self.calls = []
        self.failures = []

    def process(self, payload):
        self.calls.append(payload)
        if self.error is not None:
            raise self.error
        return self.outcome

    def record_failure(self, event, message):
        self.failures.append((event, message))


class FailingPublishChannel(FakeChannel):
    def basic_publish(self, **kwargs):
        raise pika.exceptions.AMQPConnectionError("publish failed")


def build_consumer(processor, **kwargs):
    return PropertyEventConsumer(
        processor,
        rabbitmq_url="amqp://rabbit/",
        exchange="immo.events",
        queue="insights.property-events",
        routing_keys=("property.created", "property.updated"),
        max_retries=2,
        sleeper=lambda seconds: None,
        **kwargs,
    )


class ConsumerTopologyTests(SimpleTestCase):

    def test_durable_exchange_queue_and_bindings_are_declared(self):
        consumer = build_consumer(StubProcessor())
        channel = FakeChannel()

        consumer.declare_topology(channel)

        self.assertEqual(
            channel.declared_exchange,
            [
                {
                    "exchange": "immo.events",
                    "exchange_type": "topic",
                    "durable": True,
                }
            ],
        )
        self.assertEqual(
            channel.declared_queue,
            [
                {
                    "queue": "insights.property-events",
                    "durable": True,
                }
            ],
        )
        self.assertEqual(
            {
                binding["routing_key"]
                for binding in channel.bindings
            },
            {"property.created", "property.updated"},
        )
        for binding in channel.bindings:
            self.assertEqual(binding["queue"], "insights.property-events")
            self.assertEqual(binding["exchange"], "immo.events")


class ConsumerMessageHandlingTests(SimpleTestCase):

    def test_valid_message_is_acknowledged_after_processing(self):
        processor = StubProcessor()
        consumer = build_consumer(processor)
        channel = FakeChannel()
        method = fake_method()
        payload = property_event()
        body = json.dumps(payload).encode()

        consumer.handle_message(
            channel,
            method,
            {},
            body,
            properties=fake_properties(),
        )

        self.assertEqual(processor.calls, [payload])
        self.assertEqual(channel.acks, [method.delivery_tag])
        self.assertEqual(channel.nacks, [])

    def test_malformed_json_is_rejected_without_processing(self):
        processor = StubProcessor()
        consumer = build_consumer(processor)
        channel = FakeChannel()
        method = fake_method()

        consumer.handle_message(
            channel,
            method,
            {},
            b"{not-json",
            properties=fake_properties(),
        )

        self.assertEqual(processor.calls, [])
        self.assertEqual(channel.acks, [])
        self.assertEqual(
            channel.nacks,
            [(method.delivery_tag, False)],
        )

    def test_invalid_event_payload_is_acknowledged(self):
        processor = StubProcessor(
            error=EventProcessingError(
                "invalid",
                retryable=False,
            )
        )
        consumer = build_consumer(processor)
        channel = FakeChannel()
        method = fake_method()

        consumer.handle_message(
            channel,
            method,
            {},
            json.dumps({"event_type": "property.created"}).encode(),
            properties=fake_properties(),
        )

        self.assertEqual(channel.acks, [method.delivery_tag])
        self.assertEqual(channel.nacks, [])

    def test_unknown_event_type_is_acknowledged(self):
        processor = StubProcessor(
            error=EventProcessingError(
                "unknown",
                retryable=False,
            )
        )
        consumer = build_consumer(processor)
        channel = FakeChannel()
        method = fake_method()

        consumer.handle_message(
            channel,
            method,
            {},
            json.dumps(
                property_event("property.deleted")
            ).encode(),
            properties=fake_properties(),
        )

        self.assertEqual(channel.acks, [method.delivery_tag])

    def test_duplicate_event_is_acknowledged(self):
        processor = StubProcessor(
            outcome=ProcessingOutcome.DUPLICATE
        )
        consumer = build_consumer(processor)
        channel = FakeChannel()
        method = fake_method()

        consumer.handle_message(
            channel,
            method,
            {},
            json.dumps(property_event()).encode(),
            properties=fake_properties(),
        )

        self.assertEqual(channel.acks, [method.delivery_tag])

    def test_retryable_failure_is_republished_with_retry_header(self):
        event = parse_property_event(property_event())
        processor = StubProcessor(
            error=EventProcessingError(
                "temporary",
                retryable=True,
                event=event,
            )
        )
        consumer = build_consumer(processor)
        channel = FakeChannel()
        method = fake_method(routing_key="property.updated")
        body = json.dumps(property_event()).encode()

        consumer.handle_message(
            channel,
            method,
            {},
            body,
            properties=fake_properties(
                message_id="message-1",
                event_type="property.updated",
            ),
        )

        self.assertEqual(channel.acks, [method.delivery_tag])
        self.assertEqual(channel.nacks, [])
        self.assertEqual(len(channel.published), 1)
        published = channel.published[0]
        self.assertEqual(published["exchange"], "immo.events")
        self.assertEqual(published["routing_key"], "property.updated")
        self.assertEqual(published["body"], body)
        self.assertEqual(
            published["properties"].headers[RETRY_HEADER],
            1,
        )
        self.assertEqual(
            published["properties"].message_id,
            "message-1",
        )

    def test_retry_count_is_incremented(self):
        event = parse_property_event(property_event())
        processor = StubProcessor(
            error=EventProcessingError(
                "temporary",
                retryable=True,
                event=event,
            )
        )
        consumer = build_consumer(processor)
        channel = FakeChannel()
        method = fake_method()

        consumer.handle_message(
            channel,
            method,
            {RETRY_HEADER: 1},
            json.dumps(property_event()).encode(),
            properties=fake_properties(
                headers={RETRY_HEADER: 1}
            ),
        )

        self.assertEqual(
            channel.published[0]["properties"].headers[RETRY_HEADER],
            2,
        )

    def test_retry_limit_records_failure_and_acknowledges(self):
        event = parse_property_event(property_event())
        processor = StubProcessor(
            error=EventProcessingError(
                "temporary",
                retryable=True,
                event=event,
            )
        )
        consumer = build_consumer(processor)
        channel = FakeChannel()
        method = fake_method()

        consumer.handle_message(
            channel,
            method,
            {RETRY_HEADER: 2},
            json.dumps(property_event()).encode(),
            properties=fake_properties(
                headers={RETRY_HEADER: 2}
            ),
        )

        self.assertEqual(channel.published, [])
        self.assertEqual(channel.acks, [method.delivery_tag])
        self.assertEqual(len(processor.failures), 1)
        self.assertIn("Retry limit", processor.failures[0][1])

    def test_retry_limit_without_event_does_not_record_failure(self):
        processor = StubProcessor(
            error=EventProcessingError(
                "temporary",
                retryable=True,
            )
        )
        consumer = build_consumer(processor)
        channel = FakeChannel()
        method = fake_method()

        consumer.handle_message(
            channel,
            method,
            {RETRY_HEADER: 5},
            b"{}",
            properties=fake_properties(
                headers={RETRY_HEADER: 5}
            ),
        )

        self.assertEqual(processor.failures, [])
        self.assertEqual(channel.acks, [method.delivery_tag])

    def test_republish_failure_requeues_the_original_message(self):
        event = parse_property_event(property_event())
        processor = StubProcessor(
            error=EventProcessingError(
                "temporary",
                retryable=True,
                event=event,
            )
        )
        consumer = build_consumer(processor)
        channel = FailingPublishChannel()
        method = fake_method()

        consumer.handle_message(
            channel,
            method,
            {},
            json.dumps(property_event()).encode(),
            properties=fake_properties(),
        )

        self.assertEqual(channel.acks, [])
        self.assertEqual(
            channel.nacks,
            [(method.delivery_tag, True)],
        )

    def test_unexpected_processor_exception_is_retried(self):
        processor = StubProcessor(error=RuntimeError("boom"))
        consumer = build_consumer(processor)
        channel = FakeChannel()
        method = fake_method()

        consumer.handle_message(
            channel,
            method,
            {},
            json.dumps(property_event()).encode(),
            properties=fake_properties(),
        )

        self.assertEqual(len(channel.published), 1)
        self.assertEqual(channel.acks, [method.delivery_tag])

    def test_invalid_retry_header_is_treated_as_zero(self):
        consumer = build_consumer(StubProcessor())

        self.assertEqual(
            consumer._retry_count({RETRY_HEADER: "bad"}),
            0,
        )
        self.assertEqual(
            consumer._retry_count({RETRY_HEADER: -5}),
            0,
        )
        self.assertEqual(consumer._retry_count(None), 0)
        self.assertEqual(
            consumer._retry_count({RETRY_HEADER: "2"}),
            2,
        )

    def test_on_message_stops_after_max_messages(self):
        processor = StubProcessor()
        consumer = build_consumer(processor)
        consumer._max_messages = 1
        channel = FakeChannel()
        method = fake_method()

        consumer._on_message(
            channel,
            method,
            fake_properties(),
            json.dumps(property_event()).encode(),
        )

        self.assertTrue(channel.stopped)
        self.assertEqual(channel.acks, [method.delivery_tag])


class ConsumerRunTests(SimpleTestCase):

    def test_connection_failure_is_retried_until_max_messages(self):
        class FailingConnectionFactory:
            def __init__(self):
                self.calls = 0

            def __call__(self, parameters):
                self.calls += 1
                raise pika.exceptions.AMQPConnectionError("down")

        factory = FailingConnectionFactory()
        consumer = build_consumer(
            StubProcessor(),
            connection_factory=factory,
        )

        consumer.run(max_messages=1)

        self.assertEqual(factory.calls, 1)

    def test_consumer_can_be_stopped(self):
        consumer = build_consumer(StubProcessor())

        consumer.stop()

        self.assertTrue(consumer._stopping)
