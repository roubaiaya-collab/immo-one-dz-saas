import json
import uuid
from datetime import datetime, timezone
from types import SimpleNamespace

import pika
from django.test import SimpleTestCase

from matching.integration.publisher import (
    EventPublishError,
    RabbitMQRecommendationPublisher,
    build_recommendation_created_event,
)
from matching.tests_integration_support import (
    AGENCY_ID,
    CLIENT_ID,
    PROPERTY_ID,
)


def recommendation():
    return SimpleNamespace(
        id=uuid.uuid4(),
        agency_id=AGENCY_ID,
        client_id=CLIENT_ID,
        property_id=PROPERTY_ID,
    )


class PublisherChannel:
    def __init__(self):
        self.exchange_declares = []
        self.confirms = 0
        self.published = []

    def exchange_declare(self, **kwargs):
        self.exchange_declares.append(kwargs)

    def confirm_delivery(self):
        self.confirms += 1

    def basic_publish(self, **kwargs):
        self.published.append(kwargs)


class PublisherConnection:
    def __init__(self, channel=None):
        self._channel = channel or PublisherChannel()
        self.closed = False

    def channel(self):
        return self._channel

    def close(self):
        self.closed = True


class RecommendationEventPayloadTests(SimpleTestCase):

    def test_event_contains_identifiers_and_metadata_only(self):
        rec = recommendation()
        event_id = uuid.uuid4()
        occurred_at = datetime(
            2026,
            12,
            12,
            15,
            0,
            tzinfo=timezone.utc,
        )

        event = build_recommendation_created_event(
            rec,
            event_id=event_id,
            occurred_at=occurred_at,
        )

        self.assertEqual(
            set(event),
            {
                "event_id",
                "event_type",
                "agency_id",
                "recommendation_id",
                "client_id",
                "property_id",
                "occurred_at",
            },
        )
        self.assertEqual(event["event_id"], str(event_id))
        self.assertEqual(
            event["event_type"],
            "recommendation.created",
        )
        self.assertEqual(event["agency_id"], str(AGENCY_ID))
        self.assertEqual(event["recommendation_id"], str(rec.id))
        self.assertEqual(event["client_id"], str(CLIENT_ID))
        self.assertEqual(event["property_id"], str(PROPERTY_ID))
        self.assertEqual(
            event["occurred_at"],
            "2026-12-12T15:00:00Z",
        )

    def test_event_id_defaults_to_a_uuid(self):
        event = build_recommendation_created_event(
            recommendation()
        )

        uuid.UUID(event["event_id"])


class RabbitMQPublisherTests(SimpleTestCase):

    def build(self, connection):
        connections = []

        def factory(parameters):
            connections.append(parameters)
            return connection

        publisher = RabbitMQRecommendationPublisher(
            "amqp://guest:guest@rabbit:5672/%2F",
            exchange="immo.events",
            routing_key="recommendation.created",
            connection_factory=factory,
        )
        return publisher, connections

    def test_publish_declares_exchange_and_sends_persistent_message(self):
        connection = PublisherConnection()
        publisher, _ = self.build(connection)

        event = publisher.publish_recommendation_created(
            recommendation()
        )

        channel = connection.channel()
        self.assertEqual(
            channel.exchange_declares,
            [
                {
                    "exchange": "immo.events",
                    "exchange_type": "topic",
                    "durable": True,
                }
            ],
        )
        self.assertEqual(channel.confirms, 1)
        self.assertTrue(connection.closed)

        published = channel.published[0]
        self.assertEqual(published["exchange"], "immo.events")
        self.assertEqual(
            published["routing_key"],
            "recommendation.created",
        )
        self.assertEqual(
            json.loads(published["body"]),
            event,
        )
        self.assertEqual(
            published["properties"].delivery_mode,
            2,
        )
        self.assertEqual(
            published["properties"].message_id,
            event["event_id"],
        )
        self.assertEqual(
            published["properties"].content_type,
            "application/json",
        )

    def test_connection_error_becomes_publish_error(self):
        def factory(parameters):
            raise pika.exceptions.AMQPConnectionError("unreachable")

        publisher = RabbitMQRecommendationPublisher(
            "amqp://rabbit/",
            connection_factory=factory,
        )

        with self.assertRaises(EventPublishError):
            publisher.publish_recommendation_created(
                recommendation()
            )

    def test_connection_is_closed_when_publishing_fails(self):
        class FailingChannel(PublisherChannel):
            def basic_publish(self, **kwargs):
                raise pika.exceptions.ChannelClosedByBroker(
                    406,
                    "PRECONDITION_FAILED",
                )

        connection = PublisherConnection(FailingChannel())
        publisher, _ = self.build(connection)

        with self.assertRaises(EventPublishError):
            publisher.publish_recommendation_created(
                recommendation()
            )

        self.assertTrue(connection.closed)

    def test_parameters_use_configured_timeout(self):
        connection = PublisherConnection()
        publisher, parameters = self.build(connection)
        publisher.socket_timeout = 2.5

        publisher.publish_recommendation_created(
            recommendation()
        )

        self.assertEqual(parameters[0].socket_timeout, 2.5)
