import uuid
import json
import pytest
import io

from types import SimpleNamespace
from unittest import mock
from PIL import Image

from django.core.files.uploadedfile import SimpleUploadedFile
from django.conf import settings
from rest_framework.test import APIClient

from .events import publish_event
from .plans import IdentityUnavailable, get_max_properties
from .models import PropertyMedia

from django.core.management import call_command
from django.core.management.base import CommandError

pytestmark = pytest.mark.django_db

URL = "/api/v1/properties/"
AGENCY_A = str(uuid.uuid4())
AGENCY_B = str(uuid.uuid4())


def make_client(agency_id, role="manager"):
    """Client authentifié par un jeton RS256 fabriqué comme le ferait identity."""
    from .tests_auth_support import issue_token

    token = issue_token(agency_id=agency_id, role=role)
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


def test_hs256_token_is_rejected():
    import jwt
    import time

    payload = {
        "token_type": "access",
        "exp": int(time.time()) + 300,
        "user_id": str(uuid.uuid4()),
        "role": "manager",
        "agency_id": AGENCY_A,
    }
    token = jwt.encode(payload, "shared-hs256-secret", algorithm="HS256")
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    assert client.get(URL).status_code == 401


def test_refresh_token_is_rejected():
    from .tests_auth_support import issue_token

    token = issue_token(agency_id=AGENCY_A, token_type="refresh")
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    assert client.get(URL).status_code == 401


def test_token_signed_with_another_key_is_rejected():
    from .tests_auth_support import generate_key_pair, issue_token

    other_private_key, _ = generate_key_pair()
    token = issue_token(
        agency_id=AGENCY_A,
        private_key=other_private_key,
    )
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    assert client.get(URL).status_code == 401


def test_shared_user_exposes_the_property_contract():
    from rest_framework.test import APIRequestFactory

    from shared.authentication import JWTAuthentication

    from .tests_auth_support import issue_token

    user_id = uuid.uuid4()
    token = issue_token(agency_id=AGENCY_A, role="agent", user_id=user_id)

    request = APIRequestFactory().get(
        "/",
        HTTP_AUTHORIZATION=f"Bearer {token}",
    )
    user, _ = JWTAuthentication().authenticate(request)

    assert user.id == user_id
    assert user.pk == user_id
    assert user.role == "agent"
    assert str(user.agency_id) == AGENCY_A
    assert user.is_authenticated is True
    assert user.is_active is True


def test_super_admin_has_no_access():
    assert make_client(None, role="super_admin").get(URL).status_code == 403


def test_admin_can_create_property():
    resp = make_client(AGENCY_A, role="admin").post(URL, body(), format="json")
    assert resp.status_code == 201


def test_agent_can_read_but_cannot_modify_properties():
    manager = make_client(AGENCY_A)
    created = manager.post(URL, body(), format="json")
    detail_url = f"{URL}{created.json()['id']}/"

    agent = make_client(AGENCY_A, role="agent")
    assert agent.get(URL).status_code == 200
    assert agent.get(detail_url).status_code == 200
    assert (
        agent.post(URL, body(reference="A-2"), format="json").status_code == 403
    )
    assert (
        agent.patch(detail_url, {"city": "Oran"}, format="json").status_code == 403
    )
    assert agent.post(f"{detail_url}archive/").status_code == 403
    assert manager.get(detail_url).json()["city"] == "Alger"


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



def test_create_publishes_property_created():
    with mock.patch("properties.views.publish_event") as publish:
        resp = make_client(AGENCY_A).post(URL, body(), format="json")
    assert resp.status_code == 201
    publish.assert_called_once()
    routing_key, prop = publish.call_args[0]
    assert routing_key == "property.created"
    assert str(prop.id) == resp.json()["id"]
    assert str(prop.agency_id) == AGENCY_A

def test_update_publishes_property_updated():
    created = make_client(AGENCY_A).post(URL, body(), format="json")
    with mock.patch("properties.views.publish_event") as publish:
        resp = make_client(AGENCY_A).patch(
            f"{URL}{created.json()['id']}/", {"city": "Oran"}, format="json"
        )
    assert resp.status_code == 200
    assert publish.call_args[0][0] == "property.updated"


def test_archive_publishes_property_updated():
    created = make_client(AGENCY_A).post(URL, body(), format="json")
    with mock.patch("properties.views.publish_event") as publish:
        resp = make_client(AGENCY_A).post(f"{URL}{created.json()['id']}/archive/")
    assert resp.status_code == 200
    assert publish.call_args[0][0] == "property.updated"

def test_message_content(settings):
    settings.RABBITMQ_ENABLED = True
    prop = SimpleNamespace(id=uuid.uuid4(), agency_id=uuid.uuid4())
    with mock.patch("properties.events.pika.BlockingConnection") as connection:
        assert publish_event("property.created", prop) is True
    channel = connection.return_value.channel.return_value
    sent = channel.basic_publish.call_args.kwargs
    assert sent["exchange"] == "immo.events"
    assert sent["routing_key"] == "property.created"
    message = json.loads(sent["body"])
    assert message["agency_id"] == str(prop.agency_id)
    assert message["property_id"] == str(prop.id)
    assert "event_id" in message

def test_disabled_rabbitmq_sends_nothing(settings):
    settings.RABBITMQ_ENABLED = False
    prop = SimpleNamespace(id=uuid.uuid4(), agency_id=uuid.uuid4())
    assert publish_event("property.created", prop) is False

def test_unreachable_broker_does_not_raise(settings):
    settings.RABBITMQ_ENABLED = True
    settings.RABBITMQ_URL = "amqp://guest:guest@127.0.0.1:1/%2F"  # personne n'écoute
    prop = SimpleNamespace(id=uuid.uuid4(), agency_id=uuid.uuid4())
    assert publish_event("property.created", prop) is False


def test_creation_works_when_broker_is_down(settings):
    settings.RABBITMQ_ENABLED = True
    settings.RABBITMQ_URL = "amqp://guest:guest@127.0.0.1:1/%2F"
    resp = make_client(AGENCY_A).post(URL, body(), format="json")
    assert resp.status_code == 201



@pytest.fixture(autouse=True)
def plan_limit():
    """Par défaut, aucun appel réseau vers identity : limite très large."""
    with mock.patch("properties.views.get_max_properties", return_value=1000) as patched:
        yield patched


def test_property_limit_blocks_creation_and_archiving_frees_a_slot(plan_limit):
    plan_limit.return_value = 2
    client = make_client(AGENCY_A)
    first = client.post(URL, body(reference="A-1"), format="json")
    assert first.status_code == 201
    assert client.post(URL, body(reference="A-2"), format="json").status_code == 201
    assert client.post(URL, body(reference="A-3"), format="json").status_code == 400
    client.post(f"{URL}{first.json()['id']}/archive/")
    assert client.post(URL, body(reference="A-3"), format="json").status_code == 201


def test_property_limit_is_counted_per_agency(plan_limit):
    plan_limit.return_value = 1
    assert make_client(AGENCY_A).post(URL, body(reference="A-1"), format="json").status_code == 201
    assert make_client(AGENCY_B).post(URL, body(reference="B-1"), format="json").status_code == 201


def test_creation_returns_503_ehen_identity_is_down(plan_limit):
    plan_limit.side_effect = IdentityUnavailable()
    resp = make_client(AGENCY_A).post(URL, body(), format="json")
    assert resp.status_code == 503


def test_limit_is_read_from_identity_with_the_user_token():
    fake = mock.Mock()
    fake.json.return_value = {"plan": {"max_properties": 42}}
    request = SimpleNamespace(META={"HTTP_AUTHORIZATION": "Bearer abc"})
    with mock.patch("properties.plans.requests.get", return_value=fake) as get:
        assert get_max_properties(request) == 42
    assert get.call_args.kwargs["headers"]["Authorization"] == "Bearer abc"
    assert get.call_args.kwargs["timeout"] == 3


def test_unreachable_identity_raises_a_clear_error(settings):
    settings.IDENTITY_URL = "http://127.0.0.1:1"  # personne n'écoute
    request = SimpleNamespace(META={"HTTP_AUTHORIZATION": "Bearer abc"})
    with pytest.raises(IdentityUnavailable):
        get_max_properties(request)



@pytest.fixture(autouse=True)
def media_root(settings, tmp_path):
    """Les photos des tests vont dans un dossier temporaire."""
    settings.MEDIA_ROOT = tmp_path


def make_image(name="photo.png", fmt="PNG", content_type="image/png"):
    buffer = io.BytesIO()
    Image.new("RGB", (20, 20), "red").save(buffer, fmt)
    return SimpleUploadedFile(name, buffer.getvalue(), content_type=content_type)


def photos_url(property_id):
    return f"{URL}{property_id}/photos/"


def create_property(client, reference="A-1"):
    return client.post(URL, body(reference=reference), format="json").json()


def upload(client, property_id, image=None):
    return client.post(
        photos_url(property_id), {"file": image or make_image()}, format="multipart"
    )


def test_upload_photo_renames_file_and_counts_it():
    client = make_client(AGENCY_A)
    prop = create_property(client)
    assert prop["photo_count"] == 0
    resp = upload(client, prop["id"])
    assert resp.status_code == 201
    assert resp.json()["file"].endswith(".png")
    assert "photo.png" not in resp.json()["file"]
    assert client.get(f"{URL}{prop['id']}/").json()["photo_count"] == 1
    assert len(client.get(photos_url(prop["id"])).json()) == 1


def test_fake_image_is_rejected():
    client = make_client(AGENCY_A)
    prop = create_property(client)
    fake = SimpleUploadedFile("evil.png", b"ceci n'est pas une image", content_type="image/png")
    assert upload(client, prop["id"], fake).status_code == 400


def test_unsupported_format_is_rejected():
    client = make_client(AGENCY_A)
    prop = create_property(client)
    gif = make_image("a.gif", "GIF", "image/gif")
    assert upload(client, prop["id"], gif).status_code == 400


def test_too_big_photo_is_rejected(settings):
    settings.MAX_PHOTO_SIZE = 10
    client = make_client(AGENCY_A)
    prop = create_property(client)
    assert upload(client, prop["id"]).status_code == 400


def test_photo_limit_per_property(settings):
    settings.MAX_PHOTOS_PER_PROPERTY = 1
    client = make_client(AGENCY_A)
    prop = create_property(client)
    assert upload(client, prop["id"]).status_code == 201
    assert upload(client, prop["id"]).status_code == 400


def test_delete_photo():
    client = make_client(AGENCY_A)
    prop = create_property(client)
    photo = upload(client, prop["id"]).json()
    resp = client.delete(f"{photos_url(prop['id'])}{photo['id']}/")
    assert resp.status_code == 204
    assert client.get(photos_url(prop["id"])).json() == []
    assert client.get(f"{URL}{prop['id']}/").json()["photo_count"] == 0


def test_admin_can_upload_and_delete_photo():
    admin = make_client(AGENCY_A, role="admin")
    prop = create_property(admin)

    photo = upload(admin, prop["id"])
    assert photo.status_code == 201

    deleted = admin.delete(f"{photos_url(prop['id'])}{photo.json()['id']}/")
    assert deleted.status_code == 204
    assert admin.get(photos_url(prop["id"])).json() == []


def test_manager_can_upload_and_delete_photo():
    manager = make_client(AGENCY_A, role="manager")
    prop = create_property(manager)

    photo = upload(manager, prop["id"])
    assert photo.status_code == 201

    deleted = manager.delete(f"{photos_url(prop['id'])}{photo.json()['id']}/")
    assert deleted.status_code == 204
    assert manager.get(photos_url(prop["id"])).json() == []


def test_agent_can_view_but_cannot_upload_or_delete_photo():
    manager = make_client(AGENCY_A)
    prop = create_property(manager)
    photo = upload(manager, prop["id"]).json()
    agent = make_client(AGENCY_A, role="agent")

    listing = agent.get(photos_url(prop["id"]))
    assert listing.status_code == 200
    assert [row["id"] for row in listing.json()] == [photo["id"]]

    assert upload(agent, prop["id"]).status_code == 403
    assert (
        agent.delete(f"{photos_url(prop['id'])}{photo['id']}/").status_code == 403
    )
    assert manager.get(photos_url(prop["id"])).json()[0]["id"] == photo["id"]


def test_photos_of_other_agency_are_hidden():
    prop = create_property(make_client(AGENCY_B), "B-1")
    photo = upload(make_client(AGENCY_B), prop["id"]).json()
    client = make_client(AGENCY_A)
    assert client.get(photos_url(prop["id"])).status_code == 404
    assert upload(client, prop["id"]).status_code == 404
    assert client.delete(f"{photos_url(prop['id'])}{photo['id']}/").status_code == 404
    assert PropertyMedia.objects.count() == 1


def test_photos_require_a_token():
    assert APIClient().get(photos_url(uuid.uuid4())).status_code == 401


def test_health_is_public_and_reports_ok():
    resp = APIClient().get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"
    assert resp.json()["service"] == "property-service"


def test_health_returns_503_when_database_is_down():
    with mock.patch("config.health.connection") as connection:
        connection.cursor.side_effect = Exception("base indisponible")
        resp = APIClient().get("/health")
    assert resp.status_code == 503
    assert resp.json()["status"] == "error"


def test_consul_register_sends_the_health_check(settings):
    settings.SERVICE_ADDRESS = "10.0.0.6"
    settings.SERVICE_PORT = 8001
    with mock.patch("properties.management.commands.consul_register.requests.put") as put:
        call_command("consul_register")
    assert put.call_args.args[0].endswith("/v1/agent/service/register")
    payload = put.call_args.kwargs["json"]
    assert payload["Name"] == "property-service"
    assert payload["Check"]["HTTP"] == "http://10.0.0.6:8001/health"


def test_consul_down_gives_a_clear_error(settings):
    settings.CONSUL_URL = "http://127.0.0.1:1"  # personne n'écoute
    with pytest.raises(CommandError):
        call_command("consul_register")

