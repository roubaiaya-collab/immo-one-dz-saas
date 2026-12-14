
from types import SimpleNamespace

import pytest
from rest_framework.test import APIClient

from datetime import timedelta
from django.utils import timezone
from django.core.management import call_command
from django.core.management.base import CommandError

from .models import Agency, User, Payment, Plan, Subscription

from unittest import mock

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



@pytest.fixture
def plans(db):
    starter = Plan.objects.create(
        code="starter", name="Starter", price=5000, max_agents=3, max_properties=20
    )
    pro = Plan.objects.create(
        code="pro", name="Pro", price=15000, max_agents=10, max_properties=200
    )
    return SimpleNamespace(starter=starter, pro=pro)


def new_employee(username="nouveau"):
    return {
        "username": username,
        "email": f"{username}@test.dz",
        "password": PASSWORD,
        "role": "agent",
    }


def pay(client, plan_code, result):
    created = client.post("/api/v1/payments/", {"plan": plan_code}, format="json")
    assert created.status_code == 201
    return client.post(
        f"/api/v1/payments/{created.json()['id']}/simulate/",
        {"result": result},
        format="json",
    )


def test_plans_are_listed_by_price(world, plans):
    resp = client_for(world.admin_a).get("/api/v1/plans/")
    assert resp.status_code == 200
    assert [p["code"] for p in resp.json()] == ["starter", "pro"]


def test_successful_payment_activates_the_plan(world, plans):
    client = client_for(world.admin_a)
    resp = pay(client, "pro", "success")
    assert resp.status_code == 200
    assert resp.json()["status"] == "paid"
    assert resp.json()["invoice_number"].startswith("FAC-")
    sub = client.get("/api/v1/subscription/").json()
    assert sub["subscribed"] is True
    assert sub["plan"]["code"] == "pro"


def test_failed_payment_does_not_activate_the_plan(world, plans):
    client = client_for(world.admin_a)
    resp = pay(client, "pro", "failure")
    assert resp.json()["status"] == "failed"
    sub = client.get("/api/v1/subscription/").json()
    assert sub["subscribed"] is False
    assert sub["plan"]["code"] == "starter"


def test_payment_cannot_be_settled_twice(world, plans):
    client = client_for(world.admin_a)
    created = client.post("/api/v1/payments/", {"plan": "pro"}, format="json")
    url = f"/api/v1/payments/{created.json()['id']}/simulate/"
    assert client.post(url, {"result": "success"}, format="json").status_code == 200
    assert client.post(url, {"result": "success"}, format="json").status_code == 400


def test_only_agency_admin_can_pay(world, plans):
    for user in (world.manager_a, world.agent_a, world.super_admin):
        resp = client_for(user).post("/api/v1/payments/", {"plan": "pro"}, format="json")
        assert resp.status_code == 403


def test_payment_of_other_agency_is_404(world, plans):
    created = client_for(world.admin_b).post(
        "/api/v1/payments/", {"plan": "pro"}, format="json"
    )
    url = f"/api/v1/payments/{created.json()['id']}/"
    client = client_for(world.admin_a)
    assert client.get(url).status_code == 404
    assert client.post(f"{url}simulate/", {"result": "success"}, format="json").status_code == 404
    assert Payment.objects.get(pk=created.json()["id"]).status == "pending"


def test_cannot_pick_plan_smaller_than_current_staff(world, plans):
    Plan.objects.create(
        code="tiny", name="Tiny", price=1000, max_agents=2, max_properties=5
    )
    resp = client_for(world.admin_a).post(
        "/api/v1/payments/", {"plan": "tiny"}, format="json"
    )
    assert resp.status_code == 400


def test_employee_limit_follows_the_plan(world, plans):
    client = client_for(world.admin_a)
    # Starter autorise 3 agents : l'agence A en a déjà 3 actifs.
    assert client.post(URL, new_employee("un"), format="json").status_code == 400
    now = timezone.now()
    Subscription.objects.create(
        agency=world.agency_a,
        plan=plans.pro,
        started_at=now,
        ends_at=now + timedelta(days=30),
    )
    assert client.post(URL, new_employee("un"), format="json").status_code == 201


def test_expired_subscription_falls_back_to_starter(world, plans):
    now = timezone.now()
    Subscription.objects.create(
        agency=world.agency_a,
        plan=plans.pro,
        started_at=now - timedelta(days=60),
        ends_at=now - timedelta(days=30),
    )
    sub = client_for(world.admin_a).get("/api/v1/subscription/").json()
    assert sub["subscribed"] is False
    assert sub["plan"]["code"] == "starter"


def test_any_agency_member_can_read_subscription(world, plans):
    for user in (world.admin_a, world.manager_a, world.agent_a):
        assert client_for(user).get("/api/v1/subscription/").status_code == 200
    assert client_for(world.super_admin).get("/api/v1/subscription/").status_code == 403


def test_health_is_public_and_reports_ok(db):
    resp = APIClient().get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"
    assert resp.json()["service"] == "identity-service"


def test_health_returns_503_when_database_is_down(db):
    with mock.patch("config.health.connection") as connection:
        connection.cursor.side_effect = Exception("base indisponible")
        resp = APIClient().get("/health")
    assert resp.status_code == 503
    assert resp.json()["status"] == "error"


def test_consul_register_sends_the_health_check(settings):
    settings.SERVICE_ADDRESS = "10.0.0.5"
    settings.SERVICE_PORT = 8000
    with mock.patch("accounts.management.commands.consul_register.requests.put") as put:
        call_command("consul_register")
    assert put.call_args.args[0].endswith("/v1/agent/service/register")
    payload = put.call_args.kwargs["json"]
    assert payload["Name"] == "identity-service"
    assert payload["Check"]["HTTP"] == "http://10.0.0.5:8000/health"



def test_consul_down_gives_a_clear_error(settings):
    settings.CONSUL_URL = "http://127.0.0.1:1"  # personne n'écoute
    with pytest.raises(CommandError):
        call_command("consul_register")


LOGIN_URL = "/api/v1/auth/login/"
ME_URL = "/api/v1/auth/me/"


def test_login_accepts_the_email_in_the_username_field(world):
    resp = APIClient().post(
        LOGIN_URL,
        {"username": "admin_a@test.dz", "password": PASSWORD},
        format="json",
    )
    assert resp.status_code == 200
    assert resp.json()["access"]
    assert resp.json()["refresh"]


def test_login_email_is_case_insensitive(world):
    resp = APIClient().post(
        LOGIN_URL,
        {"username": "ADMIN_A@TEST.DZ", "password": PASSWORD},
        format="json",
    )
    assert resp.status_code == 200


def test_login_still_accepts_the_username(world):
    resp = APIClient().post(
        LOGIN_URL,
        {"username": "admin_a", "password": PASSWORD},
        format="json",
    )
    assert resp.status_code == 200


def test_login_rejects_an_unknown_email(world):
    resp = APIClient().post(
        LOGIN_URL,
        {"username": "inconnu@test.dz", "password": PASSWORD},
        format="json",
    )
    assert resp.status_code == 401


def test_login_rejects_a_wrong_password_with_an_email(world):
    resp = APIClient().post(
        LOGIN_URL,
        {"username": "admin_a@test.dz", "password": "mauvais-mot-de-passe"},
        format="json",
    )
    assert resp.status_code == 401


def test_me_requires_authentication(world):
    assert APIClient().get(ME_URL).status_code == 401


def test_me_returns_the_authenticated_identity(world):
    login = APIClient().post(
        LOGIN_URL,
        {"username": "manager_a@test.dz", "password": PASSWORD},
        format="json",
    )
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.json()['access']}")

    resp = client.get(ME_URL)

    assert resp.status_code == 200
    body = resp.json()
    assert body["username"] == "manager_a"
    assert body["email"] == "manager_a@test.dz"
    assert body["role"] == User.Role.MANAGER
    assert body["agency"]["id"] == str(world.agency_a.id)
    assert body["agency"]["name"] == "Agence A"
    assert "password" not in body


def test_me_returns_a_null_agency_for_the_super_admin(world):
    login = APIClient().post(
        LOGIN_URL,
        {"username": "super", "password": PASSWORD},
        format="json",
    )
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.json()['access']}")
    assert client.get(ME_URL).json()["agency"] is None


def test_seed_demo_accounts_is_repeatable_and_creates_the_three_roles(
    db, monkeypatch
):
    monkeypatch.setenv("DEMO_ADMIN_PASSWORD", "Colibri-Lune-2026!")
    monkeypatch.setenv("DEMO_MANAGER_PASSWORD", "Cedre-Orage-2026!")
    monkeypatch.setenv("DEMO_AGENT_PASSWORD", "Sable-Aurore-2026!")

    call_command("seed_demo_accounts", "--non-interactive", verbosity=0)
    call_command("seed_demo_accounts", "--non-interactive", verbosity=0)

    users = User.objects.filter(agency__name="Agence Démo IMMO ONE DZ")
    assert users.count() == 3
    assert set(users.values_list("role", flat=True)) == {
        User.Role.ADMIN,
        User.Role.MANAGER,
        User.Role.AGENT,
    }
    assert all(user.is_active for user in users)

    login = APIClient().post(
        LOGIN_URL,
        {"username": "admin@demo.dz", "password": "Colibri-Lune-2026!"},
        format="json",
    )
    assert login.status_code == 200


def test_seed_demo_accounts_requires_passwords_in_non_interactive_mode(db):
    with pytest.raises(CommandError):
        call_command("seed_demo_accounts", "--non-interactive", verbosity=0)
