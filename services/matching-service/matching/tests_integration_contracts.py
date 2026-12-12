import uuid
from datetime import timezone

from django.test import SimpleTestCase

from matching.integration.contracts import (
    InvalidEventError,
    UnknownEventTypeError,
    parse_property_event,
)
from matching.tests_integration_support import (
    AGENCY_ID,
    PROPERTY_ID,
    property_event,
)


class PropertyEventContractTests(SimpleTestCase):

    def test_valid_property_created_event(self):
        event_id = uuid.uuid4()

        event = parse_property_event(
            property_event(event_id=event_id)
        )

        self.assertEqual(event.event_id, event_id)
        self.assertEqual(event.event_type, "property.created")
        self.assertEqual(event.agency_id, AGENCY_ID)
        self.assertEqual(event.property_id, PROPERTY_ID)
        self.assertEqual(
            event.occurred_at.isoformat(),
            "2026-12-12T15:00:00+00:00",
        )

    def test_valid_property_updated_event(self):
        event = parse_property_event(
            property_event("property.updated")
        )

        self.assertEqual(event.event_type, "property.updated")

    def test_event_alias_is_accepted(self):
        payload = property_event()
        payload["event"] = payload.pop("event_type")

        event = parse_property_event(payload)

        self.assertEqual(event.event_type, "property.created")

    def test_event_type_alias_takes_precedence(self):
        payload = property_event()
        payload["event"] = "property.updated"

        event = parse_property_event(payload)

        self.assertEqual(event.event_type, "property.created")

    def test_occurred_at_is_optional(self):
        payload = property_event()
        del payload["occurred_at"]

        event = parse_property_event(payload)

        self.assertIsNone(event.occurred_at)

    def test_naive_occurred_at_is_treated_as_utc(self):
        payload = property_event(
            occurred_at="2026-12-12T15:00:00"
        )

        event = parse_property_event(payload)

        self.assertEqual(event.occurred_at.tzinfo, timezone.utc)

    def test_non_object_payload_is_rejected(self):
        for payload in ([], "text", None, 42):
            with self.subTest(payload=payload):
                with self.assertRaises(InvalidEventError):
                    parse_property_event(payload)

    def test_missing_event_type_is_rejected(self):
        payload = property_event()
        del payload["event_type"]

        with self.assertRaises(InvalidEventError):
            parse_property_event(payload)

    def test_unknown_event_type_is_rejected(self):
        with self.assertRaises(UnknownEventTypeError):
            parse_property_event(
                property_event("property.deleted")
            )

    def test_non_string_event_type_is_rejected(self):
        with self.assertRaises(InvalidEventError):
            parse_property_event(property_event(event_type=42))

    def test_missing_identifiers_are_rejected(self):
        for field in ("event_id", "agency_id", "property_id"):
            with self.subTest(field=field):
                payload = property_event()
                del payload[field]

                with self.assertRaises(InvalidEventError):
                    parse_property_event(payload)

    def test_invalid_identifiers_are_rejected(self):
        for field in ("event_id", "agency_id", "property_id"):
            with self.subTest(field=field):
                payload = property_event(**{field: "not-a-uuid"})

                with self.assertRaises(InvalidEventError):
                    parse_property_event(payload)

    def test_invalid_occurred_at_is_rejected(self):
        with self.assertRaises(InvalidEventError):
            parse_property_event(
                property_event(occurred_at="12/12/2026")
            )

    def test_non_string_occurred_at_is_rejected(self):
        with self.assertRaises(InvalidEventError):
            parse_property_event(
                property_event(occurred_at=1234567890)
            )
