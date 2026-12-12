"""Fakes and builders shared by the dashboard tests."""

import uuid

from matching.models import Recommendation
from matching.services.dashboard_service import DashboardService


class FakeCountClient:
    """Stand-in for ``ExternalCountClient`` in dashboard tests."""

    def __init__(self, count=0, error=None):
        self.count = count
        self.error = error
        self.calls = []

    def get_count(self, agency_id=None):
        self.calls.append(agency_id)

        if self.error is not None:
            raise self.error

        return self.count


def make_recommendation(
    agency_id,
    *,
    compatibility_state=Recommendation.CompatibilityState.ACTIVE,
    commercial_status=Recommendation.CommercialStatus.NEW,
    is_converted=False,
    inactive_reason=None,
    score=None,
    client_id=None,
    property_id=None,
):
    """Create a stored recommendation that satisfies the model constraints."""

    if is_converted:
        compatibility_state = (
            Recommendation.CompatibilityState.INACTIVE
        )
        inactive_reason = Recommendation.InactiveReason.CONVERTED
    elif compatibility_state == (
        Recommendation.CompatibilityState.ACTIVE
    ):
        inactive_reason = None

    if score is None:
        score = (
            60
            if compatibility_state
            == Recommendation.CompatibilityState.ACTIVE
            else 40
        )

    return Recommendation.objects.create(
        agency_id=agency_id,
        client_id=client_id or uuid.uuid4(),
        property_id=property_id or uuid.uuid4(),
        score=score,
        compatibility_state=compatibility_state,
        commercial_status=commercial_status,
        inactive_reason=inactive_reason,
        is_converted=is_converted,
    )


def build_dashboard_service_with_fakes(
    *,
    properties=None,
    clients=None,
    search_profiles=None,
    activities=None,
    statistics_provider=None,
):
    """Return ``(service, fakes)`` using fake external counters."""

    fakes = {
        "properties": properties or FakeCountClient(),
        "clients": clients or FakeCountClient(),
        "search_profiles": search_profiles or FakeCountClient(),
        "activities": activities or FakeCountClient(),
    }

    kwargs = {}
    if statistics_provider is not None:
        kwargs["statistics_provider"] = statistics_provider

    service = DashboardService(
        properties_client=fakes["properties"],
        clients_client=fakes["clients"],
        search_profiles_client=fakes["search_profiles"],
        activities_client=fakes["activities"],
        **kwargs,
    )
    return service, fakes
