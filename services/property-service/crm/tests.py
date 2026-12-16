import uuid
from datetime import date, time as datetime_time

import pytest
from rest_framework.test import APIClient

from properties.models import Property

from .models import Client, SearchProfile, Visit


pytestmark = pytest.mark.django_db

CLIENTS = "/api/v1/crm/clients/"
SEARCH_PROFILES = "/api/v1/crm/search-profiles/"
VISITS = "/api/v1/crm/visits/"

AGENCY_A = str(uuid.uuid4())
AGENCY_B = str(uuid.uuid4())


def auth(agency_id, role="manager", user_id=None):
    """Retourne un client API et l'identifiant utilisateur du jeton."""
    from properties.tests_auth_support import issue_token

    user_id = user_id or str(uuid.uuid4())
    token = issue_token(agency_id=agency_id, role=role, user_id=user_id)
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    return client, user_id


def client_body(**changes):
    data = {
        "name": "Nadia Benali",
        "email": "nadia@example.dz",
        "phone": "0550000000",
        "client_type": "acheteur",
        "commercial_status": "En attente",
        "follow_up_status": "Nouveau",
        "notes": "",
    }
    data.update(changes)
    return data


def search_body(client_id, **changes):
    data = {
        "client": client_id,
        "transaction_type": "sale",
        "property_type": "apartment",
        "city": "Alger",
        "budget": "10000000",
        "surface_min": "80",
        "rooms_min": 3,
        "notes": "",
    }
    data.update(changes)
    return data


def visit_body(client_id, property_id=None, **changes):
    data = {
        "client": client_id,
        "scheduled_date": "2026-12-20",
        "scheduled_time": "10:30",
        "duration_minutes": 60,
        "visit_type": "Visite",
        "status": "À confirmer",
        "notes": "",
    }
    if property_id is not None:
        data["property"] = property_id
    data.update(changes)
    return data


def make_property(agency_id, reference="PROP-1"):
    return Property.objects.create(
        agency_id=agency_id,
        reference=reference,
        property_type=Property.PropertyType.APARTMENT,
        transaction_type=Property.TransactionType.SALE,
        price="15000000",
        address="12 rue Didouche Mourad",
        city="Alger",
    )


def make_client(agency_id, name="Nadia Benali", email="nadia@example.dz"):
    return Client.objects.create(
        agency_id=agency_id,
        name=name,
        email=email,
        phone="0550000000",
        client_type=Client.ClientType.BUYER,
        created_by_id=uuid.uuid4(),
    )


# ---------------------------------------------------------------------------
# Modèles
# ---------------------------------------------------------------------------


def test_models_defaults_and_strings():
    client = Client.objects.create(
        agency_id=AGENCY_A,
        name="Nadia",
        email="nadia@example.dz",
        phone="0550000000",
        client_type=Client.ClientType.BUYER,
        created_by_id=uuid.uuid4(),
    )
    assert client.commercial_status == Client.CommercialStatus.PENDING
    assert client.follow_up_status == Client.FollowUpStatus.NEW
    assert str(client) == "Nadia (Acheteur)"

    profile = SearchProfile.objects.create(
        agency_id=AGENCY_A,
        client=client,
        transaction_type=Property.TransactionType.SALE,
        property_type=Property.PropertyType.APARTMENT,
        city="Alger",
        budget="10000000",
        surface_min="80",
        rooms_min=3,
    )
    assert str(profile) == "Nadia - Appartement (Alger)"

    visit = Visit.objects.create(
        agency_id=AGENCY_A,
        client=client,
        created_by_id=uuid.uuid4(),
        scheduled_date=date(2026, 12, 20),
        scheduled_time=datetime_time(10, 30),
    )
    assert visit.status == Visit.Status.PENDING
    assert visit.property is None
    assert str(visit) == "Nadia - 2026-12-20 10:30:00"


# ---------------------------------------------------------------------------
# Clients
# ---------------------------------------------------------------------------


def test_client_agency_and_creator_come_from_token():
    manager, manager_id = auth(AGENCY_A)
    resp = manager.post(
        CLIENTS,
        client_body(
            agency_id=AGENCY_B,
            created_by_id=str(uuid.uuid4()),
        ),
        format="json",
    )
    assert resp.status_code == 201
    assert resp.json()["agency_id"] == AGENCY_A
    assert resp.json()["created_by_id"] == manager_id
    assert resp.json()["client_type"] == "acheteur"


def test_client_crud_manager():
    manager, _ = auth(AGENCY_A)
    created = manager.post(CLIENTS, client_body(), format="json")
    assert created.status_code == 201
    client_id = created.json()["id"]

    listing = manager.get(CLIENTS)
    assert listing.status_code == 200
    assert [row["id"] for row in listing.json()] == [client_id]

    updated = manager.patch(
        f"{CLIENTS}{client_id}/",
        {"commercial_status": "Satisfait", "follow_up_status": "Converti"},
        format="json",
    )
    assert updated.status_code == 200
    assert updated.json()["commercial_status"] == "Satisfait"
    assert updated.json()["follow_up_status"] == "Converti"

    assert manager.delete(f"{CLIENTS}{client_id}/").status_code == 204
    assert Client.objects.count() == 0


def test_client_list_is_isolated_between_agencies():
    manager_a, _ = auth(AGENCY_A)
    manager_b, _ = auth(AGENCY_B)
    manager_a.post(CLIENTS, client_body(name="Client A"), format="json")
    manager_b.post(
        CLIENTS, client_body(name="Client B", email="b@example.dz"), format="json"
    )

    rows = manager_a.get(CLIENTS).json()
    assert [row["name"] for row in rows] == ["Client A"]


def test_cross_agency_client_is_hidden_and_immutable():
    manager_a, _ = auth(AGENCY_A)
    manager_b, _ = auth(AGENCY_B)
    created = manager_b.post(
        CLIENTS, client_body(name="Client B", email="b@example.dz"), format="json"
    )
    detail = f"{CLIENTS}{created.json()['id']}/"

    assert manager_a.get(detail).status_code == 404
    assert manager_a.patch(detail, {"notes": "pirate"}, format="json").status_code == 404
    assert manager_a.delete(detail).status_code == 404
    assert manager_b.get(detail).json()["notes"] == ""


def test_agent_can_read_clients_and_update_follow_up_only():
    manager, _ = auth(AGENCY_A)
    created = manager.post(CLIENTS, client_body(), format="json")
    detail = f"{CLIENTS}{created.json()['id']}/"

    agent, _ = auth(AGENCY_A, role="agent")
    assert agent.get(CLIENTS).status_code == 200
    assert agent.get(detail).status_code == 200

    updated = agent.patch(
        detail,
        {"follow_up_status": "En cours", "notes": "Client rappelé"},
        format="json",
    )
    assert updated.status_code == 200
    assert updated.json()["follow_up_status"] == "En cours"
    assert updated.json()["notes"] == "Client rappelé"

    assert (
        agent.patch(detail, {"commercial_status": "Satisfait"}, format="json").status_code
        == 400
    )
    assert agent.post(CLIENTS, client_body(), format="json").status_code == 403
    assert agent.delete(detail).status_code == 403


def test_client_validation_rejects_unknown_values_and_empty_fields():
    manager, _ = auth(AGENCY_A)
    invalid_bodies = [
        client_body(client_type="buyer"),
        client_body(commercial_status="Nouveau"),
        client_body(follow_up_status="En attente"),
        client_body(name="   "),
        client_body(email="pas-un-email"),
        client_body(phone="   "),
    ]
    for invalid in invalid_bodies:
        assert manager.post(CLIENTS, invalid, format="json").status_code == 400


# ---------------------------------------------------------------------------
# Profils de recherche
# ---------------------------------------------------------------------------


def test_search_profile_crud_manager():
    manager, _ = auth(AGENCY_A)
    client = make_client(AGENCY_A)

    created = manager.post(
        SEARCH_PROFILES, search_body(str(client.id)), format="json"
    )
    assert created.status_code == 201
    assert created.json()["agency_id"] == AGENCY_A
    assert created.json()["client_name"] == "Nadia Benali"

    profile_id = created.json()["id"]
    assert manager.get(SEARCH_PROFILES).status_code == 200

    updated = manager.patch(
        f"{SEARCH_PROFILES}{profile_id}/", {"budget": "12000000"}, format="json"
    )
    assert updated.status_code == 200

    assert manager.delete(f"{SEARCH_PROFILES}{profile_id}/").status_code == 204
    assert SearchProfile.objects.count() == 0


def test_search_profile_agent_is_read_only():
    manager, _ = auth(AGENCY_A)
    client = make_client(AGENCY_A)
    created = manager.post(
        SEARCH_PROFILES, search_body(str(client.id)), format="json"
    ).json()
    detail = f"{SEARCH_PROFILES}{created['id']}/"

    agent, _ = auth(AGENCY_A, role="agent")
    assert agent.get(SEARCH_PROFILES).status_code == 200
    assert agent.get(detail).status_code == 200
    assert (
        agent.post(SEARCH_PROFILES, search_body(str(client.id)), format="json").status_code
        == 403
    )
    assert agent.patch(detail, {"budget": "1"}, format="json").status_code == 403
    assert agent.delete(detail).status_code == 403


def test_search_profile_cross_agency_client_is_rejected():
    manager_a, _ = auth(AGENCY_A)
    client_b = make_client(AGENCY_B, name="Client B", email="b@example.dz")

    resp = manager_a.post(
        SEARCH_PROFILES, search_body(str(client_b.id)), format="json"
    )
    assert resp.status_code == 400


def test_search_profile_validation():
    manager, _ = auth(AGENCY_A)
    client = make_client(AGENCY_A)

    invalid_bodies = [
        search_body(str(client.id), budget="0"),
        search_body(str(client.id), surface_min="0"),
        search_body(str(client.id), rooms_min=0),
        search_body(str(client.id), transaction_type="buy"),
        search_body(str(client.id), property_type="castle"),
        search_body(str(client.id), city="   "),
    ]
    for invalid in invalid_bodies:
        assert manager.post(SEARCH_PROFILES, invalid, format="json").status_code == 400


# ---------------------------------------------------------------------------
# Visites
# ---------------------------------------------------------------------------


def test_agent_creates_visit_and_manager_sees_it():
    client = make_client(AGENCY_A)
    prop = make_property(AGENCY_A)
    agent, agent_id = auth(AGENCY_A, role="agent")
    manager, _ = auth(AGENCY_A)

    created = agent.post(
        VISITS, visit_body(str(client.id), str(prop.id)), format="json"
    )
    assert created.status_code == 201
    data = created.json()
    assert data["agency_id"] == AGENCY_A
    assert data["created_by_id"] == agent_id
    assert data["status"] == "À confirmer"
    assert data["client_name"] == "Nadia Benali"
    assert data["property_reference"] == "PROP-1"

    visit_id = data["id"]
    detail = f"{VISITS}{visit_id}/"
    assert any(row["id"] == visit_id for row in manager.get(VISITS).json())

    confirmed = manager.patch(
        detail, {"status": "Confirmée"}, format="json"
    )
    assert confirmed.status_code == 200
    assert confirmed.json()["status"] == "Confirmée"

    noted = agent.patch(detail, {"notes": "Client prévenu"}, format="json")
    assert noted.status_code == 200
    assert noted.json()["notes"] == "Client prévenu"

    assert manager.delete(detail).status_code == 204
    assert Visit.objects.count() == 0


def test_visit_without_property_is_allowed():
    client = make_client(AGENCY_A)
    manager, _ = auth(AGENCY_A)
    resp = manager.post(VISITS, visit_body(str(client.id)), format="json")
    assert resp.status_code == 201
    assert resp.json()["property"] is None
    assert resp.json()["property_reference"] is None


def test_visit_cross_agency_relations_are_rejected():
    manager_a, _ = auth(AGENCY_A)
    client_a = make_client(AGENCY_A)
    client_b = make_client(AGENCY_B, name="Client B", email="b@example.dz")
    prop_b = make_property(AGENCY_B, reference="B-1")

    assert (
        manager_a.post(
            VISITS, visit_body(str(client_b.id), str(prop_b.id)), format="json"
        ).status_code
        == 400
    )
    assert (
        manager_a.post(
            VISITS, visit_body(str(client_a.id), str(prop_b.id)), format="json"
        ).status_code
        == 400
    )


def test_visit_list_is_isolated_between_agencies():
    client_a = make_client(AGENCY_A)
    client_b = make_client(AGENCY_B, name="Client B", email="b@example.dz")
    manager_a, _ = auth(AGENCY_A)
    manager_b, _ = auth(AGENCY_B)

    manager_a.post(VISITS, visit_body(str(client_a.id)), format="json")
    created_b = manager_b.post(
        VISITS, visit_body(str(client_b.id)), format="json"
    )
    detail_b = f"{VISITS}{created_b.json()['id']}/"

    assert len(manager_a.get(VISITS).json()) == 1
    assert len(manager_b.get(VISITS).json()) == 1
    assert manager_a.get(detail_b).status_code == 404
    assert manager_a.patch(detail_b, {"notes": "pirate"}, format="json").status_code == 404
    assert manager_a.delete(detail_b).status_code == 404


def test_visit_status_transitions_are_enforced():
    client = make_client(AGENCY_A)
    manager, _ = auth(AGENCY_A)
    created = manager.post(VISITS, visit_body(str(client.id)), format="json").json()
    detail = f"{VISITS}{created['id']}/"

    assert (
        manager.patch(detail, {"status": "Terminée"}, format="json").status_code == 400
    )
    assert (
        manager.patch(detail, {"status": "Confirmée"}, format="json").status_code == 200
    )
    assert (
        manager.patch(detail, {"status": "Terminée"}, format="json").status_code == 200
    )
    assert (
        manager.patch(detail, {"status": "Confirmée"}, format="json").status_code == 400
    )
    assert (
        manager.patch(detail, {"status": "Annulée"}, format="json").status_code == 400
    )


def test_visit_validation():
    client = make_client(AGENCY_A)
    manager, _ = auth(AGENCY_A)

    invalid_bodies = [
        visit_body(str(client.id), duration_minutes=0),
        visit_body(str(client.id), visit_type="Autre"),
        visit_body(str(client.id), status="En cours"),
    ]
    for invalid in invalid_bodies:
        assert manager.post(VISITS, invalid, format="json").status_code == 400

    missing_date = visit_body(str(client.id))
    del missing_date["scheduled_date"]
    assert manager.post(VISITS, missing_date, format="json").status_code == 400

    missing_time = visit_body(str(client.id))
    del missing_time["scheduled_time"]
    assert manager.post(VISITS, missing_time, format="json").status_code == 400


def test_visit_same_agent_same_slot_is_rejected():
    client = make_client(AGENCY_A)
    agent, _ = auth(AGENCY_A, role="agent")

    created = agent.post(VISITS, visit_body(str(client.id)), format="json")
    assert created.status_code == 201
    detail = f"{VISITS}{created.json()['id']}/"

    conflict = agent.post(VISITS, visit_body(str(client.id)), format="json")
    assert conflict.status_code == 400
    assert "Conflit d'horaire" in conflict.json()["non_field_errors"][0]

    assert (
        agent.patch(detail, {"status": "Confirmée"}, format="json").status_code == 200
    )
    conflict_confirmed = agent.post(
        VISITS, visit_body(str(client.id)), format="json"
    )
    assert conflict_confirmed.status_code == 400


def test_visit_same_agent_different_time_is_allowed():
    client = make_client(AGENCY_A)
    agent, _ = auth(AGENCY_A, role="agent")

    first = agent.post(VISITS, visit_body(str(client.id)), format="json")
    second = agent.post(
        VISITS,
        visit_body(str(client.id), scheduled_time="11:30"),
        format="json",
    )
    assert first.status_code == 201
    assert second.status_code == 201


def test_visit_different_agent_same_slot_is_allowed():
    client = make_client(AGENCY_A)
    agent_one, _ = auth(AGENCY_A, role="agent")
    agent_two, _ = auth(AGENCY_A, role="agent")

    first = agent_one.post(VISITS, visit_body(str(client.id)), format="json")
    second = agent_two.post(VISITS, visit_body(str(client.id)), format="json")
    assert first.status_code == 201
    assert second.status_code == 201


def test_visit_different_agency_same_agent_and_slot_is_allowed():
    client_a = make_client(AGENCY_A)
    client_b = make_client(AGENCY_B, name="Client B", email="b@example.dz")
    agent_a, shared_user_id = auth(AGENCY_A, role="agent")
    agent_b, _ = auth(AGENCY_B, role="agent", user_id=shared_user_id)

    first = agent_a.post(VISITS, visit_body(str(client_a.id)), format="json")
    second = agent_b.post(VISITS, visit_body(str(client_b.id)), format="json")
    assert first.status_code == 201
    assert second.status_code == 201


def test_visit_cancelled_or_completed_does_not_block_new_visit():
    client = make_client(AGENCY_A)
    agent, _ = auth(AGENCY_A, role="agent")

    cancelled_visit = agent.post(VISITS, visit_body(str(client.id)), format="json")
    assert cancelled_visit.status_code == 201
    cancelled_detail = f"{VISITS}{cancelled_visit.json()['id']}/"
    assert (
        agent.patch(cancelled_detail, {"status": "Annulée"}, format="json").status_code
        == 200
    )

    completed_visit = agent.post(VISITS, visit_body(str(client.id)), format="json")
    assert completed_visit.status_code == 201
    completed_detail = f"{VISITS}{completed_visit.json()['id']}/"
    assert (
        agent.patch(
            completed_detail, {"status": "Confirmée"}, format="json"
        ).status_code
        == 200
    )
    assert (
        agent.patch(
            completed_detail, {"status": "Terminée"}, format="json"
        ).status_code
        == 200
    )

    new_visit = agent.post(VISITS, visit_body(str(client.id)), format="json")
    assert new_visit.status_code == 201


def test_visit_update_without_changing_slot_is_allowed():
    client = make_client(AGENCY_A)
    agent, _ = auth(AGENCY_A, role="agent")
    created = agent.post(VISITS, visit_body(str(client.id)), format="json").json()
    detail = f"{VISITS}{created['id']}/"

    updated = agent.patch(
        detail,
        {
            "scheduled_date": "2026-12-20",
            "scheduled_time": "10:30",
            "notes": "Client prévenu",
        },
        format="json",
    )
    assert updated.status_code == 200
    assert updated.json()["notes"] == "Client prévenu"


def test_visit_update_to_occupied_slot_is_rejected():
    client = make_client(AGENCY_A)
    agent, _ = auth(AGENCY_A, role="agent")
    first = agent.post(VISITS, visit_body(str(client.id)), format="json")
    second = agent.post(
        VISITS,
        visit_body(str(client.id), scheduled_time="11:30"),
        format="json",
    )
    assert first.status_code == 201
    assert second.status_code == 201

    detail = f"{VISITS}{second.json()['id']}/"
    conflict = agent.patch(detail, {"scheduled_time": "10:30"}, format="json")
    assert conflict.status_code == 400
    assert "Conflit d'horaire" in conflict.json()["non_field_errors"][0]


def test_deleting_client_cascades_profiles_and_visits_only():
    client = make_client(AGENCY_A)
    prop = make_property(AGENCY_A)
    SearchProfile.objects.create(
        agency_id=AGENCY_A,
        client=client,
        transaction_type=Property.TransactionType.SALE,
        property_type=Property.PropertyType.APARTMENT,
        city="Alger",
        budget="10000000",
    )
    Visit.objects.create(
        agency_id=AGENCY_A,
        client=client,
        property=prop,
        created_by_id=uuid.uuid4(),
        scheduled_date=date(2026, 12, 20),
        scheduled_time=datetime_time(10, 30),
    )

    manager, _ = auth(AGENCY_A)
    assert manager.delete(f"{CLIENTS}{client.id}/").status_code == 204
    assert SearchProfile.objects.count() == 0
    assert Visit.objects.count() == 0
    assert Property.objects.filter(pk=prop.pk).exists()


# ---------------------------------------------------------------------------
# Authentification et rôles
# ---------------------------------------------------------------------------


def test_crm_requires_a_token():
    assert APIClient().get(CLIENTS).status_code == 401
    assert APIClient().get(SEARCH_PROFILES).status_code == 401
    assert APIClient().get(VISITS).status_code == 401


def test_super_admin_has_no_crm_access():
    super_admin, _ = auth(None, role="super_admin")
    assert super_admin.get(CLIENTS).status_code == 403
    assert super_admin.get(SEARCH_PROFILES).status_code == 403
    assert super_admin.get(VISITS).status_code == 403
