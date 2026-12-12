"""Properties service adapter.

Only this module knows the Properties API path and response shape. The
matching engine receives the normalized property contract documented in
``matching.services.input_builder``.

Provisional assumptions (adapt here when the Properties owner confirms the
contract):

* ``GET /api/v1/properties/{property_id}/`` returns the property object.
* ``city`` is the municipality. ``zone`` is used as a fallback region when no
  explicit ``region`` field exists.
* ``status`` is mapped to the scoring ``published``/``available`` flags.
  Explicit boolean ``published``/``available`` fields win when present.
* Optional ``features`` (mapping) or ``amenities`` (list) provide the
  characteristic flags used by the scoring engine.
"""

from __future__ import annotations

import uuid

from matching.integration.http import (
    JsonHttpClient,
    ServiceResponseError,
)

PROPERTY_DETAIL_PATH = "/api/v1/properties/{property_id}/"

UNAVAILABLE_STATUSES = frozenset({"sold", "rented", "archived"})
AVAILABLE_STATUS = "available"


class PropertyDataError(ServiceResponseError):
    """The Properties API returned unusable property data."""


def _as_uuid(value, field_name):
    if value in (None, ""):
        return None

    try:
        return uuid.UUID(str(value))
    except (AttributeError, TypeError, ValueError):
        raise PropertyDataError(
            f"Property field '{field_name}' is not a valid UUID."
        )


def _features(raw):
    features = raw.get("features")
    if isinstance(features, dict):
        return {
            str(name): value
            for name, value in features.items()
            if isinstance(value, bool)
        }

    amenities = raw.get("amenities")
    if isinstance(amenities, (list, tuple, set)):
        return {
            str(name): True
            for name in amenities
            if str(name).strip()
        }

    return {}


def _published_and_available(raw):
    status = raw.get("status")
    status = status.strip().lower() if isinstance(status, str) else None

    if "published" in raw and isinstance(raw["published"], bool):
        published = raw["published"]
    elif status is not None:
        published = status not in UNAVAILABLE_STATUSES
    else:
        published = None

    if "available" in raw and isinstance(raw["available"], bool):
        available = raw["available"]
    elif status is not None:
        available = status == AVAILABLE_STATUS
    else:
        available = None

    return published, available


def normalize_property(raw, requested_property_id):
    """Convert a Properties API object to the matching property contract."""

    if not isinstance(raw, dict):
        raise PropertyDataError(
            "The Properties API did not return a property object."
        )

    requested_id = _as_uuid(
        requested_property_id,
        "property_id",
    )

    raw_id = raw.get("id", raw.get("property_id"))
    if raw_id in (None, ""):
        property_id = requested_id
    else:
        property_id = _as_uuid(raw_id, "id")

    if property_id is None:
        raise PropertyDataError("The property has no identifier.")

    if requested_id is not None and property_id != requested_id:
        raise PropertyDataError(
            "The Properties API returned a different property identifier."
        )

    agency_id = _as_uuid(raw.get("agency_id"), "agency_id")
    published, available = _published_and_available(raw)

    return {
        "id": str(property_id),
        "agency_id": str(agency_id) if agency_id else None,
        "price": raw.get("price"),
        "surface": raw.get("surface"),
        "bedrooms": raw.get("bedrooms"),
        "rooms": raw.get("rooms"),
        "property_type": raw.get("property_type"),
        "transaction_type": raw.get("transaction_type"),
        "municipality": (
            raw.get("municipality")
            or raw.get("city")
        ),
        "region": (
            raw.get("region")
            or raw.get("zone")
        ),
        "features": _features(raw),
        "published": published,
        "available": available,
        "status": raw.get("status"),
    }


class PropertiesApiClient:
    """Fetch one property through the Properties service API."""

    def __init__(
        self,
        base_url,
        *,
        timeout=3.0,
        auth_provider=None,
        http_client=None,
        detail_path=PROPERTY_DETAIL_PATH,
    ):
        self.http = http_client or JsonHttpClient(
            base_url,
            timeout=timeout,
            auth_provider=auth_provider,
        )
        self.detail_path = detail_path

    def get_property(self, property_id, agency_id=None):
        path = self.detail_path.format(property_id=property_id)
        raw = self.http.get_json(path, agency_id=agency_id)

        return normalize_property(raw, property_id)


__all__ = [
    "PROPERTY_DETAIL_PATH",
    "PropertiesApiClient",
    "PropertyDataError",
    "normalize_property",
]
