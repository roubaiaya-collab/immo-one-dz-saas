from django.shortcuts import render

from rest_framework import generics, permissions, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import Agency, User
from .permissions import IsSuperAdmin, IsAgencyAdmin, IsManagerOrAdmin
from .serializers import (
    LoginSerializer,
    AgencySerializer,
    AgencyRegistrationSerializer,
    EmployeeSerializer,
    EmployeeCreateSerializer,
)

class LoginView(TokenObtainPairView):
    serializer_class = LoginSerializer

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

    def _set_active(self, value):
        employee = self.get_object()  # 404 si l'employé est d'une autre agence
        if employee.pk == self.request.user.pk and not value:
            raise ValidationError("Vous ne pouvez pas désactiver votre propre compte.")
        employee.is_active = value
        employee.save(update_fields=["is_active"])
        return Response(EmployeeSerializer(employee).data)

    @action(detail=True, methods=["post"])
    def activate(self, request, pk=None):
        return self._set_active(True)

    @action(detail=True, methods=["post"])
    def deactivate(self, request, pk=None):
        return self._set_active(False)

