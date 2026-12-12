"""External count adapters used by the dashboard.

These adapters reuse the Phase 4 HTTP transport (timeouts, pagination guard,
error classification) and the Phase 4 authentication adapter. They only
retrieve a single number per source; no business object is decoded.

Evidence for the default paths:

* ``/api/v1/properties/`` exists in the Properties Service router
  (``properties/urls.py``). That list is currently unpaginated, so the count
  is the length of the returned JSON array. If pagination is added later the
  DRF ``count`` field is used automatically.
* ``/api/v1/search-profiles/`` is the provisional Clients endpoint already
  used by the Phase 4 consumer (``search_profiles.py``).
* ``/api/v1/clients/`` and ``/api/v1/visits/`` have no implementation in this
  repository yet (both services are empty scaffolds). They are isolated here
  and their paths are configurable through Django settings.
"""

from __future__ import annotations

from matching.integration.http import (
    JsonHttpClient,
    ServiceResponseError,
)
from matching.integration.search_profiles import (
    SEARCH_PROFILE_LIST_PATH,
)

PROPERTIES_COUNT_PATH = "/api/v1/properties/"
CLIENTS_COUNT_PATH = "/api/v1/clients/"
SEARCH_PROFILES_COUNT_PATH = SEARCH_PROFILE_LIST_PATH
VISITS_COUNT_PATH = "/api/v1/visits/"


class CountDataError(ServiceResponseError):
    """The remote response does not expose a usable record count."""


def extract_count(payload, source_name="service"):
    """Return a non-negative count from a list or DRF-paginated payload.

    Accepted shapes:

    * a plain JSON array (the current Properties list response);
    * a DRF paginated object with an integer ``count``;
    * a DRF paginated object without ``count`` when it is the only page.

    Anything else raises ``CountDataError`` instead of guessing a number.
    """

    if isinstance(payload, list):
        return len(payload)

    if not isinstance(payload, dict):
        raise CountDataError(
            f"The {source_name} service returned an invalid count payload."
        )

    count = payload.get("count")
    if isinstance(count, int) and not isinstance(count, bool):
        if count < 0:
            raise CountDataError(
                f"The {source_name} service returned a negative count."
            )
        return count

    results = payload.get("results")
    if isinstance(results, list) and payload.get("next") in (None, ""):
        return len(results)

    raise CountDataError(
        f"The {source_name} service response has no reliable record count."
    )


class ExternalCountClient:
    """Read one agency-scoped record count from an external service."""

    def __init__(
        self,
        base_url,
        path,
        *,
        source_name="service",
        timeout=3.0,
        auth_provider=None,
        http_client=None,
    ):
        self.source_name = source_name
        self.path = path
        self.http = http_client or JsonHttpClient(
            base_url,
            timeout=timeout,
            auth_provider=auth_provider,
        )

    def get_count(self, agency_id=None):
        payload = self.http.get_json(self.path, agency_id=agency_id)
        return extract_count(payload, self.source_name)


__all__ = [
    "CLIENTS_COUNT_PATH",
    "CountDataError",
    "ExternalCountClient",
    "PROPERTIES_COUNT_PATH",
    "SEARCH_PROFILES_COUNT_PATH",
    "VISITS_COUNT_PATH",
    "extract_count",
]
