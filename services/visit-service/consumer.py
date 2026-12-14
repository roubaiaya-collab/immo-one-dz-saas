import json
import os
import sys
from pathlib import Path

import django
import pika

# Allow running from any directory and load Django settings
SERVICE_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SERVICE_DIR))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "settings")
django.setup()

from activities_app.models import Notification


def callback(ch, method, properties, body):
    """Receives recommendation.created events and creates an in-app Notification."""
    try:
        data = json.loads(body)
        agency_id = data["agency_id"]
        agent_id = data["agent_id"]
        property_id = data["property_id"]
        score = data.get("score", 0)
    except (ValueError, KeyError) as exc:
        print(f"[!] Invalid message skipped: {exc}")
        ch.basic_nack(delivery_tag=method.delivery_tag, requeue=False)
        return

    message = f"Un bien ({property_id}) correspond à votre client avec un score de {score}%."

    # Idempotency check: avoid creating duplicate alerts if the same message arrives twice
    already_exists = Notification.objects.filter(
        agency_id=agency_id,
        user_id=agent_id,
        message=message,
    ).exists()

    if not already_exists:
        Notification.objects.create(
            agency_id=agency_id,
            user_id=agent_id,
            title="Nouvelle recommandation de bien",
            message=message,
        )
        print(f"[x] Notification created for agent {agent_id}")

    ch.basic_ack(delivery_tag=method.delivery_tag)


def start_listening():
    rabbitmq_host = os.environ.get("RABBITMQ_HOST", "localhost")
    connection = pika.BlockingConnection(pika.ConnectionParameters(host=rabbitmq_host))
    channel = connection.channel()

    channel.exchange_declare(exchange="immo.events", exchange_type="topic", durable=True)
    result = channel.queue_declare(queue="activities_notifications", durable=True)
    queue_name = result.method.queue

    channel.queue_bind(exchange="immo.events", queue=queue_name, routing_key="recommendation.created")

    print(f"[*] Listening on RabbitMQ ({rabbitmq_host})... Press CTRL+C to exit")
    channel.basic_consume(queue=queue_name, on_message_callback=callback)
    channel.start_consuming()


if __name__ == "__main__":
    start_listening()
