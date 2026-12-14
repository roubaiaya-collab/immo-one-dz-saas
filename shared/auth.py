import uuid
from rest_framework import permissions
from rest_framework_simplejwt.authentication import JWTAuthentication


class TokenUser:
    """Lightweight user built directly from JWT claims (no local User table needed)."""

    def __init__(self, user_id, agency_id, role):
        self.id = uuid.UUID(str(user_id)) if user_id else None
        self.agency_id = uuid.UUID(str(agency_id)) if agency_id else None
        self.role = role
        self.is_authenticated = True


class AgencyJWTAuthentication(JWTAuthentication):
    """Reads user_id, agency_id, and role from the JWT token."""

    def get_user(self, validated_token):
        return TokenUser(
            user_id=validated_token.get("user_id"),
            agency_id=validated_token.get("agency_id"),
            role=validated_token.get("role", "agent"),
        )


class IsAgencyMember(permissions.BasePermission):
    """Allows access only to logged-in users who belong to an agency."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and getattr(request.user, "agency_id", None)
        )


class AgencyScopedMixin:
    """Automatically filters reads by agency_id and attaches agency_id on create."""

    def get_queryset(self):
        queryset = super().get_queryset()
        agency_id = getattr(self.request.user, "agency_id", None)
        if not agency_id:
            return queryset.none()
        return queryset.filter(agency_id=agency_id)

    def perform_create(self, serializer):
        serializer.save(agency_id=self.request.user.agency_id)
