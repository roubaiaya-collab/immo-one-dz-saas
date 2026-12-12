"""Agency-scoped dashboard statistics.

Local counters come from the existing Insights models and are never
recomputed with different rules:

* ``recommendations_count`` counts every recommendation of the agency.
* ``active_recommendations_count`` counts ``compatibility_state="active"``.
  Converted recommendations are always inactive by a database constraint, so
  they can never be counted as active. There is no separate "awaiting agent
  action" field; every active recommendation still requires agent follow-up.
* ``converted_recommendations_count`` counts ``is_converted=True`` and stays
  distinguishable from active recommendations.
* the two breakdowns use the model choices, so every status is present and
  missing statuses are reported as zero.

Remote counters come from the external services through the adapters in
``matching.integration.dashboard_clients``. A remote failure never breaks the
dashboard: the affected counters are ``None`` and the service is reported as
``unavailable``. A ``0`` therefore always means "queried successfully, no
records".
"""

from __future__ import annotations

import logging

from django.db import DatabaseError
from django.db.models import Count, Q

from matching.integration.http import ServiceApiError
from matching.models import Recommendation

logger = logging.getLogger(__name__)

SOURCE_AVAILABLE = "available"
SOURCE_UNAVAILABLE = "unavailable"

SERVICE_PROPERTIES = "properties"
SERVICE_CLIENTS = "clients"
SERVICE_ACTIVITIES = "activities"

SERVICE_LABELS = {
    SERVICE_PROPERTIES: "Properties",
    SERVICE_CLIENTS: "Clients",
    SERVICE_ACTIVITIES: "Activities",
}

DASHBOARD_UNAVAILABLE_MESSAGE = (
    "Dashboard statistics are temporarily unavailable."
)


class DashboardUnavailable(RuntimeError):
    """The local statistics could not be computed at all."""


def recommendation_statistics(agency_id):
    """Return recommendation counters for one agency."""

    queryset = Recommendation.objects.filter(agency_id=agency_id)

    aggregate = queryset.aggregate(
        recommendations_count=Count("id"),
        active_recommendations_count=Count(
            "id",
            filter=Q(
                compatibility_state=(
                    Recommendation.CompatibilityState.ACTIVE
                )
            ),
        ),
        converted_recommendations_count=Count(
            "id",
            filter=Q(is_converted=True),
        ),
    )

    by_compatibility_state = {
        choice.value: 0
        for choice in Recommendation.CompatibilityState
    }
    for row in (
        queryset.values("compatibility_state")
        .annotate(total=Count("id"))
        .order_by()
    ):
        by_compatibility_state[row["compatibility_state"]] = row["total"]

    by_commercial_status = {
        choice.value: 0
        for choice in Recommendation.CommercialStatus
    }
    for row in (
        queryset.values("commercial_status")
        .annotate(total=Count("id"))
        .order_by()
    ):
        by_commercial_status[row["commercial_status"]] = row["total"]

    return {
        "recommendations_count": aggregate["recommendations_count"],
        "active_recommendations_count": aggregate[
            "active_recommendations_count"
        ],
        "converted_recommendations_count": aggregate[
            "converted_recommendations_count"
        ],
        "recommendations_by_compatibility_state": (
            by_compatibility_state
        ),
        "recommendations_by_commercial_status": by_commercial_status,
    }


class DashboardService:
    """Aggregate local and external dashboard counters."""

    def __init__(
        self,
        properties_client,
        clients_client,
        search_profiles_client,
        activities_client,
        *,
        statistics_provider=recommendation_statistics,
    ):
        self.properties_client = properties_client
        self.clients_client = clients_client
        self.search_profiles_client = search_profiles_client
        self.activities_client = activities_client
        self.statistics_provider = statistics_provider

    def build(self, agency_id):
        data = dict(self._local_statistics(agency_id))

        availability = {}
        errors = {}

        (properties_count,) = self._collect(
            SERVICE_PROPERTIES,
            [self.properties_client],
            agency_id,
            availability,
            errors,
        )
        data["properties_count"] = properties_count

        clients_count, search_profiles_count = self._collect(
            SERVICE_CLIENTS,
            [self.clients_client, self.search_profiles_client],
            agency_id,
            availability,
            errors,
        )
        data["clients_count"] = clients_count
        data["search_profiles_count"] = search_profiles_count

        (visits_count,) = self._collect(
            SERVICE_ACTIVITIES,
            [self.activities_client],
            agency_id,
            availability,
            errors,
        )
        data["visits_count"] = visits_count

        return {
            "data": data,
            "availability": availability,
            "errors": errors,
        }

    def _local_statistics(self, agency_id):
        try:
            return self.statistics_provider(agency_id)
        except DatabaseError as error:
            logger.exception(
                "Unable to compute dashboard statistics for agency %s",
                agency_id,
            )
            raise DashboardUnavailable(
                DASHBOARD_UNAVAILABLE_MESSAGE
            ) from error

    def _collect(
        self,
        service,
        clients,
        agency_id,
        availability,
        errors,
    ):
        """Query one service and degrade cleanly when it is unavailable.

        Counters are collected per service, so a failure marks the whole
        service unavailable and returns ``None`` for all of its counters. The
        remaining services are still queried.
        """

        counts = []
        failure = None

        for client in clients:
            try:
                counts.append(client.get_count(agency_id))
            except ServiceApiError as error:
                failure = error
                break
            except Exception as error:  # noqa: BLE001 - degrade, never crash
                failure = error
                break

        if failure is None:
            availability[service] = SOURCE_AVAILABLE
            return counts

        logger.warning(
            "Dashboard source '%s' is unavailable: %s",
            service,
            failure,
        )
        availability[service] = SOURCE_UNAVAILABLE
        errors[service] = (
            f"{SERVICE_LABELS[service]} service is unavailable."
        )
        return [None] * len(clients)


__all__ = [
    "DASHBOARD_UNAVAILABLE_MESSAGE",
    "DashboardService",
    "DashboardUnavailable",
    "SERVICE_ACTIVITIES",
    "SERVICE_CLIENTS",
    "SERVICE_LABELS",
    "SERVICE_PROPERTIES",
    "SOURCE_AVAILABLE",
    "SOURCE_UNAVAILABLE",
    "recommendation_statistics",
]
