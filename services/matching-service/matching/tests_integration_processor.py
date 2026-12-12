import uuid

from django.test import TestCase

from matching.integration.http import (
    ResourceNotFound,
    ServiceUnavailable,
)
from matching.integration.processor import (
    EventProcessingError,
    ProcessingOutcome,
    PropertyEventProcessor,
)
from matching.integration.publisher import EventPublishError
from matching.integration.search_profiles import SearchProfile
from matching.models import (
    ProcessedEvent,
    Recommendation,
)
from matching.services.scoring_configuration_service import (
    ScoringConfigurationError,
    ensure_default_configuration,
)
from matching.tests_integration_support import (
    AGENCY_ID,
    CLIENT_ID,
    FULL_PROFILE_CRITERIA,
    OTHER_AGENCY_ID,
    PROFILE_ID,
    PROPERTY_ID,
    FakePropertiesClient,
    FakeSearchProfilesClient,
    RecordingPublisher,
    property_api_payload,
    property_event,
)
from matching.integration.properties import normalize_property


OTHER_CLIENT_ID = uuid.UUID(
    "88888888-8888-8888-8888-888888888888"
)


def make_profile(
    *,
    profile_id=PROFILE_ID,
    client_id=CLIENT_ID,
    agency_id=AGENCY_ID,
    criteria=None,
):
    return SearchProfile(
        id=profile_id,
        client_id=client_id,
        agency_id=agency_id,
        criteria=criteria or dict(FULL_PROFILE_CRITERIA),
    )


class PropertyEventProcessorTests(TestCase):

    def setUp(self):
        ensure_default_configuration()
        self.property_data = normalize_property(
            property_api_payload(features={"parking": True}),
            PROPERTY_ID,
        )

    def build_processor(
        self,
        *,
        property_data=None,
        property_error=None,
        profiles=None,
        profiles_error=None,
        publisher=None,
        matching_runner=None,
    ):
        self.properties_client = FakePropertiesClient(
            property_data=(
                self.property_data
                if property_data is None
                else property_data
            ),
            error=property_error,
        )
        self.profiles_client = FakeSearchProfilesClient(
            profiles=[make_profile()] if profiles is None else profiles,
            error=profiles_error,
        )
        self.publisher = publisher or RecordingPublisher()

        kwargs = {}
        if matching_runner is not None:
            kwargs["matching_runner"] = matching_runner

        return PropertyEventProcessor(
            properties_client=self.properties_client,
            search_profiles_client=self.profiles_client,
            publisher=self.publisher,
            **kwargs,
        )

    def test_property_created_runs_matching_and_publishes_event(self):
        processor = self.build_processor()

        outcome = processor.process(property_event())

        self.assertEqual(outcome, ProcessingOutcome.PROCESSED)

        recommendation = Recommendation.objects.get()
        self.assertEqual(recommendation.agency_id, AGENCY_ID)
        self.assertEqual(recommendation.client_id, CLIENT_ID)
        self.assertEqual(recommendation.property_id, PROPERTY_ID)
        self.assertEqual(
            recommendation.compatibility_state,
            Recommendation.CompatibilityState.ACTIVE,
        )
        self.assertGreaterEqual(recommendation.score, 50)

        self.assertEqual(
            self.publisher.recommendations,
            [recommendation],
        )

        processed = ProcessedEvent.objects.get()
        self.assertEqual(
            processed.status,
            ProcessedEvent.ProcessingStatus.SUCCEEDED,
        )
        self.assertIsNotNone(processed.processed_at)
        self.assertIsNone(processed.error_message)

    def test_property_updated_updates_without_republishing(self):
        processor = self.build_processor()
        processor.process(property_event())

        outcome = processor.process(
            property_event("property.updated")
        )

        self.assertEqual(outcome, ProcessingOutcome.PROCESSED)
        self.assertEqual(Recommendation.objects.count(), 1)
        self.assertEqual(len(self.publisher.recommendations), 1)
        self.assertEqual(ProcessedEvent.objects.count(), 2)

    def test_existing_recommendation_is_not_published_again(self):
        Recommendation.objects.create(
            agency_id=AGENCY_ID,
            client_id=CLIENT_ID,
            property_id=PROPERTY_ID,
            score=60,
            compatibility_state="active",
        )
        processor = self.build_processor()

        outcome = processor.process(property_event())

        self.assertEqual(outcome, ProcessingOutcome.PROCESSED)
        self.assertEqual(Recommendation.objects.count(), 1)
        self.assertEqual(self.publisher.recommendations, [])

    def test_subsequent_event_for_same_pair_is_not_published(self):
        processor = self.build_processor()
        processor.process(property_event())
        first_recommendation = Recommendation.objects.get()

        processor.process(
            property_event(
                "property.updated",
                event_id=uuid.uuid4(),
            )
        )

        self.assertEqual(Recommendation.objects.count(), 1)
        self.assertEqual(
            self.publisher.recommendations,
            [first_recommendation],
        )

    def test_duplicate_event_is_skipped(self):
        processor = self.build_processor()
        payload = property_event()

        first = processor.process(payload)
        second = processor.process(payload)

        self.assertEqual(first, ProcessingOutcome.PROCESSED)
        self.assertEqual(second, ProcessingOutcome.DUPLICATE)
        self.assertEqual(Recommendation.objects.count(), 1)
        self.assertEqual(len(self.publisher.recommendations), 1)
        self.assertEqual(ProcessedEvent.objects.count(), 1)

    def test_property_api_unavailable_is_retryable(self):
        processor = self.build_processor(
            property_error=ServiceUnavailable("down"),
        )

        with self.assertRaises(EventProcessingError) as context:
            processor.process(property_event())

        self.assertTrue(context.exception.retryable)
        self.assertEqual(Recommendation.objects.count(), 0)
        self.assertEqual(ProcessedEvent.objects.count(), 0)

    def test_property_not_found_is_permanent_and_recorded(self):
        processor = self.build_processor(
            property_error=ResourceNotFound("Property not found."),
        )

        with self.assertRaises(EventProcessingError) as context:
            processor.process(property_event())

        self.assertFalse(context.exception.retryable)
        self.assertEqual(Recommendation.objects.count(), 0)
        processed = ProcessedEvent.objects.get()
        self.assertEqual(
            processed.status,
            ProcessedEvent.ProcessingStatus.FAILED,
        )
        self.assertIn("not found", processed.error_message)

    def test_clients_api_unavailable_is_retryable(self):
        processor = self.build_processor(
            profiles_error=ServiceUnavailable("down"),
        )

        with self.assertRaises(EventProcessingError) as context:
            processor.process(property_event())

        self.assertTrue(context.exception.retryable)
        self.assertEqual(Recommendation.objects.count(), 0)
        self.assertEqual(ProcessedEvent.objects.count(), 0)

    def test_property_from_another_agency_is_rejected(self):
        property_data = normalize_property(
            property_api_payload(
                agency_id=OTHER_AGENCY_ID,
                features={"parking": True},
            ),
            PROPERTY_ID,
        )
        processor = self.build_processor(property_data=property_data)

        with self.assertRaises(EventProcessingError) as context:
            processor.process(property_event())

        self.assertFalse(context.exception.retryable)
        self.assertEqual(Recommendation.objects.count(), 0)
        self.assertEqual(self.publisher.recommendations, [])
        processed = ProcessedEvent.objects.get()
        self.assertEqual(
            processed.status,
            ProcessedEvent.ProcessingStatus.FAILED,
        )
        self.assertIn("another agency", processed.error_message)

    def test_property_without_agency_is_rejected(self):
        property_data = dict(self.property_data)
        property_data["agency_id"] = None
        processor = self.build_processor(property_data=property_data)

        with self.assertRaises(EventProcessingError) as context:
            processor.process(property_event())

        self.assertFalse(context.exception.retryable)
        self.assertEqual(Recommendation.objects.count(), 0)

    def test_no_active_profiles_is_a_success_without_recommendations(self):
        processor = self.build_processor(profiles=[])

        outcome = processor.process(property_event())

        self.assertEqual(outcome, ProcessingOutcome.PROCESSED)
        self.assertEqual(Recommendation.objects.count(), 0)
        self.assertEqual(self.publisher.recommendations, [])
        self.assertEqual(
            ProcessedEvent.objects.get().status,
            ProcessedEvent.ProcessingStatus.SUCCEEDED,
        )

    def test_matching_runs_for_each_active_profile(self):
        second_profile = make_profile(
            profile_id=uuid.uuid4(),
            client_id=OTHER_CLIENT_ID,
        )
        processor = self.build_processor(
            profiles=[make_profile(), second_profile],
        )

        processor.process(property_event())

        self.assertEqual(Recommendation.objects.count(), 2)
        self.assertEqual(
            set(
                Recommendation.objects.values_list(
                    "client_id", flat=True
                )
            ),
            {CLIENT_ID, OTHER_CLIENT_ID},
        )
        self.assertEqual(len(self.publisher.recommendations), 2)

    def test_foreign_agency_profile_is_never_used(self):
        foreign_profile = make_profile(
            profile_id=uuid.uuid4(),
            client_id=OTHER_CLIENT_ID,
            agency_id=OTHER_AGENCY_ID,
        )
        processor = self.build_processor(
            profiles=[foreign_profile],
        )

        processor.process(property_event())

        self.assertEqual(Recommendation.objects.count(), 0)
        self.assertEqual(self.publisher.recommendations, [])

    def test_duplicate_profiles_for_one_client_run_once(self):
        processor = self.build_processor(
            profiles=[
                make_profile(),
                make_profile(profile_id=uuid.uuid4()),
            ],
        )

        processor.process(property_event())

        self.assertEqual(Recommendation.objects.count(), 1)
        self.assertEqual(len(self.publisher.recommendations), 1)

    def test_ineligible_property_persists_inactive_record_without_event(self):
        ineligible = normalize_property(
            property_api_payload(
                status="archived",
                features={"parking": True},
            ),
            PROPERTY_ID,
        )
        processor = self.build_processor(property_data=ineligible)

        processor.process(property_event())

        recommendation = Recommendation.objects.get()
        self.assertEqual(
            recommendation.compatibility_state,
            Recommendation.CompatibilityState.INACTIVE,
        )
        self.assertEqual(self.publisher.recommendations, [])
        self.assertEqual(
            ProcessedEvent.objects.get().status,
            ProcessedEvent.ProcessingStatus.SUCCEEDED,
        )

    def test_publisher_failure_rolls_back_recommendation(self):
        publisher = RecordingPublisher(
            error=EventPublishError("broker down")
        )
        processor = self.build_processor(publisher=publisher)

        with self.assertRaises(EventProcessingError) as context:
            processor.process(property_event())

        self.assertTrue(context.exception.retryable)
        self.assertIsNotNone(context.exception.event)
        self.assertEqual(Recommendation.objects.count(), 0)
        self.assertEqual(ProcessedEvent.objects.count(), 0)

    def test_event_can_be_retried_after_publish_recovery(self):
        publisher = RecordingPublisher(
            error=EventPublishError("broker down")
        )
        processor = self.build_processor(publisher=publisher)
        payload = property_event()

        with self.assertRaises(EventProcessingError):
            processor.process(payload)

        publisher.error = None
        outcome = processor.process(payload)

        self.assertEqual(outcome, ProcessingOutcome.PROCESSED)
        self.assertEqual(Recommendation.objects.count(), 1)
        self.assertEqual(len(publisher.recommendations), 1)

    def test_scoring_configuration_error_is_permanent(self):
        def matching_runner(**kwargs):
            raise ScoringConfigurationError("no configuration")

        processor = self.build_processor(
            matching_runner=matching_runner,
        )

        with self.assertRaises(EventProcessingError) as context:
            processor.process(property_event())

        self.assertFalse(context.exception.retryable)
        self.assertEqual(Recommendation.objects.count(), 0)
        self.assertEqual(
            ProcessedEvent.objects.get().status,
            ProcessedEvent.ProcessingStatus.FAILED,
        )

    def test_unexpected_matching_error_is_retryable(self):
        def matching_runner(**kwargs):
            raise RuntimeError("boom")

        processor = self.build_processor(
            matching_runner=matching_runner,
        )

        with self.assertRaises(EventProcessingError) as context:
            processor.process(property_event())

        self.assertTrue(context.exception.retryable)
        self.assertEqual(ProcessedEvent.objects.count(), 0)

    def test_invalid_event_is_permanent_without_a_record(self):
        processor = self.build_processor()

        with self.assertRaises(EventProcessingError) as context:
            processor.process({"event_type": "property.created"})

        self.assertFalse(context.exception.retryable)
        self.assertIsNone(context.exception.event)
        self.assertEqual(ProcessedEvent.objects.count(), 0)

    def test_unknown_event_type_is_permanent(self):
        processor = self.build_processor()

        with self.assertRaises(EventProcessingError) as context:
            processor.process(property_event("property.deleted"))

        self.assertFalse(context.exception.retryable)
        self.assertEqual(Recommendation.objects.count(), 0)
