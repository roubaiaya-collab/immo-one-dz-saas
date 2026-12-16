"""Configuration pytest du service Property.

La clé publique RS256 des tests est éphémère (générée en mémoire) : aucune
clé réelle n'est stockée dans le dépôt.
"""

import pytest
from django.test import override_settings

from properties.tests_auth_support import PUBLIC_KEY_PEM


@pytest.fixture(autouse=True)
def rs256_public_key():
    with override_settings(
        JWT_PUBLIC_KEY=PUBLIC_KEY_PEM,
        JWT_PUBLIC_KEY_PATH="",
    ):
        yield
