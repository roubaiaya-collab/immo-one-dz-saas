"""Property-event processing workflow.

The transaction covers the idempotency claim, recommendation persistence and
the outgoing publish. Publishing happens before the commit so a publisher
failure rolls back the recommendations and the event claim together; the
consumer then retries the message. This gives at-least-once delivery without
an outbox table. The trade-off is documented in the integration guide: a
commit failure after a successful publish can emit an event for a rolled-back
recommendation, which receivers can ignore by deduplicating on the
recommendation key.
"""

from __future__ import annotations

import logging
import uuid
from enum import Enum

from django.db import DatabaseError, IntegrityError, transaction
from django.utils import timezone

from matching.integration.contracts import (
    InvalidEventError,
    UnknownEventTypeError,
    parse_property_event,
)
from matching.integration.http import ServiceApiError
from matching.integration.publisher import EventPublishError
from matching.models import ProcessedEvent, Recommendation
from matching.services.matching_orchestrator import (
    run_matching_for_client,
)
from matching.services.scoring_configuration_service import (
    ScoringConfigurationError,
)

logger = logging.getLogger(__name__)


class ProcessingOutcome(str, Enum):
    PROCESSED = "processed"
    DUPLICATE = "duplicate"


class EventProcessingError(RuntimeError):
    """A processing failure classified as retryable or permanent."""

    def __init__(self, message, *, retryable, event=None):
        super().__init__(message)
        self.retryable = retryable
        self.event = event


class _DuplicateClaim(Exception):
    """The event id is already claimed by a committed record."""


class PropertyEventProcessor:
    """Consume one property event and run the existing matching engine."""

    def __init__(
        self,
        properties_client,
        search_profiles_client,
        publisher,
        *,
        matching_runner=run_matching_for_client,
    ):
        self.properties_client = properties_client
        self.search_profiles_client = search_profiles_client
        self.publisher = publisher
        self.matching_runner = matching_runner

    def process(self, payload):
        event = self._parse(payload)

        try:
            with transaction.atomic():
                try:
                    record = ProcessedEvent.objects.create(
                        event_id=event.event_id,
                        event_type=event.event_type,
                        status=ProcessedEvent.ProcessingStatus.PROCESSING,
                    )
                except IntegrityError as error:
                    raise _DuplicateClaim() from error

                self._handle(event)

                record.status = (
                    ProcessedEvent.ProcessingStatus.SUCCEEDED
                )
                record.processed_at = timezone.now()
                record.error_message = None
                record.save(
                    update_fields=[
                        "status",
                        "processed_at",
                        "error_message",
                    ]
                )
        except _DuplicateClaim:
            return self._resolve_duplicate(event)
        except EventProcessingError as error:
            if not error.retryable:
                self.record_failure(event, str(error))
            raise
        except Exception as error:  # noqa: BLE001 - classify unexpected
            logger.exception(
                "Unexpected failure while processing event %s",
                event.event_id,
            )
            raise EventProcessingError(
                "Unexpected processing failure.",
                retryable=True,
                event=event,
            ) from error

        logger.info(
            "Processed %s event %s for agency %s",
            event.event_type,
            event.event_id,
            event.agency_id,
        )
        return ProcessingOutcome.PROCESSED

    def _parse(self, payload):
        try:
            return parse_property_event(payload)
        except UnknownEventTypeError as error:
            raise EventProcessingError(
                str(error),
                retryable=False,
            ) from error
        except InvalidEventError as error:
            raise EventProcessingError(
                str(error),
                retryable=False,
            ) from error

    def _resolve_duplicate(self, event):
        existing = ProcessedEvent.objects.filter(
            event_id=event.event_id
        ).first()

        if existing is None:
            raise EventProcessingError(
                "The event is being processed concurrently.",
                retryable=True,
                event=event,
            )

        if existing.status == ProcessedEvent.ProcessingStatus.PROCESSING:
            raise EventProcessingError(
                "The event is still being processed.",
                retryable=True,
                event=event,
            )

        logger.info(
            "Skipping duplicate event %s (%s)",
            event.event_id,
            existing.status,
        )
        return ProcessingOutcome.DUPLICATE

    def _handle(self, event):
        property_data = self._fetch_property(event)
        self._verify_property(event, property_data)

        profiles = self._fetch_profiles(event)
        seen_clients = set()

        for profile in profiles:
            if (
                profile.agency_id is not None
                and profile.agency_id != event.agency_id
            ):
                continue

            if profile.client_id in seen_clients:
                continue
            seen_clients.add(profile.client_id)

            recommendations = self._run_matching(
                event,
                profile,
                property_data,
            )

            for recommendation in recommendations:
                # The existing engine also persists inactive records for
                # ineligible properties; those are bookkeeping and are not
                # published as new actionable recommendations.
                if (
                    getattr(recommendation, "was_created", False)
                    and recommendation.compatibility_state
                    == Recommendation.CompatibilityState.ACTIVE
                ):
                    self._publish(event, recommendation)

    def _fetch_property(self, event):
        try:
            return self.properties_client.get_property(
                event.property_id,
                agency_id=event.agency_id,
            )
        except ServiceApiError as error:
            raise EventProcessingError(
                str(error),
                retryable=error.retryable,
                event=event,
            ) from error

    @staticmethod
    def _verify_property(event, property_data):
        raw_agency_id = property_data.get("agency_id")
        if raw_agency_id in (None, ""):
            raise EventProcessingError(
                "The property does not expose an agency; cross-agency "
                "ownership cannot be verified.",
                retryable=False,
                event=event,
            )

        try:
            property_agency_id = uuid.UUID(str(raw_agency_id))
        except (AttributeError, TypeError, ValueError):
            raise EventProcessingError(
                "The property has an invalid agency identifier.",
                retryable=False,
                event=event,
            )

        if property_agency_id != event.agency_id:
            raise EventProcessingError(
                "The property belongs to another agency.",
                retryable=False,
                event=event,
            )

    def _fetch_profiles(self, event):
        try:
            return self.search_profiles_client.list_active_profiles(
                event.agency_id
            )
        except ServiceApiError as error:
            raise EventProcessingError(
                str(error),
                retryable=error.retryable,
                event=event,
            ) from error

    def _run_matching(self, event, profile, property_data):
        try:
            return self.matching_runner(
                agency_id=event.agency_id,
                client_id=profile.client_id,
                client_profile=profile.criteria,
                properties=[property_data],
            )
        except (ScoringConfigurationError, ValueError) as error:
            raise EventProcessingError(
                str(error),
                retryable=False,
                event=event,
            ) from error

    def _publish(self, event, recommendation):
        try:
            self.publisher.publish_recommendation_created(
                recommendation
            )
        except EventPublishError as error:
            raise EventProcessingError(
                str(error),
                retryable=True,
                event=event,
            ) from error

    def record_failure(self, event, message):
        """Persist a terminal failure. Never overwrites a success."""

        try:
            with transaction.atomic():
                record, created = ProcessedEvent.objects.get_or_create(
                    event_id=event.event_id,
                    defaults={
                        "event_type": event.event_type,
                        "status": ProcessedEvent.ProcessingStatus.FAILED,
                        "error_message": message,
                    },
                )

                if (
                    not created
                    and record.status
                    != ProcessedEvent.ProcessingStatus.SUCCEEDED
                ):
                    record.status = (
                        ProcessedEvent.ProcessingStatus.FAILED
                    )
                    record.error_message = message
                    record.processed_at = None
                    record.save(
                        update_fields=[
                            "status",
                            "error_message",
                            "processed_at",
                        ]
                    )
        except DatabaseError:
            logger.exception(
                "Unable to record the failure for event %s",
                event.event_id,
            )


__all__ = [
    "EventProcessingError",
    "ProcessingOutcome",
    "PropertyEventProcessor",
]
