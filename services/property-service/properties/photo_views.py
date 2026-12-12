

from django.conf import settings
from django.shortcuts import get_object_or_404
from rest_framework import generics
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import FormParser, MultiPartParser

from .models import Property, PropertyMedia
from .permissions import IsAgencyMember
from .serializers import PropertyMediaSerializer


class PhotoBase:
    permission_classes = [IsAgencyMember]
    serializer_class = PropertyMediaSerializer

    def get_property(self):
        # 404 si le bien est d'une autre agence
        return get_object_or_404(
            Property.objects.filter(agency_id=self.request.user.agency_id),
            pk=self.kwargs["property_id"],
        )

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return PropertyMedia.objects.none()
        return PropertyMedia.objects.filter(
            agency_id=self.request.user.agency_id, property=self.get_property()
        )


class PhotoListCreateView(PhotoBase, generics.ListCreateAPIView):
    parser_classes = [MultiPartParser, FormParser]

    def perform_create(self, serializer):
        prop = self.get_property()
        if prop.media.count() >= settings.MAX_PHOTOS_PER_PROPERTY:
            raise ValidationError("Nombre maximal de photos atteint pour ce bien.")
        serializer.save(agency_id=prop.agency_id, property=prop)


class PhotoDestroyView(PhotoBase, generics.DestroyAPIView):
    def perform_destroy(self, instance):
        instance.file.delete(save=False)  # supprime aussi le fichier sur le disque
        instance.delete()




