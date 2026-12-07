from django.shortcuts import render

from rest_framework import generics, permissions, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import Agency
from .permissions import IsSuperAdmin
from .serializers import (
    LoginSerializer,
    AgencySerializer,
    AgencyRegistrationSerializer,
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

