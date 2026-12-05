from django.shortcuts import render

from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Property
from .permissions import IsAgencyMember
from .serializers import PropertySerializer


class PropertyViewSet(viewsets.ModelViewSet):
    """Biens de l'agence de l'utilisateur connecté (jamais d'une autre agence)"""

    serializer_class = PropertySerializer
    permission_classes = [IsAgencyMember]
    #Pas de suppression définitive => on archive
    http_method_names = ["get", "post", "patch", "head", "options"]
    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Property.objects.none()
        queryset = Property.objects.filter(agency_id=self.request.user.agency_id)
        params = self.request.query_params
        for field in ("status", "city", "property_type", "transaction_type"):
            if params.get(field):
                queryset = queryset.filter(**{field: params[field]})
        return queryset

    def perform_create(self, serializer):
        user = self.request.user
        serializer.save(agency_id=user.agency_id, agent_id=user.id)

    @action(detail=True, methods=["post"])
    def archive(self, request, pk=None):
        prop = self.get_object() #404 si le bien est d'une autre agence
        prop.status = Property.Status.ARCHIVED
        prop.save(update_fields=["status", "updated_at"]) 
        return Response(self.get_serializer(prop).data)



