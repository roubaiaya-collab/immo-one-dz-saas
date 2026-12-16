"""Test helpers for signing RS256 tokens locally.

The Identity Service is not available in this phase. Tests generate their
own RSA key pair and configure only the public key on the Matching Service.
"""

import uuid
from datetime import datetime, timedelta, timezone

import jwt
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa

from shared.authentication import ROLE_AGENT


def generate_key_pair():
    private_key = rsa.generate_private_key(
        public_exponent=65537,
        key_size=2048,
    )
    private_pem = private_key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    ).decode("utf-8")
    public_pem = private_key.public_key().public_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PublicFormat.SubjectPublicKeyInfo,
    ).decode("utf-8")
    return private_pem, public_pem


PRIVATE_KEY_PEM, PUBLIC_KEY_PEM = generate_key_pair()


def issue_token(
    user_id=None,
    agency_id=None,
    role=ROLE_AGENT,
    expires_in=3600,
    include_exp=True,
    private_key=None,
    **claim_overrides,
):
    now = datetime.now(timezone.utc)
    payload = {
        "user_id": str(user_id or uuid.uuid4()),
        "role": role,
        "token_type": "access",
    }

    if agency_id is not None:
        payload["agency_id"] = str(agency_id)

    if include_exp:
        payload["exp"] = now + timedelta(seconds=expires_in)

    payload.update(claim_overrides)

    return jwt.encode(
        payload,
        private_key or PRIVATE_KEY_PEM,
        algorithm="RS256",
    )


def auth_headers(
    agency_id=None,
    actor_id=None,
    role=ROLE_AGENT,
    **claims,
):
    token = issue_token(
        user_id=actor_id,
        agency_id=agency_id,
        role=role,
        **claims,
    )
    return {"HTTP_AUTHORIZATION": f"Bearer {token}"}
