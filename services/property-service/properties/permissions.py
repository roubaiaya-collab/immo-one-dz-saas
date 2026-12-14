from rest_framework.permissions import BasePermission


class IsAgencyMember(BasePermission):
    """Admin, manager ou agent rattaché à une agence (pas le super administrateur)."""

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.role in ("admin", "manager", "agent")
            and user.agency_id
        )


class IsManagerOrAdmin(BasePermission):
    """Réservé aux managers et administrateurs d'agence."""

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.role in ("admin", "manager")
            and user.agency_id
        )

