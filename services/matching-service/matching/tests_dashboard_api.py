import uuid
from unittest import mock

from django.test import override_settings
from rest_framework.test import APITestCase

from matching.integration.http import ServiceUnavailable
from matching.services.dashboard_service import DashboardUnavailable
from matching.tests_auth_support import (
    PUBLIC_KEY_PEM,
    auth_headers,
)
from matching.tests_dashboard_support import (
    FakeCountClient,
    build_dashboard_service_with_fakes,
    make_recommendation,
)

DASHBOARD_URL = "/api/v1/dashboard/"

EXPECTED_DATA_KEYS = {
    "properties_count",
    "clients_count",
    "search_profiles_count",
    "visits_count",
    "recommendations_count",
    "active_recommendations_count",
    "converted_recommendations_count",
    "recommendations_by_compatibility_state",
    "recommendations_by_commercial_status",
}


@override_settings(JWT_PUBLIC_KEY=PUBLIC_KEY_PEM)
class DashboardApiTests(APITestCase):

    def setUp(self):
        self.agency_id = uuid.uuid4()
        self.other_agency_id = uuid.uuid4()

    def get_dashboard(self, agency_id=None, query=None):
        return self.client.get(
            DASHBOARD_URL,
            data=query or {},
            **auth_headers(
                agency_id=(
                    self.agency_id if agency_id is None else agency_id
                )
            ),
        )

    def serve(self, service):
        patcher = mock.patch(
            "matching.views.build_dashboard_service",
            return_value=service,
        )
        patcher.start()
        self.addCleanup(patcher.stop)

    def test_unauthenticated_request_is_rejected(self):
        response = self.client.get(DASHBOARD_URL)

        self.assertEqual(response.status_code, 401)

    def test_token_without_agency_context_is_rejected(self):
        response = self.client.get(
            DASHBOARD_URL,
            **auth_headers(agency_id=None),
        )

        self.assertEqual(response.status_code, 403)

    def test_valid_token_returns_the_dashboard_structure(self):
        service, _ = build_dashboard_service_with_fakes(
            properties=FakeCountClient(5),
            clients=FakeCountClient(3),
            search_profiles=FakeCountClient(4),
            activities=FakeCountClient(2),
        )
        self.serve(service)

        response = self.get_dashboard()

        self.assertEqual(response.status_code, 200)
        self.assertEqual(set(response.data), {"data", "availability", "errors"})
        self.assertEqual(set(response.data["data"]), EXPECTED_DATA_KEYS)
        self.assertEqual(response.data["data"]["properties_count"], 5)
        self.assertEqual(response.data["data"]["visits_count"], 2)
        self.assertEqual(
            response.data["availability"],
            {
                "properties": "available",
                "clients": "available",
                "activities": "available",
            },
        )
        self.assertEqual(response.data["errors"], {})

    def test_recommendation_counters_are_agency_scoped(self):
        make_recommendation(self.agency_id)
        make_recommendation(self.agency_id, is_converted=True)
        make_recommendation(self.other_agency_id)
        make_recommendation(self.other_agency_id)
        make_recommendation(self.other_agency_id)
        service, _ = build_dashboard_service_with_fakes()
        self.serve(service)

        response = self.get_dashboard()

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.data["data"]["recommendations_count"], 2
        )
        self.assertEqual(
            response.data["data"]["active_recommendations_count"], 1
        )
        self.assertEqual(
            response.data["data"]["converted_recommendations_count"], 1
        )

    def test_query_agency_id_cannot_override_the_token_agency(self):
        make_recommendation(self.agency_id)
        make_recommendation(self.other_agency_id)
        make_recommendation(self.other_agency_id)
        service, fakes = build_dashboard_service_with_fakes()
        self.serve(service)

        response = self.get_dashboard(
            query={"agency_id": str(self.other_agency_id)}
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.data["data"]["recommendations_count"], 1
        )
        for fake in fakes.values():
            self.assertEqual(fake.calls, [self.agency_id])

    def test_partial_response_when_one_service_is_unavailable(self):
        service, _ = build_dashboard_service_with_fakes(
            properties=FakeCountClient(5),
            activities=FakeCountClient(
                error=ServiceUnavailable("down")
            ),
        )
        self.serve(service)

        response = self.get_dashboard()

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["data"]["properties_count"], 5)
        self.assertIsNone(response.data["data"]["visits_count"])
        self.assertEqual(
            response.data["availability"]["activities"], "unavailable"
        )
        self.assertIn("activities", response.data["errors"])

    def test_all_external_services_unavailable_still_returns_local_data(self):
        service, _ = build_dashboard_service_with_fakes(
            properties=FakeCountClient(
                error=ServiceUnavailable("down")
            ),
            clients=FakeCountClient(
                error=ServiceUnavailable("down")
            ),
            activities=FakeCountClient(
                error=ServiceUnavailable("down")
            ),
        )
        make_recommendation(self.agency_id)
        self.serve(service)

        response = self.get_dashboard()

        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.data["data"]["properties_count"])
        self.assertIsNone(response.data["data"]["clients_count"])
        self.assertIsNone(response.data["data"]["visits_count"])
        self.assertEqual(
            response.data["data"]["recommendations_count"], 1
        )
        self.assertEqual(
            set(response.data["errors"]),
            {"properties", "clients", "activities"},
        )

    def test_local_failure_returns_503(self):
        service = mock.Mock()
        service.build.side_effect = DashboardUnavailable("database down")
        self.serve(service)

        response = self.get_dashboard()

        self.assertEqual(response.status_code, 503)
        self.assertIn("detail", response.data)


@override_settings(JWT_PUBLIC_KEY=PUBLIC_KEY_PEM)
class DashboardSchemaTests(APITestCase):

    def test_schema_contains_the_dashboard_endpoint(self):
        response = self.client.get("/api/v1/schema/")

        self.assertEqual(response.status_code, 200)
        content = response.content.decode()
        self.assertIn("/api/v1/dashboard/", content)
        self.assertIn("properties_count", content)
        self.assertIn("availability", content)
