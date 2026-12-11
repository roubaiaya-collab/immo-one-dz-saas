from django.test import TestCase

from types import SimpleNamespace

import pytest
from rest_framework.test import APIClient

from .models import Agency, User

PASSWORD = "MotDePasse2026!"
URL = "/api/v1/employees/"


def make_user(agency, username, role):
    return User.objects.create_user(
        username=username,
        email=f"{username}@test.dz",
        password=PASSWORD,
        role=role,
        agency=agency,
    )


def client_for(user):
    client = APIClient()
    client.force_authenticate(user=user)
    return client


@pytest.fixture
def world(db):
    agency_a = Agency.objects.create(name="Agence A", status=Agency.Status.ACTIVE)
    agency_b = Agency.objects.create(name="Agence B", status=Agency.Status.ACTIVE)
    return SimpleNamespace(
        agency_a=agency_a,
        agency_b=agency_b,
        admin_a=make_user(agency_a, "admin_a", User.Role.ADMIN),
        manager_a=make_user(agency_a, "manager_a", User.Role.MANAGER),
        agent_a=make_user(agency_a, "agent_a", User.Role.AGENT),
        admin_b=make_user(agency_b, "admin_b", User.Role.ADMIN),
        agent_b=make_user(agency_b, "agent_b", User.Role.AGENT),
        super_admin=make_user(None, "super", User.Role.SUPER_ADMIN),
    )


def test_admin_creates_employee_in_own_agency(world):
    body = {
        "username": "newagent",
        "email": "newagent@test.dz",
        "password": PASSWORD,
        "role": "agent",
        "agency": str(world.agency_b.id),  # doit être ignoré
    }
    resp = client_for(world.admin_a).post(URL, body, format="json")
    assert resp.status_code == 201
    assert User.objects.get(username="newagent").agency_id == world.agency_a.id


def test_manager_can_list_but_not_create(world):
    client = client_for(world.manager_a)
    assert client.get(URL).status_code == 200
    body = {"username": "x", "email": "x@test.dz", "password": PASSWORD, "role": "agent"}
    assert client.post(URL, body, format="json").status_code == 403


def test_agent_cannot_list(world):
    assert client_for(world.agent_a).get(URL).status_code == 403


def test_unauthenticated_is_rejected(world):
    assert APIClient().get(URL).status_code == 401


def test_super_admin_has_no_access_to_employees(world):
    assert client_for(world.super_admin).get(URL).status_code == 403


def test_list_is_isolated_between_agencies(world):
    resp = client_for(world.admin_a).get(URL)
    usernames = {e["username"] for e in resp.json()}
    assert usernames == {"admin_a", "manager_a", "agent_a"}


def test_cannot_touch_employee_of_other_agency(world):
    client = client_for(world.admin_a)
    url = f"{URL}{world.agent_b.id}/"
    assert client.get(url).status_code == 404
    assert client.patch(url, {"first_name": "Hack"}, format="json").status_code == 404
    assert client.post(f"{url}deactivate/").status_code == 404
    world.agent_b.refresh_from_db()
    assert world.agent_b.is_active is True


def test_deactivated_employee_cannot_login(world):
    resp = client_for(world.admin_a).post(f"{URL}{world.agent_a.id}/deactivate/")
    assert resp.status_code == 200
    login = APIClient().post(
        "/api/v1/auth/login/",
        {"username": "agent_a", "password": PASSWORD},
        format="json",
    )
    assert login.status_code == 401


def test_admin_cannot_deactivate_himself(world):
    resp = client_for(world.admin_a).post(f"{URL}{world.admin_a.id}/deactivate/")
    assert resp.status_code == 400


def test_admin_cannot_change_own_role(world):
    resp = client_for(world.admin_a).patch(
        f"{URL}{world.admin_a.id}/", {"role": "agent"}, format="json"
    )
    assert resp.status_code == 400