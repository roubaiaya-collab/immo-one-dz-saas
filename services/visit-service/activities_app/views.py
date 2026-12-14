from rest_framework import viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from shared.auth import AgencyScopedMixin, IsAgencyMember
from .models import Visit, Notification, Task
from .serializers import VisitSerializer, NotificationSerializer, TaskSerializer


@api_view(["GET"])
@permission_classes([AllowAny])
def health(request):
    """Health check endpoint used by Consul."""
    return Response({"status": "ok", "service": "activities"})


class VisitViewSet(AgencyScopedMixin, viewsets.ModelViewSet):
    queryset = Visit.objects.all()
    serializer_class = VisitSerializer
    permission_classes = [IsAgencyMember]

    def perform_create(self, serializer):
        visit = serializer.save(agency_id=self.request.user.agency_id)
        Notification.objects.create(
            agency_id=visit.agency_id,
            user_id=visit.agent_id,
            title="Nouvelle visite planifiée",
            message=f"Visite prévue le {visit.date} à {visit.time}.",
        )


class NotificationViewSet(AgencyScopedMixin, viewsets.ModelViewSet):
    queryset = Notification.objects.all()
    serializer_class = NotificationSerializer
    permission_classes = [IsAgencyMember]

    def get_queryset(self):
        # Users only see their own notifications within their agency
        qs = super().get_queryset()
        user_id = getattr(self.request.user, "id", None)
        if user_id:
            return qs.filter(user_id=user_id)
        return qs.none()


class TaskViewSet(AgencyScopedMixin, viewsets.ModelViewSet):
    queryset = Task.objects.all()
    serializer_class = TaskSerializer
    permission_classes = [IsAgencyMember]
