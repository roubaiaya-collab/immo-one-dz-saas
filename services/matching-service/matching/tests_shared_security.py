import tempfile
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace

import jwt
from django.core.exceptions import ImproperlyConfigured
from django.http import Http404
from django.test import SimpleTestCase, TestCase, override_settings
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied
from rest_framework.test import APIRequestFactory

from matching.models import Recommendation
from matching.tests_auth_support import (
    PRIVATE_KEY_PEM,
    PUBLIC_KEY_PEM,
    generate_key_pair,
    issue_token,
)
from shared.authentication import (
    JWTUser,
    JWTAuthentication,
    ROLE_ADMIN,
    ROLE_AGENT,
    ROLE_MANAGER,
    ROLE_SUPER_ADMIN,
    VALID_ROLES,
    decode_token,
)
from shared.permissions import (
    IsAuthenticatedWithRole,
    has_any_role,
    roles_required,
)
from shared.tenancy import (
    AgencyOwnedCreateSerializerMixin,
    AgencyScopedMixin,
    get_agency_object_or_404,
    get_request_agency_id,
    scope_to_agency,
)


def make_user(agency_id=None, role=ROLE_AGENT, user_id=None):
    return JWTUser(
        user_id=user_id or uuid.uuid4(),
        agency_id=agency_id,
        role=role,
        claims={},
    )


def future_exp():
    return datetime.now(timezone.utc) + timedelta(hours=1)


def make_request(user=None):
    return SimpleNamespace(user=user)


@override_settings(JWT_PUBLIC_KEY=PUBLIC_KEY_PEM)
class JWTDecodeTests(SimpleTestCase):

    def test_valid_token_returns_authenticated_user(self):
        user_id = uuid.uuid4()
        agency_id = uuid.uuid4()

        user = decode_token(
            issue_token(
                user_id=user_id,
                agency_id=agency_id,
                role=ROLE_MANAGER,
            )
        )

        self.assertEqual(user.user_id, user_id)
        self.assertEqual(user.agency_id, agency_id)
        self.assertEqual(user.role, ROLE_MANAGER)
        self.assertTrue(user.is_authenticated)
        self.assertTrue(user.is_active)
        self.assertFalse(user.is_anonymous)
        self.assertEqual(user.pk, user_id)

    def test_agency_claim_is_optional_at_authentication(self):
        user = decode_token(issue_token(agency_id=None))

        self.assertIsNone(user.agency_id)

    def test_all_recognized_roles_are_accepted(self):
        for role in (
            ROLE_SUPER_ADMIN,
            ROLE_ADMIN,
            ROLE_MANAGER,
            ROLE_AGENT,
        ):
            with self.subTest(role=role):
                user = decode_token(issue_token(role=role))
                self.assertEqual(user.role, role)
                self.assertIn(role, VALID_ROLES)

    def test_unrecognized_role_is_rejected(self):
        with self.assertRaises(AuthenticationFailed):
            decode_token(issue_token(role="intern"))

    def test_invalid_signature_is_rejected(self):
        other_private_key, _ = generate_key_pair()

        with self.assertRaises(AuthenticationFailed):
            decode_token(
                issue_token(private_key=other_private_key)
            )

    def test_token_signed_with_another_algorithm_is_rejected(self):
        token = jwt.encode(
            {
                "exp": future_exp(),
                "user_id": str(uuid.uuid4()),
                "agency_id": str(uuid.uuid4()),
                "role": ROLE_AGENT,
                "token_type": "access",
            },
            "not-an-rsa-key",
            algorithm="HS256",
        )

        with self.assertRaises(AuthenticationFailed):
            decode_token(token)

    def test_refresh_token_is_rejected(self):
        with self.assertRaises(AuthenticationFailed):
            decode_token(issue_token(token_type="refresh"))

    def test_token_without_token_type_is_rejected(self):
        token = jwt.encode(
            {
                "exp": future_exp(),
                "user_id": str(uuid.uuid4()),
                "agency_id": str(uuid.uuid4()),
                "role": ROLE_AGENT,
            },
            PRIVATE_KEY_PEM,
            algorithm="RS256",
        )

        with self.assertRaises(AuthenticationFailed):
            decode_token(token)

    def test_valid_future_expiration_is_accepted(self):
        user = decode_token(issue_token(expires_in=3600))

        self.assertTrue(user.is_authenticated)
        self.assertIn("exp", user.claims)

    def test_missing_exp_claim_is_rejected(self):
        with self.assertRaises(AuthenticationFailed):
            decode_token(issue_token(include_exp=False))

    def test_expired_token_is_rejected(self):
        with self.assertRaises(AuthenticationFailed) as context:
            decode_token(issue_token(expires_in=-60))

        self.assertIn("expired", str(context.exception).lower())

    def test_malformed_token_is_rejected(self):
        for token in ("", "not-a-jwt", "a.b.c", "Bearer abc"):
            with self.subTest(token=token):
                with self.assertRaises(AuthenticationFailed):
                    decode_token(token)

    def test_missing_user_id_claim_is_rejected(self):
        token = jwt.encode(
            {
                "exp": future_exp(),
                "agency_id": str(uuid.uuid4()),
                "role": ROLE_AGENT,
                "token_type": "access",
            },
            PRIVATE_KEY_PEM,
            algorithm="RS256",
        )

        with self.assertRaises(AuthenticationFailed):
            decode_token(token)

    def test_invalid_user_id_claim_is_rejected(self):
        with self.assertRaises(AuthenticationFailed):
            decode_token(issue_token(user_id="not-a-uuid"))

    def test_missing_role_claim_is_rejected(self):
        token = jwt.encode(
            {
                "exp": future_exp(),
                "user_id": str(uuid.uuid4()),
                "agency_id": str(uuid.uuid4()),
                "token_type": "access",
            },
            PRIVATE_KEY_PEM,
            algorithm="RS256",
        )

        with self.assertRaises(AuthenticationFailed):
            decode_token(token)

    def test_invalid_agency_claim_is_rejected(self):
        with self.assertRaises(AuthenticationFailed):
            decode_token(issue_token(agency_id="not-a-uuid"))

    def test_null_user_and_role_claims_are_rejected(self):
        for claims in (
            {"user_id": None, "role": ROLE_AGENT},
            {"user_id": str(uuid.uuid4()), "role": None},
        ):
            with self.subTest(claims=claims):
                token = jwt.encode(
                    {
                        "exp": future_exp(),
                        **claims,
                        "agency_id": str(uuid.uuid4()),
                        "token_type": "access",
                    },
                    PRIVATE_KEY_PEM,
                    algorithm="RS256",
                )
                with self.assertRaises(AuthenticationFailed):
                    decode_token(token)

    @override_settings(JWT_PUBLIC_KEY="", JWT_PUBLIC_KEY_PATH="")
    def test_missing_public_key_configuration_is_rejected(self):
        with self.assertRaises(ImproperlyConfigured):
            decode_token(issue_token())

    def test_public_key_can_be_loaded_from_path(self):
        with tempfile.TemporaryDirectory() as directory:
            key_path = Path(directory) / "jwt-public.pem"
            key_path.write_text(PUBLIC_KEY_PEM, encoding="utf-8")

            with override_settings(
                JWT_PUBLIC_KEY="",
                JWT_PUBLIC_KEY_PATH=str(key_path),
            ):
                user = decode_token(issue_token())

        self.assertTrue(user.is_authenticated)

    def test_relative_public_key_path_is_resolved_from_base_dir(self):
        with tempfile.TemporaryDirectory() as directory:
            key_path = Path(directory) / "jwt-public.pem"
            key_path.write_text(PUBLIC_KEY_PEM, encoding="utf-8")

            with override_settings(
                BASE_DIR=Path(directory),
                JWT_PUBLIC_KEY="",
                JWT_PUBLIC_KEY_PATH="jwt-public.pem",
            ):
                user = decode_token(issue_token())

        self.assertTrue(user.is_authenticated)

    @override_settings(JWT_PUBLIC_KEY="", JWT_PUBLIC_KEY_PATH="Z:/missing.pem")
    def test_unreadable_public_key_path_is_rejected(self):
        with self.assertRaises(ImproperlyConfigured):
            decode_token(issue_token())


@override_settings(JWT_PUBLIC_KEY=PUBLIC_KEY_PEM)
class JWTAuthenticationHeaderTests(SimpleTestCase):

    def setUp(self):
        self.factory = APIRequestFactory()
        self.authentication = JWTAuthentication()

    def test_missing_authorization_header_returns_none(self):
        request = self.factory.get("/")

        self.assertIsNone(
            self.authentication.authenticate(request)
        )

    def test_non_bearer_scheme_returns_none(self):
        request = self.factory.get(
            "/",
            HTTP_AUTHORIZATION="Basic abc",
        )

        self.assertIsNone(
            self.authentication.authenticate(request)
        )

    def test_bearer_without_token_is_rejected(self):
        request = self.factory.get(
            "/",
            HTTP_AUTHORIZATION="Bearer",
        )

        with self.assertRaises(AuthenticationFailed):
            self.authentication.authenticate(request)

    def test_valid_bearer_token_authenticates(self):
        token = issue_token()

        request = self.factory.get(
            "/",
            HTTP_AUTHORIZATION=f"Bearer {token}",
        )

        user, returned_token = self.authentication.authenticate(
            request
        )

        self.assertIsInstance(user, JWTUser)
        self.assertEqual(returned_token, token)

    def test_authenticate_header_is_bearer(self):
        self.assertEqual(
            self.authentication.authenticate_header(None),
            "Bearer",
        )


class PermissionTests(SimpleTestCase):

    def test_anonymous_access_is_denied(self):
        permission = IsAuthenticatedWithRole()
        view = SimpleNamespace(allowed_roles=None)

        self.assertFalse(
            permission.has_permission(
                make_request(SimpleNamespace(is_authenticated=False)),
                view,
            )
        )
        self.assertFalse(
            permission.has_permission(make_request(None), view)
        )

    def test_any_authenticated_role_is_allowed_without_restriction(self):
        permission = IsAuthenticatedWithRole()
        view = SimpleNamespace(allowed_roles=None)

        self.assertTrue(
            permission.has_permission(
                make_request(make_user(role=ROLE_AGENT)),
                view,
            )
        )

    def test_allowed_roles_are_enforced(self):
        permission = IsAuthenticatedWithRole()
        view = SimpleNamespace(
            allowed_roles={ROLE_MANAGER, ROLE_ADMIN}
        )

        self.assertTrue(
            permission.has_permission(
                make_request(make_user(role=ROLE_MANAGER)),
                view,
            )
        )
        self.assertFalse(
            permission.has_permission(
                make_request(make_user(role=ROLE_AGENT)),
                view,
            )
        )

    def test_roles_required_factory(self):
        permission_class = roles_required(ROLE_ADMIN)
        permission = permission_class()
        view = SimpleNamespace()

        self.assertTrue(
            permission.has_permission(
                make_request(make_user(role=ROLE_ADMIN)),
                view,
            )
        )
        self.assertFalse(
            permission.has_permission(
                make_request(make_user(role=ROLE_MANAGER)),
                view,
            )
        )

    def test_has_any_role(self):
        user = make_user(role=ROLE_AGENT)

        self.assertTrue(has_any_role(user, ROLE_AGENT, ROLE_MANAGER))
        self.assertFalse(has_any_role(user, ROLE_ADMIN))
        self.assertFalse(has_any_role(None, ROLE_AGENT))


class TenancyHelperTests(SimpleTestCase):

    def test_agency_is_read_from_authenticated_user(self):
        agency_id = uuid.uuid4()

        result = get_request_agency_id(
            make_request(make_user(agency_id=agency_id))
        )

        self.assertEqual(result, agency_id)

    def test_missing_agency_context_is_forbidden(self):
        with self.assertRaises(PermissionDenied):
            get_request_agency_id(
                make_request(make_user(agency_id=None))
            )

    def test_mixin_returns_token_agency_and_actor(self):
        agency_id = uuid.uuid4()
        user_id = uuid.uuid4()
        mixin = AgencyScopedMixin()
        mixin.request = make_request(
            make_user(agency_id=agency_id, user_id=user_id)
        )

        self.assertEqual(mixin.get_agency_id(), agency_id)
        self.assertEqual(mixin.get_actor_id(), user_id)
        self.assertEqual(
            mixin.get_actor_id(required=True),
            user_id,
        )


class AgencyCreateSerializer(AgencyOwnedCreateSerializerMixin, serializers.Serializer):
    agency_id = serializers.UUIDField(required=False)
    name = serializers.CharField()


class AgencyCreateSerializerTests(SimpleTestCase):

    def test_client_agency_is_replaced_with_token_agency(self):
        token_agency_id = uuid.uuid4()
        request = make_request(
            make_user(agency_id=token_agency_id)
        )

        serializer = AgencyCreateSerializer(
            data={
                "agency_id": str(uuid.uuid4()),
                "name": "Example",
            },
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)

        self.assertEqual(
            serializer.validated_data["agency_id"],
            token_agency_id,
        )

    def test_missing_agency_context_is_forbidden(self):
        request = make_request(make_user(agency_id=None))

        serializer = AgencyCreateSerializer(
            data={"name": "Example"},
            context={"request": request},
        )

        with self.assertRaises(PermissionDenied):
            serializer.is_valid(raise_exception=True)

    def test_missing_request_context_is_forbidden(self):
        serializer = AgencyCreateSerializer(
            data={"name": "Example"},
        )

        with self.assertRaises(PermissionDenied):
            serializer.is_valid(raise_exception=True)


class AgencyQuerysetScopingTests(TestCase):

    def setUp(self):
        self.agency_id = uuid.uuid4()
        self.other_agency_id = uuid.uuid4()
        self.own = Recommendation.objects.create(
            agency_id=self.agency_id,
            client_id=uuid.uuid4(),
            property_id=uuid.uuid4(),
            score=60,
            compatibility_state="active",
        )
        self.other = Recommendation.objects.create(
            agency_id=self.other_agency_id,
            client_id=uuid.uuid4(),
            property_id=uuid.uuid4(),
            score=60,
            compatibility_state="active",
        )

    def test_scope_to_agency_filters_queryset(self):
        scoped = scope_to_agency(
            Recommendation.objects.all(),
            self.agency_id,
        )

        self.assertEqual(list(scoped), [self.own])

    def test_get_agency_object_returns_own_object(self):
        result = get_agency_object_or_404(
            Recommendation.objects.all(),
            self.agency_id,
            id=self.own.id,
        )

        self.assertEqual(result, self.own)

    def test_get_agency_object_hides_other_agency_object(self):
        with self.assertRaises(Http404):
            get_agency_object_or_404(
                Recommendation.objects.all(),
                self.agency_id,
                id=self.other.id,
            )
