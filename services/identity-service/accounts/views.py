from django.shortcuts import render

from rest_framework import generics, permissions, viewsets, mixins
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import Agency, User, Plan, Payment
from .permissions import IsSuperAdmin, IsAgencyAdmin, IsManagerOrAdmin, IsAgencyMember
from .serializers import (
    AgencyRegistrationSerializer,
    AgencySerializer,
    EmployeeCreateSerializer,
    EmployeeSerializer,
    LoginSerializer,
    PaymentCreateSerializer,
    PaymentSerializer,
    PlanSerializer,
    SimulatePaymentSerializer,
)

from .services import (
    active_agents_count,
    agent_limit_reached,
    current_plan,
    current_subscription,
    settle_payment,
    start_payment,
)

LIMIT_MESSAGE = "Limite d'agence du forfait atteinte. Passez à un forfait supérieur."

class LoginView(TokenObtainPairView):
    serializer_class = LoginSerializer

class MeView(APIView):
    """Identité de l'utilisateur authentifié (consommée par le BFF frontend)."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        agency = user.agency
        return Response(
            {
                "id": str(user.pk),
                "username": user.username,
                "email": user.email,
                "first_name": user.first_name,
                "last_name": user.last_name,
                "role": user.role,
                "agency": (
                    None
                    if agency is None
                    else {
                        "id": str(agency.pk),
                        "name": agency.name,
                        "status": agency.status,
                    }
                ),
            }
        )

class AgencyRegisterView(generics.CreateAPIView):
    """Inscription publique d'une agence (statut : en attente)"""

    serializer_class = AgencyRegistrationSerializer
    permission_classes = [permissions.AllowAny]
    authentication_classes = []


class AgencyViewSet(viewsets.ReadOnlyModelViewSet):
    """Gestion des agences par le super administrateur"""

    serializer_class = AgencySerializer
    permission_classes = [IsSuperAdmin]

    def get_queryset(self):
        queryset = Agency.objects.order_by("-created_at")
        status_filter = self.request.query_params.get("status")
        if status_filter:
            queryset = queryset.filter(status=status_filter)
        return queryset

    def _set_status(self, new_status):
        agency = self.get_object()
        agency.status = new_status
        agency.save(update_fields=["status"])
        return Response(self.get_serializer(agency).data)

    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        return self._set_status(Agency.Status.ACTIVE)

    @action(detail=True, methods=["post"])
    def suspend(self, request, pk=None):
        return self._set_status(Agency.Status.SUSPENDED)

    @action(detail=True, methods=["get"])
    def subscription(self, request, pk=None):
        """Abonnement réel de l'agence, lisible par le super administrateur."""
        agency = self.get_object()
        subscription = current_subscription(agency)
        return Response(
            {
                "subscribed": subscription is not None,
                "plan": PlanSerializer(subscription.plan).data
                if subscription
                else None,
                "started_at": subscription.started_at if subscription else None,
                "ends_at": subscription.ends_at if subscription else None,
                "active_agents": active_agents_count(agency),
            }
        )



class EmployeeViewSet(viewsets.ModelViewSet):
    """Employés de l'agence de lel'utilisateur connecté (jamais d'une autre agence)"""

    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [IsManagerOrAdmin()]
        return [IsAgencyAdmin()]

    def get_queryset(self):
        agency_id = self.request.user.agency_id
        if agency_id is None:
            return User.objects.none()
        return User.objects.filter(agency_id=agency_id).order_by("username")

    def get_serializer_class(self):
        if self.action == "create":
            return EmployeeCreateSerializer
        return EmployeeSerializer

    def perform_create(self, serializer):
        if agent_limit_reached(self.request.user.agency):
            raise ValidationError(LIMIT_MESSAGE)
        serializer.save()

    def _set_active(self, value):
        employee = self.get_object()  # 404 si l'employé est d'une autre agence
        if employee.pk == self.request.user.pk and not value:
            raise ValidationError("Vous ne pouvez pas désactiver votre propre compte.")
        if value and not employee.is_active and agent_limit_reached(employee.agency):
            raise ValidationError(LIMIT_MESSAGE)
        employee.is_active = value
        employee.save(update_fields=["is_active"])
        return Response(EmployeeSerializer(employee).data)

    @action(detail=True, methods=["post"])
    def activate(self, request, pk=None):
        return self._set_active(True)

    @action(detail=True, methods=["post"])
    def deactivate(self, request, pk=None):
        return self._set_active(False)


class PlanViewSet(viewsets.ReadOnlyModelViewSet):
    """Liste des forfaits disponibles."""

    queryset = Plan.objects.filter(is_active=True).order_by("price")
    serializer_class = PlanSerializer
    permission_classes = [permissions.IsAuthenticated]


class SubscriptionView(APIView):
    """Forfait en vigueur de l'agence et nombre d'agents actifs."""

    permission_classes = [IsAgencyMember]

    def get(self, request):
        agency = request.user.agency
        subscription = current_subscription(agency)
        plan = current_plan(agency)
        return Response(
            {
                "plan": PlanSerializer(plan).data if plan else None,
                "subscribed": subscription is not None,
                "started_at": subscription.started_at if subscription else None,
                "ends_at": subscription.ends_at if subscription else None,
                "active_agents": active_agents_count(agency),
            }
        )


class PaymentViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """Paiements simulés de l'agence (journal, création, résultat)."""

    permission_classes = [IsAgencyAdmin]
    serializer_class = PaymentSerializer

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Payment.objects.none()
        return Payment.objects.filter(
            agency_id=self.request.user.agency_id
        ).select_related("plan")

    def create(self, request):
        serializer = PaymentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        payment = start_payment(request.user.agency, serializer.validated_data["plan"])
        return Response(PaymentSerializer(payment).data, status=201)

    @action(detail=True, methods=["post"])
    def simulate(self, request, pk=None):
        payment = self.get_object() # 404 si le paiement est d'une autre agence
        serializer = SimulatePaymentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        outcome = serializer.validated_data["result"]
        return Response(PaymentSerializer(settle_payment(payment, outcome)).data)


