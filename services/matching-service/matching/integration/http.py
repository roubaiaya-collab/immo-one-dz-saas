"""Small JSON-over-HTTP client used by the external service adapters.

``urllib`` is used to avoid adding another runtime dependency. The network
callable is injectable so tests never reach the other services.
"""

from __future__ import annotations

import json
import logging
import socket
import urllib.error
import urllib.parse
import urllib.request

from matching.integration.auth import (
    ServiceAuthError,
    UnconfiguredAuthProvider,
)

logger = logging.getLogger(__name__)

DEFAULT_TIMEOUT_SECONDS = 3.0
DEFAULT_MAX_PAGES = 20
RETRYABLE_HTTP_STATUSES = frozenset({408, 429})


class ServiceApiError(RuntimeError):
    """Base error for external service calls."""

    def __init__(
        self,
        message,
        *,
        status_code=None,
        retryable=False,
    ):
        super().__init__(message)
        self.status_code = status_code
        self.retryable = retryable


class ServiceUnavailable(ServiceApiError):
    """The remote service could not be reached or timed out."""

    def __init__(self, message, *, status_code=None):
        super().__init__(
            message,
            status_code=status_code,
            retryable=True,
        )


class ServiceResponseError(ServiceApiError):
    """The remote service returned an unusable response."""


class ServiceAuthenticationError(ServiceApiError):
    """The external service rejected the service credential."""


class ResourceNotFound(ServiceApiError):
    """The requested resource does not exist for this caller."""


class JsonHttpClient:
    """Minimal GET-only JSON client with a configurable base URL."""

    def __init__(
        self,
        base_url,
        *,
        timeout=DEFAULT_TIMEOUT_SECONDS,
        auth_provider=None,
        opener=None,
        max_pages=DEFAULT_MAX_PAGES,
    ):
        self.base_url = (base_url or "").rstrip("/")
        self.timeout = timeout
        self.auth_provider = (
            auth_provider
            if auth_provider is not None
            else UnconfiguredAuthProvider()
        )
        self._opener = opener or urllib.request.urlopen
        self.max_pages = max_pages

        if not self.base_url:
            raise ValueError("A service base URL is required.")

    def _is_allowed_url(self, url):
        """Reject absolute URLs that leave the configured service origin."""

        base = urllib.parse.urlsplit(self.base_url)
        candidate = urllib.parse.urlsplit(url)

        return (
            candidate.scheme == base.scheme
            and candidate.hostname == base.hostname
            and candidate.port == base.port
        )

    def _build_url(self, path, params=None):
        if path.startswith("http://") or path.startswith("https://"):
            url = path
            if not self._is_allowed_url(url):
                raise ServiceResponseError(
                    "Refusing to call a URL outside the configured "
                    "service origin."
                )
        else:
            url = f"{self.base_url}/{path.lstrip('/')}"

        if params:
            query = urllib.parse.urlencode(params, doseq=True)
            separator = "&" if "?" in url else "?"
            url = f"{url}{separator}{query}"

        return url

    def _authorization_header(self, agency_id):
        try:
            return self.auth_provider.get_authorization_header(
                agency_id
            )
        except ServiceAuthError as error:
            raise ServiceAuthenticationError(str(error))

    def get_json(self, path, *, params=None, agency_id=None):
        url = self._build_url(path, params)

        request = urllib.request.Request(
            url,
            method="GET",
            headers={
                "Accept": "application/json",
                "Authorization": self._authorization_header(agency_id),
            },
        )

        try:
            response = self._opener(request, timeout=self.timeout)
        except urllib.error.HTTPError as error:
            raise self._http_error(path, error) from error
        except (
            urllib.error.URLError,
            TimeoutError,
            socket.timeout,
            OSError,
        ) as error:
            raise ServiceUnavailable(
                f"Service request failed for '{path}'."
            ) from error

        try:
            raw = response.read()
        except OSError as error:
            raise ServiceUnavailable(
                f"Unable to read the response for '{path}'."
            ) from error
        finally:
            close = getattr(response, "close", None)
            if close is not None:
                close()

        try:
            return json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as error:
            raise ServiceResponseError(
                f"Service returned invalid JSON for '{path}'."
            ) from error

    def _http_error(self, path, error):
        status_code = error.code

        if status_code == 404:
            return ResourceNotFound(
                f"Resource not found at '{path}'.",
                status_code=status_code,
            )

        if status_code in (401, 403):
            logger.error(
                "External service rejected the credential (%s) for %s",
                status_code,
                path,
            )
            return ServiceAuthenticationError(
                "The external service rejected the service credential.",
                status_code=status_code,
            )

        retryable = (
            status_code in RETRYABLE_HTTP_STATUSES
            or status_code >= 500
        )

        error_class = (
            ServiceUnavailable if retryable else ServiceResponseError
        )
        return error_class(
            f"Service returned HTTP {status_code} for '{path}'.",
            status_code=status_code,
        )

    def get_paginated_results(
        self,
        path,
        *,
        params=None,
        agency_id=None,
    ):
        """Fetch every page of a DRF-style paginated response."""

        payload = self.get_json(
            path,
            params=params,
            agency_id=agency_id,
        )

        if isinstance(payload, list):
            return payload

        if not isinstance(payload, dict):
            raise ServiceResponseError(
                f"Service returned an unexpected payload for '{path}'."
            )

        results = payload.get("results")
        if not isinstance(results, list):
            raise ServiceResponseError(
                f"Service response for '{path}' has no results list."
            )

        collected = list(results)
        next_url = payload.get("next")
        pages = 1

        while next_url:
            if pages >= self.max_pages:
                raise ServiceResponseError(
                    "Service pagination exceeded the configured limit."
                )

            if not isinstance(next_url, str):
                raise ServiceResponseError(
                    "Service pagination returned an invalid next link."
                )

            page = self.get_json(next_url, agency_id=agency_id)
            if not isinstance(page, dict) or not isinstance(
                page.get("results"),
                list,
            ):
                raise ServiceResponseError(
                    "Service pagination returned an invalid page."
                )

            collected.extend(page["results"])
            next_url = page.get("next")
            pages += 1

        return collected


__all__ = [
    "DEFAULT_MAX_PAGES",
    "DEFAULT_TIMEOUT_SECONDS",
    "JsonHttpClient",
    "ResourceNotFound",
    "ServiceApiError",
    "ServiceAuthenticationError",
    "ServiceResponseError",
    "ServiceUnavailable",
]
