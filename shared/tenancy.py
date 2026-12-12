"""Reusable agency isolation helpers for tenant-owned data."""

from django.shortcuts import get_object_or_404
from rest_framework.exceptions import PermissionDenied


def get_request_agency_id(request):
    """Return the authenticated agency UUID or reject the request.

    A missing agency claim is a forbidden tenant operation. It is not a
    validation error and must never fall back to a request header, query
    parameter or body value.
    """
    user = getattr(request, "user", None)
    agency_id = getattr(user, "agency_id", None)

    if agency_id is None:
        raise PermissionDenied(
            "An agency context is required for this operation."
        )

    return agency_id


def scope_to_agency(queryset, agency_id, field="agency_id"):
    """Filter a queryset to one agency."""
    return queryset.filter(**{field: agency_id})


def get_agency_object_or_404(
    queryset,
    agency_id,
    field="agency_id",
    **lookup,
):
    """Fetch an object inside the agency scope or raise ``Http404``."""
    return get_object_or_404(
        scope_to_agency(queryset, agency_id, field),
        **lookup,
    )


class AgencyScopedMixin:
    """DRF view mixin that reads tenant context from the JWT user."""

    agency_lookup = "agency_id"

    def get_agency_id(self):
        return get_request_agency_id(self.request)

    def get_actor_id(self, required=False):
        user = getattr(self.request, "user", None)
        user_id = getattr(user, "user_id", None)

        if user_id is None and required:
            raise PermissionDenied(
                "An authenticated actor is required for this operation."
            )

        return user_id

    def scope_to_agency(self, queryset, field=None):
        return scope_to_agency(
            queryset,
            self.get_agency_id(),
            field or self.agency_lookup,
        )


class AgencyScopedQuerysetMixin(AgencyScopedMixin):
    """Automatically scope ``get_queryset`` to the authenticated agency."""

    def get_queryset(self):
        return self.scope_to_agency(super().get_queryset())


class AgencyOwnedCreateSerializerMixin:
    """Force ``agency_id`` from the request and ignore client input.

    Intended for ``ModelSerializer`` subclasses that create tenant-owned
    objects. The agency field is removed from client data before validation
    and replaced with the authenticated agency.
    """

    agency_field = "agency_id"

    def validate(self, attrs):
        attrs.pop(self.agency_field, None)

        request = self.context.get("request")
        if request is None:
            raise PermissionDenied(
                "A request context is required to assign the agency."
            )

        attrs[self.agency_field] = get_request_agency_id(request)
        return super().validate(attrs)


__all__ = [
    "AgencyOwnedCreateSerializerMixin",
    "AgencyScopedMixin",
    "AgencyScopedQuerysetMixin",
    "get_agency_object_or_404",
    "get_request_agency_id",
    "scope_to_agency",
]
