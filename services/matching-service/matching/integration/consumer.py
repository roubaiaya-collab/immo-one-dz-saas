"""RabbitMQ consumer for property.created / property.updated events."""

from __future__ import annotations

import json
import logging
import time

import pika

from matching.integration.publisher import (
    DEFAULT_EXCHANGE,
    DEFAULT_RABBITMQ_URL,
)
from matching.integration.processor import EventProcessingError

logger = logging.getLogger(__name__)

DEFAULT_QUEUE = "insights.property-events"
DEFAULT_ROUTING_KEYS = ("property.created", "property.updated")
RETRY_HEADER = "x-insights-retry-count"


class PropertyEventConsumer:
    """Durable topic consumer with acknowledgements and bounded retries."""

    def __init__(
        self,
        processor,
        *,
        rabbitmq_url=DEFAULT_RABBITMQ_URL,
        exchange=DEFAULT_EXCHANGE,
        queue=DEFAULT_QUEUE,
        routing_keys=DEFAULT_ROUTING_KEYS,
        max_retries=3,
        prefetch_count=1,
        reconnect_delay=5.0,
        socket_timeout=10.0,
        connection_factory=None,
        sleeper=time.sleep,
    ):
        self.processor = processor
        self.rabbitmq_url = rabbitmq_url
        self.exchange = exchange
        self.queue = queue
        self.routing_keys = tuple(routing_keys)
        self.max_retries = max_retries
        self.prefetch_count = prefetch_count
        self.reconnect_delay = reconnect_delay
        self.socket_timeout = socket_timeout
        self._connection_factory = (
            connection_factory or pika.BlockingConnection
        )
        self._sleep = sleeper
        self._max_messages = None
        self._handled_messages = 0
        self._stopping = False

    # ------------------------------------------------------------------
    # Connection lifecycle
    # ------------------------------------------------------------------
    def _parameters(self):
        parameters = pika.URLParameters(self.rabbitmq_url)
        parameters.socket_timeout = self.socket_timeout
        parameters.blocked_connection_timeout = self.socket_timeout
        parameters.connection_attempts = 1
        parameters.heartbeat = 60
        return parameters

    def declare_topology(self, channel):
        channel.exchange_declare(
            exchange=self.exchange,
            exchange_type="topic",
            durable=True,
        )
        channel.queue_declare(
            queue=self.queue,
            durable=True,
        )
        for routing_key in self.routing_keys:
            channel.queue_bind(
                queue=self.queue,
                exchange=self.exchange,
                routing_key=routing_key,
            )

    def run(self, max_messages=None):
        """Start consuming until interrupted or ``max_messages`` is reached."""

        self._max_messages = max_messages
        self._handled_messages = 0

        while not self._stopping:
            connection = None
            try:
                connection = self._connection_factory(
                    self._parameters()
                )
                channel = connection.channel()
                self.declare_topology(channel)
                channel.basic_qos(
                    prefetch_count=self.prefetch_count
                )
                channel.basic_consume(
                    queue=self.queue,
                    on_message_callback=self._on_message,
                )

                logger.info(
                    "Insights consumer listening on queue '%s' "
                    "(exchange '%s', keys=%s)",
                    self.queue,
                    self.exchange,
                    ", ".join(self.routing_keys),
                )
                channel.start_consuming()
            except KeyboardInterrupt:
                logger.info("Insights consumer interrupted.")
                self._stopping = True
            except (pika.exceptions.AMQPError, OSError):
                logger.exception(
                    "RabbitMQ connection failed; reconnecting in %.1fs",
                    self.reconnect_delay,
                )
                if self._max_messages is not None:
                    break
                self._sleep(self.reconnect_delay)
            finally:
                if connection is not None:
                    try:
                        connection.close()
                    except Exception:  # noqa: BLE001 - best effort
                        logger.warning(
                            "Failed to close the consumer connection",
                            exc_info=True,
                        )

            if (
                self._max_messages is not None
                and self._handled_messages >= self._max_messages
            ):
                break

    def stop(self):
        self._stopping = True

    # ------------------------------------------------------------------
    # Message handling
    # ------------------------------------------------------------------
    def _on_message(self, channel, method, properties, body):
        self.handle_message(
            channel,
            method,
            getattr(properties, "headers", None),
            body,
            properties=properties,
        )

        self._handled_messages += 1
        if (
            self._max_messages is not None
            and self._handled_messages >= self._max_messages
        ):
            channel.stop_consuming()

    @staticmethod
    def _retry_count(headers):
        if not isinstance(headers, dict):
            return 0

        value = headers.get(RETRY_HEADER, 0)
        try:
            return max(int(value), 0)
        except (TypeError, ValueError):
            return 0

    def handle_message(
        self,
        channel,
        method,
        headers,
        body,
        *,
        properties=None,
    ):
        """Handle one raw message. Safe to call from tests."""

        try:
            payload = json.loads(body.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            logger.warning(
                "Rejecting a malformed JSON event on queue '%s'",
                self.queue,
            )
            channel.basic_nack(
                delivery_tag=method.delivery_tag,
                requeue=False,
            )
            return

        try:
            outcome = self.processor.process(payload)
        except EventProcessingError as error:
            self._handle_processing_error(
                channel,
                method,
                properties,
                headers,
                body,
                error,
            )
            return
        except Exception:  # noqa: BLE001 - never crash the consumer loop
            logger.exception(
                "Unexpected error while processing an event"
            )
            self._handle_processing_error(
                channel,
                method,
                properties,
                headers,
                body,
                EventProcessingError(
                    "Unexpected processing failure.",
                    retryable=True,
                ),
            )
            return

        logger.info("Event acknowledged (%s)", outcome.value)
        channel.basic_ack(delivery_tag=method.delivery_tag)

    def _handle_processing_error(
        self,
        channel,
        method,
        properties,
        headers,
        body,
        error,
    ):
        if not error.retryable:
            logger.error("Event rejected permanently: %s", error)
            channel.basic_ack(delivery_tag=method.delivery_tag)
            return

        retry_count = self._retry_count(headers)

        if retry_count >= self.max_retries:
            logger.error(
                "Event retry limit (%s) reached: %s",
                self.max_retries,
                error,
            )
            if error.event is not None:
                self.processor.record_failure(
                    error.event,
                    f"Retry limit reached: {error}",
                )
            channel.basic_ack(delivery_tag=method.delivery_tag)
            return

        try:
            self._republish_retry(
                channel,
                method,
                properties,
                headers,
                body,
                retry_count + 1,
            )
        except Exception:  # noqa: BLE001 - keep the message on the broker
            logger.exception(
                "Unable to schedule a retry; requeueing the message"
            )
            channel.basic_nack(
                delivery_tag=method.delivery_tag,
                requeue=True,
            )
            return

        logger.warning(
            "Scheduled retry %s/%s for a %s event",
            retry_count + 1,
            self.max_retries,
            "property",
        )
        channel.basic_ack(delivery_tag=method.delivery_tag)

    def _republish_retry(
        self,
        channel,
        method,
        properties,
        headers,
        body,
        retry_count,
    ):
        retry_headers = dict(headers or {})
        retry_headers[RETRY_HEADER] = retry_count

        channel.basic_publish(
            exchange=self.exchange,
            routing_key=method.routing_key,
            body=body,
            properties=pika.BasicProperties(
                content_type=getattr(
                    properties,
                    "content_type",
                    "application/json",
                ),
                content_encoding=getattr(
                    properties,
                    "content_encoding",
                    "utf-8",
                ),
                delivery_mode=2,
                message_id=getattr(properties, "message_id", None),
                type=getattr(properties, "type", None),
                headers=retry_headers,
            ),
            mandatory=False,
        )


__all__ = [
    "DEFAULT_QUEUE",
    "DEFAULT_ROUTING_KEYS",
    "PropertyEventConsumer",
    "RETRY_HEADER",
]
