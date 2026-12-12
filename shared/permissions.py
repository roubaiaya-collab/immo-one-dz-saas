"""Reusable DRF permission helpers for IMMO ONE DZ services."""

from rest_framework.permissions import BasePermission


class IsAuthenticatedWithRole(BasePermission):
    """Allow any authenticated JWT user, optionally restricted by role.

    A view can set ``allowed_roles`` to a collection of role names. When the
    attribute is absent or ``None``, every authenticated role is allowed.
    Authentication itself rejects unknown roles.
    """

    def has_permission(self, request, view):
        user = getattr(request, "user", None)

        if not user or not getattr(user, "is_authenticated", False):
            return False

        allowed_roles = getattr(view, "allowed_roles", None)
        if allowed_roles is None:
            return True

        return getattr(user, "role", None) in allowed_roles


def has_any_role(user, *roles) -> bool:
    """Return whether an authenticated user has one of the given roles."""
    return bool(
        user
        and getattr(user, "is_authenticated", False)
        and getattr(user, "role", None) in roles
    )


def roles_required(*roles):
    """Build a permission class that only allows the given roles.

    Example::

        permission_classes = [roles_required("manager", "admin")]
    """
    allowed_roles = frozenset(roles)

    class RolesRequiredPermission(BasePermission):
        def has_permission(self, request, view):
            return has_any_role(
                getattr(request, "user", None),
                *allowed_roles,
            )

    return RolesRequiredPermission


__all__ = [
    "IsAuthenticatedWithRole",
    "has_any_role",
    "roles_required",
]
