from rest_framework import serializers
from .models import Visit, Notification, Task


class VisitSerializer(serializers.ModelSerializer):
    class Meta:
        model = Visit
        fields = "__all__"
        read_only_fields = ["id", "agency_id", "created_at"]

    def validate(self, data):
        """Prevents booking the same agent twice at the same date and time."""
        agent_id = data.get("agent_id", getattr(self.instance, "agent_id", None))
        date = data.get("date", getattr(self.instance, "date", None))
        time = data.get("time", getattr(self.instance, "time", None))
        status = data.get("status", getattr(self.instance, "status", "scheduled"))

        if status != "scheduled":
            return data

        request = self.context.get("request")
        agency_id = getattr(getattr(request, "user", None), "agency_id", None)
        if not agency_id and self.instance:
            agency_id = self.instance.agency_id

        conflicts = Visit.objects.filter(
            agent_id=agent_id,
            date=date,
            time=time,
            status="scheduled",
        )
        if agency_id:
            conflicts = conflicts.filter(agency_id=agency_id)
        if self.instance:
            conflicts = conflicts.exclude(id=self.instance.id)

        if conflicts.exists():
            raise serializers.ValidationError(
                "Conflit d'horaire : Cet agent a déjà une visite prévue à cette même date et heure."
            )
        return data


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = "__all__"
        read_only_fields = ["id", "agency_id", "created_at"]


class TaskSerializer(serializers.ModelSerializer):
    class Meta:
        model = Task
        fields = "__all__"
        read_only_fields = ["id", "agency_id", "created_at"]
