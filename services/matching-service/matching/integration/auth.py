"""Outgoing service authentication adapters.

The Insights service must authenticate to the Properties and Clients APIs
with a Bearer access token. No service-to-service token issuance endpoint has
been agreed with the Identity Service yet, so the concrete source of the
token is replaceable:

* ``StaticTokenAuthProvider`` uses a token injected through configuration.
  It is suitable for development and for a future secret-injection mechanism.
* ``CallableTokenAuthProvider`` delegates to a callable. Tests can inject
  credentials directly and a future Identity client-credentials integration
  can plug in without changing the API clients.
* ``UnconfiguredAuthProvider`` fails loudly. There is intentionally no
  unauthenticated fallback.

The provider receives the agency that the outgoing request belongs to, so a
future Identity integration can request short-lived, agency-scoped service
tokens when the Identity Service supports them.
"""

from __future__ import annotations

from abc import ABC, abstractmethod


class ServiceAuthError(RuntimeError):
    """No usable service credential is available."""


class ServiceAuthProvider(ABC):
    """Return an ``Authorization`` header for an outgoing request."""

    @abstractmethod
    def get_authorization_header(self, agency_id=None) -> str:
        raise NotImplementedError


class StaticTokenAuthProvider(ServiceAuthProvider):
    """Use a pre-issued Bearer token from configuration."""

    def __init__(self, token):
        self._token = (token or "").strip()

    @property
    def is_configured(self):
        return bool(self._token)

    def get_authorization_header(self, agency_id=None):
        if not self._token:
            raise ServiceAuthError(
                "No service authentication token is configured "
                "(INSIGHTS_SERVICE_AUTH_TOKEN)."
            )

        return f"Bearer {self._token}"


class CallableTokenAuthProvider(ServiceAuthProvider):
    """Delegate token acquisition to an injected callable.

    The callable receives the agency UUID used for the request, or ``None``
    when the request is not agency-scoped. It must return a raw access token.
    """

    def __init__(self, token_provider):
        self._token_provider = token_provider

    @property
    def is_configured(self):
        return True

    def get_authorization_header(self, agency_id=None):
        token = self._token_provider(agency_id)

        if not isinstance(token, str) or not token.strip():
            raise ServiceAuthError(
                "The service authentication provider returned no token."
            )

        return f"Bearer {token.strip()}"


class UnconfiguredAuthProvider(ServiceAuthProvider):
    """Explicit placeholder used when no credential source is configured."""

    @property
    def is_configured(self):
        return False

    def get_authorization_header(self, agency_id=None):
        raise ServiceAuthError(
            "Service authentication is not configured. Provide "
            "INSIGHTS_SERVICE_AUTH_TOKEN or inject a token provider."
        )


def build_auth_provider(token=None, token_provider=None):
    """Build the configured authentication provider.

    ``token`` defaults to ``settings.INSIGHTS_SERVICE_AUTH_TOKEN``. When
    neither a token nor a callable is available, the returned provider raises
    ``ServiceAuthError`` on use instead of sending an unauthenticated request.
    """

    if token_provider is not None:
        return CallableTokenAuthProvider(token_provider)

    if token is None:
        from django.conf import settings

        token = getattr(
            settings,
            "INSIGHTS_SERVICE_AUTH_TOKEN",
            "",
        )

    if token:
        return StaticTokenAuthProvider(token)

    return UnconfiguredAuthProvider()


__all__ = [
    "CallableTokenAuthProvider",
    "ServiceAuthError",
    "ServiceAuthProvider",
    "StaticTokenAuthProvider",
    "UnconfiguredAuthProvider",
    "build_auth_provider",
]
