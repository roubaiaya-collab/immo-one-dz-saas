"""Publisher for outgoing ``recommendation.created`` events."""

from __future__ import annotations

import json
import logging
import uuid
from datetime import datetime, timezone

import pika

logger = logging.getLogger(__name__)

RECOMMENDATION_CREATED = "recommendation.created"

DEFAULT_EXCHANGE = "immo.events"
DEFAULT_RABBITMQ_URL = "amqp://guest:guest@localhost:5672/%2F"


class EventPublishError(RuntimeError):
    """The event could not be handed to RabbitMQ."""


def utc_now():
    return datetime.now(timezone.utc)


def isoformat_utc(value):
    return value.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def build_recommendation_created_event(
    recommendation,
    *,
    event_id=None,
    occurred_at=None,
):
    """Build the outgoing event. Identifiers and metadata only."""

    occurred_at = occurred_at or utc_now()

    return {
        "event_id": str(event_id or uuid.uuid4()),
        "event_type": RECOMMENDATION_CREATED,
        "agency_id": str(recommendation.agency_id),
        "recommendation_id": str(recommendation.id),
        "client_id": str(recommendation.client_id),
        "property_id": str(recommendation.property_id),
        "occurred_at": isoformat_utc(occurred_at),
    }


class BaseRecommendationPublisher:
    """Interface used by the event processor (and by tests)."""

    def publish_recommendation_created(self, recommendation):
        raise NotImplementedError


class RabbitMQRecommendationPublisher(BaseRecommendationPublisher):
    """Publish persistent messages to the topic exchange.

    A connection is opened per publish. This mirrors the existing Properties
    service publisher, keeps the long-running consumer independent, and makes
    failures explicit so the processor can roll back and retry the event.
    """

    def __init__(
        self,
        rabbitmq_url=DEFAULT_RABBITMQ_URL,
        *,
        exchange=DEFAULT_EXCHANGE,
        routing_key=RECOMMENDATION_CREATED,
        socket_timeout=3.0,
        connection_factory=None,
    ):
        self.rabbitmq_url = rabbitmq_url
        self.exchange = exchange
        self.routing_key = routing_key
        self.socket_timeout = socket_timeout
        self._connection_factory = (
            connection_factory or pika.BlockingConnection
        )

    def _parameters(self):
        parameters = pika.URLParameters(self.rabbitmq_url)
        parameters.socket_timeout = self.socket_timeout
        parameters.blocked_connection_timeout = self.socket_timeout
        parameters.connection_attempts = 1
        return parameters

    def publish_recommendation_created(self, recommendation):
        event = build_recommendation_created_event(recommendation)
        body = json.dumps(
            event,
            separators=(",", ":"),
        ).encode("utf-8")

        connection = None
        try:
            connection = self._connection_factory(self._parameters())
            channel = connection.channel()
            channel.exchange_declare(
                exchange=self.exchange,
                exchange_type="topic",
                durable=True,
            )
            channel.confirm_delivery()
            channel.basic_publish(
                exchange=self.exchange,
                routing_key=self.routing_key,
                body=body,
                properties=pika.BasicProperties(
                    content_type="application/json",
                    content_encoding="utf-8",
                    delivery_mode=2,
                    message_id=event["event_id"],
                    type=event["event_type"],
                ),
                mandatory=False,
            )
        except (pika.exceptions.AMQPError, OSError) as error:
            logger.exception(
                "Unable to publish %s for recommendation %s",
                RECOMMENDATION_CREATED,
                getattr(recommendation, "id", None),
            )
            raise EventPublishError(
                "Unable to publish the recommendation event."
            ) from error
        finally:
            if connection is not None:
                try:
                    connection.close()
                except Exception:  # noqa: BLE001 - close must be best effort
                    logger.warning(
                        "Failed to close the RabbitMQ publisher connection",
                        exc_info=True,
                    )

        return event


__all__ = [
    "BaseRecommendationPublisher",
    "DEFAULT_EXCHANGE",
    "DEFAULT_RABBITMQ_URL",
    "EventPublishError",
    "RECOMMENDATION_CREATED",
    "RabbitMQRecommendationPublisher",
    "build_recommendation_created_event",
    "isoformat_utc",
    "utc_now",
]
