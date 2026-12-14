from rest_framework import viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from .models import Client, SearchProfile, Visit
from .permissions import IsAgencyMember, IsManagerOrAdmin
from .serializers import (
    ClientAgentUpdateSerializer,
    ClientSerializer,
    SearchProfileSerializer,
    VisitSerializer,
)


class AgencyScopedViewSet(viewsets.ModelViewSet):
    """Toutes les lignes sont filtrées par l'agence contenue dans le jeton."""

    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return self.queryset.none()
        return self.queryset.filter(agency_id=self.request.user.agency_id)


class ClientViewSet(AgencyScopedViewSet):
    queryset = Client.objects.all()
    serializer_class = ClientSerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve", "partial_update"):
            return [IsAgencyMember()]
        return [IsManagerOrAdmin()]

    def get_serializer_class(self):
        role = getattr(self.request.user, "role", None)
        if self.action == "partial_update" and role == "agent":
            return ClientAgentUpdateSerializer
        return ClientSerializer

    def perform_create(self, serializer):
        user = self.request.user
        serializer.save(agency_id=user.agency_id, created_by_id=user.id)

    def partial_update(self, request, *args, **kwargs):
        instance = self.get_object()

        if getattr(request.user, "role", None) == "agent":
            allowed_fields = {"follow_up_status", "notes"}
            if not hasattr(request.data, "keys"):
                raise ValidationError({"detail": "Corps de requête invalide."})
            unexpected = set(request.data.keys()) - allowed_fields
            if unexpected:
                raise ValidationError(
                    {
                        "detail": (
                            "Un agent ne peut modifier que le statut de suivi "
                            "et les notes du client."
                        )
                    }
                )
            serializer = ClientAgentUpdateSerializer(
                instance,
                data=request.data,
                partial=True,
                context=self.get_serializer_context(),
            )
            serializer.is_valid(raise_exception=True)
            serializer.save()
            return Response(
                ClientSerializer(
                    instance, context=self.get_serializer_context()
                ).data
            )

        return super().partial_update(request, *args, **kwargs)


class SearchProfileViewSet(AgencyScopedViewSet):
    queryset = SearchProfile.objects.select_related("client")
    serializer_class = SearchProfileSerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [IsAgencyMember()]
        return [IsManagerOrAdmin()]

    def perform_create(self, serializer):
        serializer.save(agency_id=self.request.user.agency_id)


class VisitViewSet(AgencyScopedViewSet):
    queryset = Visit.objects.select_related("client", "property")
    serializer_class = VisitSerializer

    def get_permissions(self):
        return [IsAgencyMember()]

    def perform_create(self, serializer):
        user = self.request.user
        serializer.save(agency_id=user.agency_id, created_by_id=user.id)
