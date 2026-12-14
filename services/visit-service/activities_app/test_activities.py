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
def test_visit_conflict_and_auto_notification():
    agency_id = uuid.uuid4()
    agent_id = uuid.uuid4()
    api = auth_client(agency_id, user_id=agent_id)

    payload = {
        "client_id": str(uuid.uuid4()),
        "property_id": str(uuid.uuid4()),
        "agent_id": str(agent_id),
        "date": "2026-12-15",
        "time": "14:00:00",
    }

    # First visit succeeds and creates a notification for the agent
    first = api.post("/api/v1/visits/", payload)
    assert first.status_code == 201
    visit_id = first.json()["id"]

    notifs = api.get("/api/v1/notifications/").json()
    assert len(notifs) == 1

    # Booking the same agent at the exact same date & time must fail
    conflict = api.post("/api/v1/visits/", payload)
    assert conflict.status_code == 400

    # Partial PATCH (e.g. adding notes) must still succeed
    patch_res = api.patch(f"/api/v1/visits/{visit_id}/", {"notes": "Apporter les clés"})
    assert patch_res.status_code == 200


@pytest.mark.django_db
def test_agency_and_notification_isolation():
    agency_a = uuid.uuid4()
    agency_b = uuid.uuid4()
    agent_1 = uuid.uuid4()
    agent_2 = uuid.uuid4()

    api_a1 = auth_client(agency_a, user_id=agent_1)
    api_a2 = auth_client(agency_a, user_id=agent_2)
    api_b = auth_client(agency_b)

    visit = api_a1.post("/api/v1/visits/", {
        "client_id": str(uuid.uuid4()),
        "property_id": str(uuid.uuid4()),
        "agent_id": str(agent_1),
        "date": "2026-12-16",
        "time": "10:00:00",
    }).json()

    # Agency B cannot see Agency A's visit
    assert api_b.get(f"/api/v1/visits/{visit['id']}/").status_code == 404

    # Agent 2 in the same agency does not see Agent 1's personal notifications
    assert api_a2.get("/api/v1/notifications/").json() == []

