import time
import uuid

import jwt
import pytest
from django.conf import settings
from rest_framework.test import APIClient

pytestmark = pytest.mark.django_db

URL = "/api/v1/properties/"
AGENCY_A = str(uuid.uuid4())
AGENCY_B = str(uuid.uuid4())


def make_client(agency_id, role="agent"):
    """Client authentifié par un jeton fabriqué comme le ferait identity."""
    payload = {
        "token_type": "access",
        "exp": int(time.time()) + 300,
        "user_id": str(uuid.uuid4()),
        "role": role,
        "agency_id": agency_id,
    }
    token = jwt.encode(payload, settings.JWT_SIGNING_KEY, algorithm="HS256")
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    return client


def body(**changes):
    data = {
        "reference": "REF-001",
        "property_type": "apartment",
        "transaction_type": "sale",
        "price": "15000000",
        "address": "12 rue Didouche Mourad",
        "city": "Alger",
    }
    data.update(changes)
    return data


def test_no_token_is_rejected():
    assert APIClient().get(URL).status_code == 401


def test_invalid_token_is_rejected():
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION="Bearer ceci.nest.pas.un.jeton")
    assert client.get(URL).status_code == 401


def test_super_admin_has_no_access():
    assert make_client(None, role="super_admin").get(URL).status_code == 403


def test_agency_comes_from_token_not_from_body():
    client = make_client(AGENCY_A)
    resp = client.post(URL, body(agency_id=AGENCY_B), format="json")
    assert resp.status_code == 201
    assert resp.json()["agency_id"] == AGENCY_A


def test_list_is_isolated_between_agencies():
    make_client(AGENCY_A).post(URL, body(reference="A-1"), format="json")
    make_client(AGENCY_B).post(URL, body(reference="B-1"), format="json")
    refs = {p["reference"] for p in make_client(AGENCY_A).get(URL).json()}
    assert refs == {"A-1"}


def test_cannot_touch_property_of_other_agency():
    created = make_client(AGENCY_B).post(URL, body(reference="B-1"), format="json")
    url = f"{URL}{created.json()['id']}/"
    client = make_client(AGENCY_A)
    assert client.get(url).status_code == 404
    assert client.patch(url, {"city": "Oran"}, format="json").status_code == 404
    assert client.post(f"{url}archive/").status_code == 404
    still = make_client(AGENCY_B).get(url).json()
    assert still["status"] == "available" and still["city"] == "Alger"


def test_reference_is_unique_per_agency_only():
    assert make_client(AGENCY_A).post(URL, body(), format="json").status_code == 201
    assert make_client(AGENCY_A).post(URL, body(), format="json").status_code == 400
    assert make_client(AGENCY_B).post(URL, body(), format="json").status_code == 201


def test_invalid_price_is_rejected():
    resp = make_client(AGENCY_A).post(URL, body(price="0"), format="json")
    assert resp.status_code == 400


def test_archive_changes_status():
    created = make_client(AGENCY_A).post(URL, body(), format="json")
    resp = make_client(AGENCY_A).post(f"{URL}{created.json()['id']}/archive/")
    assert resp.status_code == 200
    assert resp.json()["status"] == "archived"