from django.db.models import F, Q
from django.shortcuts import get_object_or_404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import (
    OpenApiParameter,
    OpenApiResponse,
    extend_schema,
    extend_schema_view,
)
from rest_framework import status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.generics import ListAPIView, RetrieveAPIView
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from shared.tenancy import (
    AgencyScopedMixin as SharedAgencyScopedMixin,
    get_agency_object_or_404,
)

from matching.integration.factory import build_dashboard_service
from matching.models import (
    PropertyExclusion,
    Recommendation,
    RejectionReason,
)
from matching.serializers.dashboard import (
    DashboardResponseSerializer,
)
from matching.serializers.input import (
    CommercialStatusUpdateSerializer,
    MatchingRunSerializer,
    RecommendationFilterSerializer,
    RejectionRequestSerializer,
)
from matching.serializers.output import (
    ExclusionSerializer,
    MatchingRunResponseSerializer,
    RecommendationHistorySerializer,
    RecommendationSerializer,
    RejectionReasonSerializer,
    RejectionResultSerializer,
)
from matching.services.commercial_status_service import (
    update_commercial_status,
)
from matching.services.conversion_service import (
    convert_recommendation,
)
from matching.services.dashboard_service import (
    DASHBOARD_UNAVAILABLE_MESSAGE,
    DashboardUnavailable,
)
from matching.services.exclusion_service import (
    ExclusionError,
    cancel_exclusion,
    reject_recommendation,
)
from matching.services.matching_orchestrator import (
    run_matching_for_client,
)
from matching.services.scoring_configuration_service import (
    ScoringConfigurationError,
)


CLIENT_FILTER = OpenApiParameter(
    name="client_id",
    type=OpenApiTypes.UUID,
    location=OpenApiParameter.QUERY,
    required=False,
    description="Filter recommendations by client.",
)

PROPERTY_FILTER = OpenApiParameter(
    name="property_id",
    type=OpenApiTypes.UUID,
    location=OpenApiParameter.QUERY,
    required=False,
    description="Filter recommendations by property.",
)

STATE_FILTER = OpenApiParameter(
    name="compatibility_state",
    type=OpenApiTypes.STR,
    location=OpenApiParameter.QUERY,
    required=False,
    enum=["active", "inactive"],
    description="Filter by compatibility state.",
)

COMMERCIAL_FILTER = OpenApiParameter(
    name="commercial_status",
    type=OpenApiTypes.STR,
    location=OpenApiParameter.QUERY,
    required=False,
    enum=[
        "new",
        "contacted",
        "interested",
        "visit_scheduled",
        "negotiation",
    ],
    description="Filter by commercial status.",
)

CONVERTED_FILTER = OpenApiParameter(
    name="is_converted",
    type=OpenApiTypes.BOOL,
    location=OpenApiParameter.QUERY,
    required=False,
    description="Filter by conversion state.",
)


class AgencyScopedMixin(SharedAgencyScopedMixin):
    """Matching-specific additions on top of the shared agency scope."""

    def get_recommendation_or_404(
        self,
        recommendation_id,
        agency_id,
    ):
        return get_object_or_404(
            Recommendation,
            id=recommendation_id,
            agency_id=agency_id,
        )


class RecommendationPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 100


class MatchingRunView(AgencyScopedMixin, APIView):

    @extend_schema(
        tags=["Matching"],
        summary="Run matching for one client",
        description=(
            "Runs the existing matching orchestrator against the supplied "
            "candidate properties and returns the saved recommendations. "
            "The agency comes exclusively from the validated JWT. An "
            "agency_id sent in the body is only accepted when it matches "
            "the token and is never trusted."
        ),
        request=MatchingRunSerializer,
        responses={
            200: MatchingRunResponseSerializer,
            400: OpenApiResponse(
                description="Invalid input or missing configuration."
            ),
            403: OpenApiResponse(
                description="The token has no agency context."
            ),
        },
    )
    def post(self, request):
        agency_id = self.get_agency_id()

        serializer = MatchingRunSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        body_agency_id = serializer.validated_data.pop(
            "agency_id",
            None,
        )
        if (
            body_agency_id is not None
            and body_agency_id != agency_id
        ):
            raise ValidationError(
                {
                    "agency_id": (
                        "Body agency_id cannot override the token agency."
                    )
                }
            )

        try:
            recommendations = run_matching_for_client(
                agency_id=agency_id,
                client_id=serializer.validated_data["client_id"],
                client_profile=serializer.validated_data[
                    "client_profile"
                ],
                properties=serializer.validated_data["properties"],
            )
        except (ScoringConfigurationError, ValueError) as error:
            raise ValidationError({"detail": str(error)})

        response_data = {
            "count": len(recommendations),
            "results": recommendations,
        }

        return Response(
            MatchingRunResponseSerializer(
                instance=response_data
            ).data
        )


@extend_schema_view(
    get=extend_schema(
        tags=["Recommendations"],
        summary="List recommendations",
        description=(
            "Lists recommendations for the authenticated agency. All "
            "filters are optional. Results are paginated and ordered by "
            "score descending, with unscored recommendations last."
        ),
        parameters=[
            CLIENT_FILTER,
            PROPERTY_FILTER,
            STATE_FILTER,
            COMMERCIAL_FILTER,
            CONVERTED_FILTER,
        ],
    )
)
class RecommendationListView(AgencyScopedMixin, ListAPIView):
    serializer_class = RecommendationSerializer
    pagination_class = RecommendationPagination

    def get_queryset(self):
        filters = RecommendationFilterSerializer(
            data=self.request.query_params
        )
        filters.is_valid(raise_exception=True)
        filter_data = filters.validated_data

        queryset = self.scope_to_agency(
            Recommendation.objects.all()
        )

        if "client_id" in filter_data:
            queryset = queryset.filter(
                client_id=filter_data["client_id"]
            )
        if "property_id" in filter_data:
            queryset = queryset.filter(
                property_id=filter_data["property_id"]
            )
        if "compatibility_state" in filter_data:
            queryset = queryset.filter(
                compatibility_state=filter_data[
                    "compatibility_state"
                ]
            )
        if "commercial_status" in filter_data:
            queryset = queryset.filter(
                commercial_status=filter_data[
                    "commercial_status"
                ]
            )
        if "is_converted" in filter_data:
            queryset = queryset.filter(
                is_converted=filter_data["is_converted"]
            )

        return queryset.order_by(
            F("score").desc(nulls_last=True),
            "-created_at",
        )


@extend_schema_view(
    get=extend_schema(
        tags=["Recommendations"],
        summary="Retrieve one recommendation",
        description=(
            "Returns one recommendation belonging to the authenticated "
            "agency. Another agency's recommendation is reported as not "
            "found."
        ),
    )
)
class RecommendationDetailView(AgencyScopedMixin, RetrieveAPIView):
    serializer_class = RecommendationSerializer
    lookup_url_kwarg = "recommendation_id"

    def get_queryset(self):
        return self.scope_to_agency(
            Recommendation.objects.all()
        )


class RecommendationHistoryView(AgencyScopedMixin, APIView):

    @extend_schema(
        tags=["Recommendations"],
        summary="List recommendation history",
        description=(
            "Returns the history of one recommendation in chronological "
            "order. The recommendation must belong to the authenticated "
            "agency."
        ),
        responses={
            200: RecommendationHistorySerializer(many=True),
            404: OpenApiResponse(description="Recommendation not found."),
        },
    )
    def get(self, request, recommendation_id):
        agency_id = self.get_agency_id()
        recommendation = self.get_recommendation_or_404(
            recommendation_id,
            agency_id,
        )

        history = recommendation.history.order_by("created_at")

        return Response(
            RecommendationHistorySerializer(
                history,
                many=True,
            ).data
        )


class CommercialStatusView(AgencyScopedMixin, APIView):

    @extend_schema(
        tags=["Recommendations"],
        summary="Update commercial status",
        description=(
            "Updates the commercial status using the existing commercial "
            "status service. Converted recommendations cannot be changed. "
            "The history actor is the authenticated token user."
        ),
        request=CommercialStatusUpdateSerializer,
        responses={
            200: RecommendationSerializer,
            400: OpenApiResponse(description="Invalid status or rule."),
            404: OpenApiResponse(description="Recommendation not found."),
        },
    )
    def patch(self, request, recommendation_id):
        agency_id = self.get_agency_id()
        self.get_recommendation_or_404(
            recommendation_id,
            agency_id,
        )

        serializer = CommercialStatusUpdateSerializer(
            data=request.data
        )
        serializer.is_valid(raise_exception=True)

        actor_id = self.get_actor_id()

        try:
            recommendation = update_commercial_status(
                recommendation_id,
                serializer.validated_data["commercial_status"],
                actor_id,
            )
        except ValueError as error:
            raise ValidationError({"detail": str(error)})

        return Response(
            RecommendationSerializer(recommendation).data
        )


class RecommendationConvertView(AgencyScopedMixin, APIView):

    @extend_schema(
        tags=["Recommendations"],
        summary="Mark a recommendation as converted",
        description=(
            "Uses the existing conversion service. A recommendation can "
            "only be converted once. The conversion actor is the "
            "authenticated token user."
        ),
        request=None,
        responses={
            200: RecommendationSerializer,
            400: OpenApiResponse(description="Invalid conversion."),
            404: OpenApiResponse(description="Recommendation not found."),
        },
    )
    def post(self, request, recommendation_id):
        agency_id = self.get_agency_id()
        self.get_recommendation_or_404(
            recommendation_id,
            agency_id,
        )

        actor_id = self.get_actor_id()

        try:
            recommendation = convert_recommendation(
                recommendation_id,
                actor_id,
            )
        except ValueError as error:
            raise ValidationError({"detail": str(error)})

        return Response(
            RecommendationSerializer(recommendation).data
        )


class RecommendationRejectView(AgencyScopedMixin, APIView):

    @extend_schema(
        tags=["Exclusions"],
        summary="Reject a recommendation",
        description=(
            "Creates an active exclusion for the client-property pair and "
            "makes the recommendation inactive with reason "
            "property_rejected. The reason must be a system reason or a "
            "reason owned by the authenticated agency. The exclusion actor "
            "is the authenticated token user."
        ),
        request=RejectionRequestSerializer,
        responses={
            201: RejectionResultSerializer,
            400: OpenApiResponse(description="Invalid rejection."),
            404: OpenApiResponse(description="Recommendation not found."),
        },
    )
    def post(self, request, recommendation_id):
        agency_id = self.get_agency_id()
        self.get_recommendation_or_404(
            recommendation_id,
            agency_id,
        )

        serializer = RejectionRequestSerializer(
            data=request.data
        )
        serializer.is_valid(raise_exception=True)

        actor_id = self.get_actor_id(required=True)

        try:
            recommendation, exclusion = reject_recommendation(
                recommendation_id=recommendation_id,
                agency_id=agency_id,
                reason_id=serializer.validated_data["reason_id"],
                actor_id=actor_id,
                comment=serializer.validated_data.get("comment"),
            )
        except Recommendation.DoesNotExist:
            raise NotFound("Recommendation not found.")
        except ExclusionError as error:
            raise ValidationError({"detail": str(error)})

        response_data = {
            "recommendation": recommendation,
            "exclusion": exclusion,
        }

        return Response(
            RejectionResultSerializer(
                instance=response_data
            ).data,
            status=status.HTTP_201_CREATED,
        )


class ExclusionCancelView(AgencyScopedMixin, APIView):

    @extend_schema(
        tags=["Exclusions"],
        summary="Cancel an exclusion",
        description=(
            "Cancels an active exclusion belonging to the authenticated "
            "agency. The exclusion is marked cancelled and its cancellation "
            "actor and timestamp are stored. The recommendation's "
            "commercial status is reset to new, unless it is converted. "
            "The recommendation itself stays inactive. Matching is not "
            "launched automatically; run POST /api/v1/matching/run/ "
            "again to re-evaluate the pair and reactivate it if it is "
            "eligible."
        ),
        request=None,
        responses={
            200: ExclusionSerializer,
            400: OpenApiResponse(description="Exclusion cannot be cancelled."),
            404: OpenApiResponse(description="Exclusion not found."),
        },
    )
    def post(self, request, exclusion_id):
        agency_id = self.get_agency_id()

        exclusion = get_agency_object_or_404(
            PropertyExclusion.objects.all(),
            agency_id,
            id=exclusion_id,
        )

        actor_id = self.get_actor_id()

        try:
            exclusion = cancel_exclusion(
                exclusion.id,
                agency_id=agency_id,
                actor_id=actor_id,
            )
        except PropertyExclusion.DoesNotExist:
            raise NotFound("Exclusion not found.")
        except ExclusionError as error:
            raise ValidationError({"detail": str(error)})

        return Response(
            ExclusionSerializer(exclusion).data
        )


@extend_schema_view(
    get=extend_schema(
        tags=["Rejection Reasons"],
        summary="List available rejection reasons",
        description=(
            "Returns active rejection reasons available to the "
            "authenticated agency: active system reasons plus active "
            "reasons owned by that agency. Reasons owned by other agencies "
            "and inactive reasons are never returned. Reasons are "
            "read-only; no create, update or delete operations are exposed."
        ),
        responses={
            200: RejectionReasonSerializer(many=True),
            403: OpenApiResponse(
                description="The token has no agency context."
            ),
        },
    )
)
class RejectionReasonListView(AgencyScopedMixin, ListAPIView):
    serializer_class = RejectionReasonSerializer
    pagination_class = None

    def get_queryset(self):
        agency_id = self.get_agency_id()

        return (
            RejectionReason.objects.filter(is_active=True)
            .filter(
                Q(agency_id__isnull=True)
                | Q(agency_id=agency_id)
            )
            .order_by("reason_type", "label")
        )


class DashboardView(AgencyScopedMixin, APIView):

    @extend_schema(
        tags=["Dashboard"],
        summary="Agency dashboard statistics",
        description=(
            "Returns MVP dashboard counters for the authenticated agency. "
            "The agency comes exclusively from the validated JWT; query "
            "parameters cannot override it. Recommendation counters are "
            "computed from the existing Insights data. Properties, clients, "
            "search profile and visit counters are retrieved from the "
            "external services. A remote failure never fails the whole "
            "dashboard: the affected counters are null and the service is "
            "reported as unavailable. A count of 0 always means the source "
            "was queried successfully and returned no records."
        ),
        responses={
            200: DashboardResponseSerializer,
            403: OpenApiResponse(
                description="The token has no agency context."
            ),
            503: OpenApiResponse(
                description=(
                    "Local dashboard statistics could not be computed."
                )
            ),
        },
    )
    def get(self, request):
        agency_id = self.get_agency_id()

        try:
            payload = build_dashboard_service().build(agency_id)
        except DashboardUnavailable:
            return Response(
                {"detail": DASHBOARD_UNAVAILABLE_MESSAGE},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return Response(
            DashboardResponseSerializer(payload).data
        )
