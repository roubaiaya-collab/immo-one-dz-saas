
from django.urls import path
from rest_framework.routers import DefaultRouter

from .photo_views import PhotoDestroyView, PhotoListCreateView
from .views import PropertyViewSet

router = DefaultRouter()
router.register("properties", PropertyViewSet, basename="property")

urlpatterns = [
    path(
        "properties/<uuid:property_id>/photos/",
        PhotoListCreateView.as_view(),
        name="property-photos",
    ),
    path(
        "properties/<uuid:property_id>/photos/<uuid:pk>/",
        PhotoDestroyView.as_view(),
        name="property-photo",
    ),
] + router.urls

