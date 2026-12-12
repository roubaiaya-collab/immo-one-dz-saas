"""Clients service adapter for active search profiles.

Only this module knows the Clients API path and response shape. The matching
engine receives the search-profile contract documented in
``matching.services.input_builder``.

Provisional assumptions (adapt here when the Clients owner confirms the
contract):

* ``GET /api/v1/search-profiles/`` returns a DRF-paginated response
  (``count``, ``next``, ``previous``, ``results``).
* Each result has ``id``, ``client_id``, an active flag
  (``is_active``, ``active`` or ``status == "active"``) and the matching
  criteria either under ``criteria`` (also accepted: ``profile`` or
  ``matching_criteria``) or directly on the object.
* The endpoint is expected to be scoped by the caller's JWT agency. When a
  result also contains ``agency_id``, it is checked against the event agency
  and foreign profiles are discarded as a second line of defence.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass

from matching.integration.http import (
    JsonHttpClient,
    ServiceResponseError,
)

SEARCH_PROFILE_LIST_PATH = "/api/v1/search-profiles/"

CRITERIA_KEYS = (
    "budget",
    "location",
    "property_type",
    "surface",
    "bedrooms",
    "other_characteristics",
)

NESTED_CRITERIA_KEYS = ("criteria", "profile", "matching_criteria")


class SearchProfileDataError(ServiceResponseError):
    """The Clients API returned unusable search-profile data."""


@dataclass(frozen=True)
class SearchProfile:
    id: uuid.UUID
    client_id: uuid.UUID
    agency_id: uuid.UUID | None
    criteria: dict


def _required_uuid(raw, field_name):
    value = raw.get(field_name)
    if value in (None, ""):
        raise SearchProfileDataError(
            f"Search profile is missing '{field_name}'."
        )

    try:
        return uuid.UUID(str(value))
    except (AttributeError, TypeError, ValueError):
        raise SearchProfileDataError(
            f"Search profile field '{field_name}' is not a valid UUID."
        )


def _optional_uuid(raw, field_name):
    value = raw.get(field_name)
    if value in (None, ""):
        return None

    try:
        return uuid.UUID(str(value))
    except (AttributeError, TypeError, ValueError):
        raise SearchProfileDataError(
            f"Search profile field '{field_name}' is not a valid UUID."
        )


def is_active(raw):
    for key in ("is_active", "active"):
        value = raw.get(key)
        if isinstance(value, bool):
            return value

    status = raw.get("status")
    if isinstance(status, str):
        return status.strip().lower() == "active"

    # Without an explicit active marker the profile cannot be trusted.
    return False


def _criteria(raw):
    for key in NESTED_CRITERIA_KEYS:
        value = raw.get(key)
        if value is None:
            continue
        if not isinstance(value, dict):
            raise SearchProfileDataError(
                f"Search profile field '{key}' must be an object."
            )
        return value

    return {
        key: raw[key]
        for key in CRITERIA_KEYS
        if key in raw
    }


def normalize_search_profile(raw):
    if not isinstance(raw, dict):
        raise SearchProfileDataError(
            "The Clients API returned a non-object search profile."
        )

    return SearchProfile(
        id=_required_uuid(raw, "id"),
        client_id=_required_uuid(raw, "client_id"),
        agency_id=_optional_uuid(raw, "agency_id"),
        criteria=_criteria(raw),
    )


class SearchProfilesApiClient:
    """Fetch active search profiles for the event agency."""

    def __init__(
        self,
        base_url,
        *,
        timeout=3.0,
        auth_provider=None,
        http_client=None,
        list_path=SEARCH_PROFILE_LIST_PATH,
    ):
        self.http = http_client or JsonHttpClient(
            base_url,
            timeout=timeout,
            auth_provider=auth_provider,
        )
        self.list_path = list_path

    def list_active_profiles(self, agency_id):
        raw_profiles = self.http.get_paginated_results(
            self.list_path,
            agency_id=agency_id,
        )

        profiles = []
        for raw in raw_profiles:
            if not is_active(raw):
                continue

            profile = normalize_search_profile(raw)

            if (
                profile.agency_id is not None
                and profile.agency_id != agency_id
            ):
                continue

            profiles.append(profile)

        return profiles


__all__ = [
    "CRITERIA_KEYS",
    "SEARCH_PROFILE_LIST_PATH",
    "SearchProfile",
    "SearchProfileDataError",
    "SearchProfilesApiClient",
    "is_active",
    "normalize_search_profile",
]
