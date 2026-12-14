from rest_framework import viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from shared.auth import AgencyScopedMixin, IsAgencyMember
from .models import Client, SearchProfile, Interaction
from .serializers import ClientSerializer, SearchProfileSerializer, InteractionSerializer


@api_view(["GET"])
@permission_classes([AllowAny])
def health(request):
    """Health check endpoint used by Consul."""
    return Response({"status": "ok", "service": "clients"})


class ClientViewSet(AgencyScopedMixin, viewsets.ModelViewSet):
    queryset = Client.objects.all()
    serializer_class = ClientSerializer
    permission_classes = [IsAgencyMember]


class SearchProfileViewSet(AgencyScopedMixin, viewsets.ModelViewSet):
    queryset = SearchProfile.objects.all()
    serializer_class = SearchProfileSerializer
    permission_classes = [IsAgencyMember]


class InteractionViewSet(AgencyScopedMixin, viewsets.ModelViewSet):
    queryset = Interaction.objects.all()
    serializer_class = InteractionSerializer
    permission_classes = [IsAgencyMember]
