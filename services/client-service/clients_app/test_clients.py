import uuid
import pytest
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken


def auth_client(agency_id, user_id=None, role="agent"):
    """Returns an APIClient authenticated with a JWT containing agency_id."""
    token = AccessToken()
    token["user_id"] = str(user_id or uuid.uuid4())
    token["agency_id"] = str(agency_id)
    token["role"] = role

    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {str(token)}")
    return client


@pytest.mark.django_db
def test_health_endpoint():
    res = APIClient().get("/health/")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


@pytest.mark.django_db
def test_agency_isolation():
    agency_a = uuid.uuid4()
    agency_b = uuid.uuid4()

    api_a = auth_client(agency_a)
    api_b = auth_client(agency_b)

    # Agency A creates a client
    created = api_a.post("/api/v1/clients/", {
        "first_name": "Karim",
        "last_name": "Benali",
        "phone": "0550123456",
        "client_type": "buyer",
    })
    assert created.status_code == 201
    client_id = created.json()["id"]

    # Agency B cannot see, edit, or attach a search profile to Agency A's client
    assert api_b.get("/api/v1/clients/").json() == []
    assert api_b.get(f"/api/v1/clients/{client_id}/").status_code == 404
    assert api_b.patch(f"/api/v1/clients/{client_id}/", {"phone": "000"}).status_code == 404
    assert api_b.delete(f"/api/v1/clients/{client_id}/").status_code == 404

    cross_link = api_b.post("/api/v1/search-profiles/", {
        "client": client_id,
        "property_type": "Appartement",
        "budget_min": 1000,
        "budget_max": 2000,
        "zones": "Alger",
    })
    assert cross_link.status_code == 400


@pytest.mark.django_db
def test_search_profile_budget_validation_and_patch():
    api = auth_client(uuid.uuid4())

    client_res = api.post("/api/v1/clients/", {
        "first_name": "Sara",
        "last_name": "Ali",
        "phone": "0550999888",
    })
    client_id = client_res.json()["id"]

    # Invalid budget_min > budget_max must fail
    bad_res = api.post("/api/v1/search-profiles/", {
        "client": client_id,
        "property_type": "Villa",
        "budget_min": 50000000,
        "budget_max": 10000000,
        "zones": "Oran",
    })
    assert bad_res.status_code == 400

    # Valid profile + partial PATCH update must succeed
    good_res = api.post("/api/v1/search-profiles/", {
        "client": client_id,
        "property_type": "Villa",
        "budget_min": 10000000,
        "budget_max": 50000000,
        "zones": "Oran",
    })
    assert good_res.status_code == 201

    patch_res = api.patch(f"/api/v1/search-profiles/{good_res.json()['id']}/", {
        "budget_min": 20000000,
    })
    assert patch_res.status_code == 200

