"""RabbitMQ integration for the Insights (Matching) service."""

from matching.integration.contracts import (
    IncomingPropertyEvent,
    InvalidEventError,
    UnknownEventTypeError,
    parse_property_event,
)

__all__ = [
    "IncomingPropertyEvent",
    "InvalidEventError",
    "UnknownEventTypeError",
    "parse_property_event",
]
