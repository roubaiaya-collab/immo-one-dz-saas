
from types import SimpleNamespace

import jwt
import pytest
from rest_framework.test import APIClient

from datetime import timedelta
from django.utils import timezone
from django.core.management import call_command
from django.core.management.base import CommandError

from .models import Agency, User, Payment, Plan, Subscription
from .tests_jwt_support import TEST_PUBLIC_KEY_PEM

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


def _login_tokens(world, username="admin_a"):
    resp = APIClient().post(
        LOGIN_URL,
        {"username": username, "password": PASSWORD},
        format="json",
    )
    assert resp.status_code == 200
    return resp.json()["access"], resp.json()["refresh"]


def test_access_token_is_signed_with_rs256(world):
    access, _ = _login_tokens(world)
    assert jwt.get_unverified_header(access)["alg"] == "RS256"

    payload = jwt.decode(access, TEST_PUBLIC_KEY_PEM, algorithms=["RS256"])

    assert payload["token_type"] == "access"
    assert payload["user_id"] == str(world.admin_a.id)
    assert payload["role"] == User.Role.ADMIN
    assert payload["agency_id"] == str(world.agency_a.id)
    assert payload["exp"] - payload["iat"] == 15 * 60


def test_refresh_token_is_signed_with_rs256_and_typed_refresh(world):
    _, refresh = _login_tokens(world)
    assert jwt.get_unverified_header(refresh)["alg"] == "RS256"

    payload = jwt.decode(refresh, TEST_PUBLIC_KEY_PEM, algorithms=["RS256"])

    assert payload["token_type"] == "refresh"
    assert payload["exp"] - payload["iat"] == 24 * 60 * 60


def test_hs256_cannot_verify_an_access_token(world):
    access, _ = _login_tokens(world)

    with pytest.raises(jwt.InvalidTokenError):
        jwt.decode(
            access,
            "immo-one-dz-dev-signing-key-change-in-production-2026",
            algorithms=["HS256"],
        )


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


AGENCIES_URL = "/api/v1/agencies/"


def test_only_super_admin_can_list_agencies(world):
    for user in (world.admin_a, world.manager_a, world.agent_a):
        assert client_for(user).get(AGENCIES_URL).status_code == 403

    resp = client_for(world.super_admin).get(AGENCIES_URL)

    assert resp.status_code == 200
    assert {row["id"] for row in resp.json()} == {
        str(world.agency_a.id),
        str(world.agency_b.id),
    }

    filtered = client_for(world.super_admin).get(
        AGENCIES_URL, {"status": Agency.Status.SUSPENDED}
    )
    assert filtered.status_code == 200
    assert filtered.json() == []


def test_only_super_admin_can_approve_or_suspend_an_agency(world):
    suspend_url = f"{AGENCIES_URL}{world.agency_a.id}/suspend/"
    approve_url = f"{AGENCIES_URL}{world.agency_b.id}/approve/"

    for user in (world.admin_a, world.manager_a, world.agent_a):
        assert client_for(user).post(suspend_url).status_code == 403
        assert client_for(user).post(approve_url).status_code == 403

    client = client_for(world.super_admin)

    suspended = client.post(suspend_url)
    assert suspended.status_code == 200
    assert suspended.json()["status"] == Agency.Status.SUSPENDED
    world.agency_a.refresh_from_db()
    assert world.agency_a.status == Agency.Status.SUSPENDED

    approved = client.post(approve_url)
    assert approved.status_code == 200
    assert approved.json()["status"] == Agency.Status.ACTIVE
    world.agency_b.refresh_from_db()
    assert world.agency_b.status == Agency.Status.ACTIVE


REGISTER_URL = "/api/v1/agencies/register/"


def registration_body(**overrides):
    body = {
        "agency_name": "Agence Nouvelle",
        "agency_address": "1 rue des Oliviers, Alger",
        "agency_phone": "0551 11 11 11",
        "agency_email": "contact@agence-nouvelle.dz",
        "admin_username": "nouvelle_admin",
        "admin_email": "nouvelle.admin@test.dz",
        "admin_password": PASSWORD,
    }
    body.update(overrides)
    return body


def test_public_registration_creates_a_pending_agency_and_its_admin(world):
    response = APIClient().post(REGISTER_URL, registration_body(), format="json")

    assert response.status_code == 201
    body = response.json()
    assert body["status"] == Agency.Status.PENDING
    assert "access" not in body and "refresh" not in body

    agency = Agency.objects.get(id=body["id"])
    assert agency.status == Agency.Status.PENDING
    assert agency.name == "Agence Nouvelle"

    admin = User.objects.get(username="nouvelle_admin")
    assert admin.role == User.Role.ADMIN
    assert admin.agency_id == agency.id
    assert admin.email == "nouvelle.admin@test.dz"
    assert admin.check_password(PASSWORD)
    assert not admin.is_staff and not admin.is_superuser

    # Une agence en attente ne peut pas encore se connecter.
    pending_login = APIClient().post(
        LOGIN_URL,
        {"username": admin.email, "password": PASSWORD},
        format="json",
    )
    assert pending_login.status_code == 401

    approved = client_for(world.super_admin).post(
        f"{AGENCIES_URL}{agency.id}/approve/"
    )
    assert approved.status_code == 200
    assert approved.json()["status"] == Agency.Status.ACTIVE

    by_username = APIClient().post(
        LOGIN_URL,
        {"username": admin.username, "password": PASSWORD},
        format="json",
    )
    assert by_username.status_code == 200, by_username.json()

    active_login = APIClient().post(
        LOGIN_URL,
        {"username": admin.email, "password": PASSWORD},
        format="json",
    )
    assert active_login.status_code == 200, active_login.json()


def test_public_registration_ignores_privileged_fields(world):
    response = APIClient().post(
        REGISTER_URL,
        registration_body(
            role=User.Role.SUPER_ADMIN,
            status=Agency.Status.ACTIVE,
            is_staff=True,
            is_superuser=True,
            agency=str(world.agency_a.id),
        ),
        format="json",
    )

    assert response.status_code == 201
    assert response.json()["status"] == Agency.Status.PENDING

    admin = User.objects.get(username="nouvelle_admin")
    assert admin.role == User.Role.ADMIN
    assert admin.agency_id != world.agency_a.id
    assert admin.agency.status == Agency.Status.PENDING
    assert not admin.is_staff and not admin.is_superuser


def test_public_registration_enforces_unique_credentials(world):
    first = APIClient().post(REGISTER_URL, registration_body(), format="json")
    assert first.status_code == 201

    duplicate_username = APIClient().post(
        REGISTER_URL,
        registration_body(admin_email="autre.admin@test.dz"),
        format="json",
    )
    assert duplicate_username.status_code == 400
    assert "admin_username" in duplicate_username.json()

    duplicate_email = APIClient().post(
        REGISTER_URL,
        registration_body(admin_username="autre_admin"),
        format="json",
    )
    assert duplicate_email.status_code == 400
    assert "admin_email" in duplicate_email.json()


def test_public_registration_rejects_missing_or_invalid_fields(world):
    missing = APIClient().post(
        REGISTER_URL,
        {"agency_name": "Agence Incomplete"},
        format="json",
    )
    assert missing.status_code == 400
    body = missing.json()
    assert "admin_username" in body
    assert "admin_email" in body
    assert "admin_password" in body
    assert Agency.objects.filter(name="Agence Incomplete").exists() is False

    invalid_email = APIClient().post(
        REGISTER_URL,
        registration_body(admin_email="pas-un-email"),
        format="json",
    )
    assert invalid_email.status_code == 400
    assert "admin_email" in invalid_email.json()


def test_subscription_exposes_start_date_and_stays_agency_scoped(world, plans):
    pay(client_for(world.admin_a), "pro", "success")

    own = client_for(world.admin_a).get("/api/v1/subscription/").json()
    assert own["subscribed"] is True
    assert own["started_at"] is not None
    assert own["ends_at"] is not None

    other = client_for(world.admin_b).get("/api/v1/subscription/").json()
    assert other["subscribed"] is False
    assert other["started_at"] is None
    assert other["ends_at"] is None
    assert other["plan"]["code"] == "starter"


def test_super_admin_can_read_a_real_agency_subscription(world, plans):
    pay(client_for(world.admin_a), "pro", "success")
    url = f"{AGENCIES_URL}{world.agency_a.id}/subscription/"

    for user in (world.admin_a, world.manager_a, world.agent_a):
        assert client_for(user).get(url).status_code == 403

    resp = client_for(world.super_admin).get(url)
    assert resp.status_code == 200
    body = resp.json()
    assert body["subscribed"] is True
    assert body["plan"]["code"] == "pro"
    assert body["started_at"] and body["ends_at"]

    # Sans abonnement, aucune donnée n'est inventée.
    empty = client_for(world.super_admin).get(
        f"{AGENCIES_URL}{world.agency_b.id}/subscription/"
    )
    assert empty.status_code == 200
    assert empty.json()["subscribed"] is False
    assert empty.json()["plan"] is None