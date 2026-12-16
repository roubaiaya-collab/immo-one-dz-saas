"""Configuration pytest des tests Identity.

La suite utilise une paire RSA éphémère : les tests signent et vérifient en
RS256 comme en production, sans clé réelle et sans repli HS256.
"""

import pytest
from django.conf import settings
from rest_framework_simplejwt import state
from rest_framework_simplejwt.backends import TokenBackend
from rest_framework_simplejwt.settings import api_settings
from rest_framework_simplejwt.tokens import Token

from accounts.tests_jwt_support import (
    TEST_PRIVATE_KEY_PEM,
    TEST_PUBLIC_KEY_PEM,
)


@pytest.fixture(scope="session", autouse=True)
def rs256_test_keys():
    settings.SIMPLE_JWT = {
        **settings.SIMPLE_JWT,
        "ALGORITHM": "RS256",
        "SIGNING_KEY": TEST_PRIVATE_KEY_PEM,
        "VERIFYING_KEY": TEST_PUBLIC_KEY_PEM,
    }
    api_settings.reload()

    # SimpleJWT construit son TokenBackend à l'import : on le reconstruit pour
    # que les tests utilisent réellement la paire RS256 éphémère.
    state.token_backend = TokenBackend(
        algorithm="RS256",
        signing_key=TEST_PRIVATE_KEY_PEM,
        verifying_key=TEST_PUBLIC_KEY_PEM,
    )
    Token._token_backend = None

    yield
