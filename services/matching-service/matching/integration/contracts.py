"""Incoming property event contracts.

The provisional agreement uses ``event_type``. The Properties service that
already exists in this repository publishes the same value under the ``event``
key, so both spellings are accepted. Everything else is validated strictly.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime, timezone


PROPERTY_CREATED = "property.created"
PROPERTY_UPDATED = "property.updated"

SUPPORTED_PROPERTY_EVENTS = frozenset(
    {
        PROPERTY_CREATED,
        PROPERTY_UPDATED,
    }
)

EVENT_TYPE_KEYS = ("event_type", "event")


class InvalidEventError(ValueError):
    """The message is not a valid property event."""


class UnknownEventTypeError(ValueError):
    """The message is well-formed but its event type is not supported."""


@dataclass(frozen=True)
class IncomingPropertyEvent:
    event_id: uuid.UUID
    event_type: str
    agency_id: uuid.UUID
    property_id: uuid.UUID
    occurred_at: datetime | None


def _parse_uuid(payload, field_name, error_class=InvalidEventError):
    value = payload.get(field_name)
    if value is None or value == "":
        raise error_class(f"Missing '{field_name}'.")

    try:
        parsed = uuid.UUID(str(value))
    except (AttributeError, TypeError, ValueError):
        raise error_class(f"Invalid '{field_name}'.")

    return parsed


def _resolve_event_type(payload):
    for key in EVENT_TYPE_KEYS:
        value = payload.get(key)
        if value not in (None, ""):
            return value

    raise InvalidEventError(
        "Missing event type ('event_type' or 'event')."
    )


def _parse_occurred_at(payload):
    value = payload.get("occurred_at")
    if value in (None, ""):
        return None

    if not isinstance(value, str):
        raise InvalidEventError("Invalid 'occurred_at'.")

    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        raise InvalidEventError("Invalid 'occurred_at'.")

    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)

    return parsed.astimezone(timezone.utc)


def parse_property_event(payload):
    """Validate and normalize an incoming property event.

    Raises ``InvalidEventError`` for malformed messages and
    ``UnknownEventTypeError`` for messages of a type this consumer does not
    handle. Both are permanent failures.
    """

    if not isinstance(payload, dict):
        raise InvalidEventError("Event payload must be a JSON object.")

    event_type = _resolve_event_type(payload)

    if not isinstance(event_type, str):
        raise InvalidEventError("Invalid event type.")

    event_type = event_type.strip()

    if event_type not in SUPPORTED_PROPERTY_EVENTS:
        raise UnknownEventTypeError(
            f"Unsupported event type '{event_type}'."
        )

    return IncomingPropertyEvent(
        event_id=_parse_uuid(payload, "event_id"),
        event_type=event_type,
        agency_id=_parse_uuid(payload, "agency_id"),
        property_id=_parse_uuid(payload, "property_id"),
        occurred_at=_parse_occurred_at(payload),
    )


__all__ = [
    "EVENT_TYPE_KEYS",
    "IncomingPropertyEvent",
    "InvalidEventError",
    "PROPERTY_CREATED",
    "PROPERTY_UPDATED",
    "SUPPORTED_PROPERTY_EVENTS",
    "UnknownEventTypeError",
    "parse_property_event",
]
