"""Composition root for the Insights event integration.

All environment-dependent values are read here (through Django settings) so
tests can build the processor/consumer with fakes.
"""

from __future__ import annotations

from django.conf import settings

from matching.integration.auth import build_auth_provider
from matching.integration.consumer import PropertyEventConsumer
from matching.integration.dashboard_clients import ExternalCountClient
from matching.integration.processor import PropertyEventProcessor
from matching.integration.properties import PropertiesApiClient
from matching.integration.publisher import (
    RabbitMQRecommendationPublisher,
)
from matching.integration.search_profiles import (
    SearchProfilesApiClient,
)
from matching.services.dashboard_service import DashboardService


def build_auth():
    return build_auth_provider(
        getattr(settings, "INSIGHTS_SERVICE_AUTH_TOKEN", "")
    )


def build_processor(
    *,
    auth_provider=None,
    properties_client=None,
    search_profiles_client=None,
    publisher=None,
):
    timeout = getattr(
        settings,
        "SERVICE_HTTP_TIMEOUT",
        3.0,
    )
    auth_provider = auth_provider or build_auth()

    properties_client = properties_client or PropertiesApiClient(
        settings.PROPERTIES_SERVICE_URL,
        timeout=timeout,
        auth_provider=auth_provider,
    )
    search_profiles_client = (
        search_profiles_client
        or SearchProfilesApiClient(
            settings.CLIENTS_SERVICE_URL,
            timeout=timeout,
            auth_provider=auth_provider,
        )
    )
    publisher = publisher or RabbitMQRecommendationPublisher(
        settings.RABBITMQ_URL,
        exchange=settings.RABBITMQ_EXCHANGE,
        routing_key=settings.INSIGHTS_RECOMMENDATION_ROUTING_KEY,
        socket_timeout=timeout,
    )

    return PropertyEventProcessor(
        properties_client=properties_client,
        search_profiles_client=search_profiles_client,
        publisher=publisher,
    )


def build_consumer(*, processor=None, **overrides):
    processor = processor or build_processor()

    options = {
        "rabbitmq_url": settings.RABBITMQ_URL,
        "exchange": settings.RABBITMQ_EXCHANGE,
        "queue": settings.INSIGHTS_PROPERTY_EVENTS_QUEUE,
        "routing_keys": settings.INSIGHTS_PROPERTY_EVENT_ROUTING_KEYS,
        "max_retries": settings.INSIGHTS_EVENT_MAX_RETRIES,
        "prefetch_count": settings.INSIGHTS_CONSUMER_PREFETCH_COUNT,
        "reconnect_delay": settings.INSIGHTS_RECONNECT_DELAY_SECONDS,
        "socket_timeout": settings.INSIGHTS_CONSUMER_SOCKET_TIMEOUT,
    }
    options.update(overrides)

    return PropertyEventConsumer(processor=processor, **options)


def build_dashboard_service(
    *,
    auth_provider=None,
    properties_client=None,
    clients_client=None,
    search_profiles_client=None,
    activities_client=None,
):
    """Build the dashboard aggregator with configured remote adapters."""

    timeout = getattr(
        settings,
        "SERVICE_HTTP_TIMEOUT",
        3.0,
    )
    auth_provider = auth_provider or build_auth()

    properties_client = properties_client or ExternalCountClient(
        settings.PROPERTIES_SERVICE_URL,
        settings.PROPERTIES_COUNT_PATH,
        source_name="Properties",
        timeout=timeout,
        auth_provider=auth_provider,
    )
    clients_client = clients_client or ExternalCountClient(
        settings.CLIENTS_SERVICE_URL,
        settings.CLIENTS_COUNT_PATH,
        source_name="Clients",
        timeout=timeout,
        auth_provider=auth_provider,
    )
    search_profiles_client = (
        search_profiles_client
        or ExternalCountClient(
            settings.CLIENTS_SERVICE_URL,
            settings.CLIENTS_SEARCH_PROFILES_COUNT_PATH,
            source_name="Clients",
            timeout=timeout,
            auth_provider=auth_provider,
        )
    )
    activities_client = activities_client or ExternalCountClient(
        settings.ACTIVITIES_SERVICE_URL,
        settings.ACTIVITIES_VISITS_COUNT_PATH,
        source_name="Activities",
        timeout=timeout,
        auth_provider=auth_provider,
    )

    return DashboardService(
        properties_client=properties_client,
        clients_client=clients_client,
        search_profiles_client=search_profiles_client,
        activities_client=activities_client,
    )


__all__ = [
    "build_auth",
    "build_consumer",
    "build_dashboard_service",
    "build_processor",
]
