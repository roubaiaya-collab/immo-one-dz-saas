"""RS256 JWT authentication shared by IMMO ONE DZ services.

The Identity Service owns token issuance and the private signing key. This
module only verifies tokens with a public key configured through Django
settings (``JWT_PUBLIC_KEY`` or ``JWT_PUBLIC_KEY_PATH``).
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from pathlib import Path

import jwt
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from rest_framework.authentication import BaseAuthentication, get_authorization_header
from rest_framework.exceptions import AuthenticationFailed


ROLE_SUPER_ADMIN = "super_admin"
ROLE_ADMIN = "admin"
ROLE_MANAGER = "manager"
ROLE_AGENT = "agent"

VALID_ROLES = frozenset(
    {
        ROLE_SUPER_ADMIN,
        ROLE_ADMIN,
        ROLE_MANAGER,
        ROLE_AGENT,
    }
)

JWT_ALGORITHM = "RS256"

# ``exp`` is mandatory: Identity tokens must always expire. ``iss`` and ``aud``
# are intentionally not validated until their values are agreed with the
# Identity Service owner.
JWT_REQUIRED_CLAIMS = ("exp", "user_id", "role")


@dataclass(frozen=True)
class JWTUser:
    """Authenticated identity derived from validated JWT claims."""

    user_id: uuid.UUID
    agency_id: uuid.UUID | None
    role: str
    claims: dict

    @property
    def is_authenticated(self) -> bool:
        return True

    @property
    def is_anonymous(self) -> bool:
        return False

    @property
    def is_active(self) -> bool:
        """Compatibility with consumers expecting an active account."""
        return True

    @property
    def pk(self) -> uuid.UUID:
        return self.user_id

    @property
    def id(self) -> uuid.UUID:
        return self.user_id

    def __str__(self) -> str:
        return str(self.user_id)


def _resolve_key_path(public_key_path: str) -> Path:
    path = Path(public_key_path).expanduser()
    if path.is_absolute():
        return path

    base_dir = getattr(settings, "BASE_DIR", None)
    if base_dir:
        return Path(base_dir) / path

    return path


def get_jwt_public_key() -> str:
    """Return the configured RS256 public key as PEM text."""
    public_key = getattr(settings, "JWT_PUBLIC_KEY", None)
    if public_key:
        return public_key

    public_key_path = getattr(settings, "JWT_PUBLIC_KEY_PATH", None)
    if public_key_path:
        try:
            return _resolve_key_path(public_key_path).read_text(
                encoding="utf-8"
            )
        except OSError as error:
            raise ImproperlyConfigured(
                "Unable to read JWT_PUBLIC_KEY_PATH."
            ) from error

    raise ImproperlyConfigured(
        "JWT public key is not configured. Set JWT_PUBLIC_KEY or "
        "JWT_PUBLIC_KEY_PATH."
    )


def _parse_uuid_claim(value, claim_name: str) -> uuid.UUID:
    try:
        return uuid.UUID(str(value))
    except (AttributeError, TypeError, ValueError):
        raise AuthenticationFailed(
            f"Invalid '{claim_name}' claim."
        )


def decode_token(token: str) -> JWTUser:
    """Validate an RS256 token and return its authenticated identity."""
    try:
        payload = jwt.decode(
            token,
            get_jwt_public_key(),
            algorithms=[JWT_ALGORITHM],
            options={"require": list(JWT_REQUIRED_CLAIMS)},
        )
    except jwt.ExpiredSignatureError:
        raise AuthenticationFailed("Token has expired.")
    except jwt.InvalidTokenError:
        raise AuthenticationFailed("Invalid token.")

    if payload.get("token_type") != "access":
        raise AuthenticationFailed("Only access tokens are accepted.")

    user_id = _parse_uuid_claim(payload.get("user_id"), "user_id")

    agency_value = payload.get("agency_id")
    agency_id = None
    if agency_value not in (None, ""):
        agency_id = _parse_uuid_claim(agency_value, "agency_id")

    role = payload.get("role")
    if not isinstance(role, str) or role not in VALID_ROLES:
        raise AuthenticationFailed("Invalid 'role' claim.")

    return JWTUser(
        user_id=user_id,
        agency_id=agency_id,
        role=role,
        claims=payload,
    )


class JWTAuthentication(BaseAuthentication):
    """DRF authentication class for ``Authorization: Bearer <token>``."""

    keyword = "Bearer"

    def authenticate(self, request):
        header = get_authorization_header(request).split()

        if not header:
            return None

        if header[0].lower() != self.keyword.lower().encode():
            return None

        if len(header) != 2:
            raise AuthenticationFailed(
                "Invalid Authorization header."
            )

        try:
            token = header[1].decode("utf-8")
        except UnicodeDecodeError:
            raise AuthenticationFailed("Invalid token.")

        user = decode_token(token)
        return user, token

    def authenticate_header(self, request):
        return self.keyword


__all__ = [
    "JWTUser",
    "JWTAuthentication",
    "VALID_ROLES",
    "ROLE_SUPER_ADMIN",
    "ROLE_ADMIN",
    "ROLE_MANAGER",
    "ROLE_AGENT",
    "decode_token",
    "get_jwt_public_key",
]
