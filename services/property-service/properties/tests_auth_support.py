"""Jetons RS256 éphémères pour les tests Property.

Aucune clé réelle n'est stockée : la paire RSA est générée en mémoire à
l'import du module. Le module ne correspond pas au motif de collecte pytest
(``tests.py`` / ``test_*.py``).
"""

import time
import uuid

import jwt
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa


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
    agency_id,
    role="manager",
    user_id=None,
    token_type="access",
    expires_in=300,
    private_key=None,
    **claim_overrides,
):
    payload = {
        "token_type": token_type,
        "exp": int(time.time()) + expires_in,
        "user_id": str(user_id or uuid.uuid4()),
        "role": role,
    }
    if agency_id is not None:
        payload["agency_id"] = str(agency_id)
    payload.update(claim_overrides)

    return jwt.encode(
        payload,
        private_key or PRIVATE_KEY_PEM,
        algorithm="RS256",
    )
