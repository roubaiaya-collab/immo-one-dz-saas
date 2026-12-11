import json
import logging
import uuid
from datetime import datetime, timezone

import pika
from django.conf import settings

logger = logging.getLogger(__name__)


def publish_event(routing_key, prop):
    """Envoie un message à RabbitMQ. Ne fait JAMAIS échouer l'appelant."""
    message = {
        "event_id": str(uuid.uuid4()),
        "event": routing_key,
        "occurred_at": datetime.now(timezone.utc).isoformat(),
        "agency_id": str(prop.agency_id),
        "property_id": str(prop.id),
    }

    if not settings.RABBITMQ_ENABLED:
        logger.info("RabbitMQ désactivé, message non envoyé : %s", message)
        return False

    try:
        params = pika.URLParameters(settings.RABBITMQ_URL)
        params.socket_timeout = 3
        params.connection_attempts = 1
        connection = pika.BlockingConnection(params)
        try:
            channel = connection.channel()
            channel.exchange_declare(
                exchange=settings.RABBITMQ_EXCHANGE,
                exchange_type="topic",
                durable=True,
            )
            channel.basic_publish(
                exchange=settings.RABBITMQ_EXCHANGE,
                routing_key=routing_key,
                body=json.dumps(message),
                properties=pika.BasicProperties(
                    content_type="application/json",
                    delivery_mode=2,  # le message survit à un redémarrage de RabbitMQ
                    message_id=message["event_id"],
                ),
            )
        finally:
            connection.close()
        return True
    except Exception:
        # Si RabbitMQ est injoignable, le bien est quand même créé.
        logger.exception("Envoi RabbitMQ impossible : %s", routing_key)
        return False

