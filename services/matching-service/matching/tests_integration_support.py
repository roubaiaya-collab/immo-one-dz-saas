"""Shared fakes and builders for the Insights integration tests."""

from __future__ import annotations

import json
import uuid
from types import SimpleNamespace

from matching.integration.auth import ServiceAuthProvider
from matching.integration.publisher import BaseRecommendationPublisher


AGENCY_ID = uuid.UUID("11111111-1111-1111-1111-111111111111")
OTHER_AGENCY_ID = uuid.UUID("22222222-2222-2222-2222-222222222222")
CLIENT_ID = uuid.UUID("33333333-3333-3333-3333-333333333333")
PROPERTY_ID = uuid.UUID("44444444-4444-4444-4444-444444444444")
PROFILE_ID = uuid.UUID("55555555-5555-5555-5555-555555555555")


def property_event(
    event_type="property.created",
    *,
    event_id=None,
    agency_id=AGENCY_ID,
    property_id=PROPERTY_ID,
    occurred_at="2026-12-12T15:00:00Z",
    **overrides,
):
    payload = {
        "event_id": str(event_id or uuid.uuid4()),
        "event_type": event_type,
        "agency_id": str(agency_id),
        "property_id": str(property_id),
        "occurred_at": occurred_at,
    }
    payload.update(overrides)
    return payload


def property_api_payload(
    *,
    property_id=PROPERTY_ID,
    agency_id=AGENCY_ID,
    **overrides,
):
    payload = {
        "id": str(property_id),
        "agency_id": str(agency_id),
        "reference": "REF-001",
        "property_type": "apartment",
        "transaction_type": "sale",
        "price": "2000.00",
        "address": "1 Rue Example",
        "city": "Bab Ezzouar",
        "zone": "Algiers",
        "surface": "100.00",
        "rooms": 4,
        "bedrooms": 3,
        "status": "available",
        "owner_id": None,
        "agent_id": None,
    }
    payload.update(overrides)
    return payload


def search_profile_api_payload(
    *,
    profile_id=PROFILE_ID,
    client_id=CLIENT_ID,
    agency_id=None,
    is_active=True,
    **overrides,
):
    payload = {
        "id": str(profile_id),
        "client_id": str(client_id),
        "is_active": is_active,
        "criteria": {
            "budget": {
                "minimum": 1000,
                "ideal": 2000,
                "maximum": 3000,
                "required": False,
            },
            "location": {
                "municipality": "Bab Ezzouar",
                "region": "Algiers",
                "required": False,
            },
            "property_type": {"value": "apartment"},
        },
    }
    if agency_id is not None:
        payload["agency_id"] = str(agency_id)
    payload.update(overrides)
    return payload


class FakeAuthProvider(ServiceAuthProvider):
    def __init__(self, token="test-service-token", error=None):
        self.token = token
        self.error = error
        self.agency_ids = []

    @property
    def is_configured(self):
        return True

    def get_authorization_header(self, agency_id=None):
        self.agency_ids.append(agency_id)
        if self.error is not None:
            raise self.error
        return f"Bearer {self.token}"


class RecordingPublisher(BaseRecommendationPublisher):
    def __init__(self, error=None):
        self.error = error
        self.recommendations = []

    def publish_recommendation_created(self, recommendation):
        if self.error is not None:
            raise self.error
        self.recommendations.append(recommendation)


class FakePropertiesClient:
    def __init__(self, property_data=None, error=None):
        self.property_data = property_data
        self.error = error
        self.calls = []

    def get_property(self, property_id, agency_id=None):
        self.calls.append(
            {"property_id": property_id, "agency_id": agency_id}
        )
        if self.error is not None:
            raise self.error
        return self.property_data


class FakeSearchProfilesClient:
    def __init__(self, profiles=None, error=None):
        self.profiles = list(profiles or [])
        self.error = error
        self.calls = []

    def list_active_profiles(self, agency_id):
        self.calls.append(agency_id)
        if self.error is not None:
            raise self.error
        return list(self.profiles)


class FakeResponse:
    def __init__(self, payload=None, *, raw=None, status=200):
        self.payload = payload
        self.raw = raw
        self.status = status
        self.closed = False

    def read(self):
        if self.raw is not None:
            return self.raw
        return json.dumps(self.payload).encode("utf-8")

    def close(self):
        self.closed = True


class FakeOpener:
    """Callable compatible with ``urllib.request.urlopen``."""

    def __init__(self, responses):
        self.responses = list(responses)
        self.calls = []

    def __call__(self, request, timeout=None):
        self.calls.append(
            {
                "url": request.full_url,
                "headers": dict(request.header_items()),
                "timeout": timeout,
            }
        )
        if not self.responses:
            raise AssertionError("No fake response configured.")
        response = self.responses.pop(0)
        if isinstance(response, Exception):
            raise response
        return response


class FakeChannel:
    def __init__(self):
        self.acks = []
        self.nacks = []
        self.published = []
        self.declared_exchange = []
        self.declared_queue = []
        self.bindings = []
        self.stopped = False

    def basic_ack(self, delivery_tag):
        self.acks.append(delivery_tag)

    def basic_nack(self, delivery_tag, requeue):
        self.nacks.append((delivery_tag, requeue))

    def basic_publish(
        self,
        *,
        exchange,
        routing_key,
        body,
        properties,
        mandatory=False,
    ):
        self.published.append(
            {
                "exchange": exchange,
                "routing_key": routing_key,
                "body": body,
                "properties": properties,
                "mandatory": mandatory,
            }
        )

    def exchange_declare(self, **kwargs):
        self.declared_exchange.append(kwargs)

    def queue_declare(self, **kwargs):
        self.declared_queue.append(kwargs)

    def queue_bind(self, **kwargs):
        self.bindings.append(kwargs)

    def stop_consuming(self):
        self.stopped = True


def fake_method(delivery_tag=1, routing_key="property.created"):
    return SimpleNamespace(
        delivery_tag=delivery_tag,
        routing_key=routing_key,
    )


def fake_properties(
    content_type="application/json",
    message_id=None,
    event_type=None,
    headers=None,
):
    return SimpleNamespace(
        content_type=content_type,
        content_encoding="utf-8",
        message_id=message_id,
        type=event_type,
        headers=headers or {},
    )


FULL_PROFILE_CRITERIA = {
    "budget": {
        "minimum": 1000,
        "ideal": 2000,
        "maximum": 3000,
    },
    "location": {
        "municipality": "Bab Ezzouar",
        "region": "Algiers",
        "neighboring_municipalities": ["Bordj El Kiffan"],
    },
    "property_type": {"value": "apartment"},
    "surface": {"minimum": 50, "ideal": 100, "maximum": 150},
    "bedrooms": {"minimum": 1, "ideal": 3, "maximum": 5},
    "other_characteristics": {"required": ["parking"]},
}
