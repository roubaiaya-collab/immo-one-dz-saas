from rest_framework.permissions import BasePermission

from .models import User


def _has_role(request, roles):
    user = request.user
    return bool(user and user.is_authenticated and user.role in roles)


class IsSuperAdmin(BasePermission):
    """Réservé au super administrateur de la plateforme."""

    def has_permission(self, request, view):
        return _has_role(request, [User.Role.SUPER_ADMIN])


class IsAgencyAdmin(BasePermission):
    """Réservé à l'administrateur d'une agence."""

    def has_permission(self, request, view):
        return _has_role(request, [User.Role.ADMIN])


class IsManagerOrAdmin(BasePermission):
    """Réservé aux managers et aux administrateurs d'agence."""

    def has_permission(self, request, view):
        return _has_role(request, [User.Role.ADMIN, User.Role.MANAGER])


class IsAgencyMember(BasePermission):
    """Admin, manager ou agent rattaché à une agence."""

    def has_permission(self, request, view):
        return _has_role(
            request, [User.Role.ADMIN, User.Role.MANAGER, User.Role.AGENT]
        )

