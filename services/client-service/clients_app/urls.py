from django.urls import path, include
from rest_framework.routers import DefaultRouter
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

from .views import ClientViewSet, SearchProfileViewSet, InteractionViewSet, health

router = DefaultRouter()
router.register(r"clients", ClientViewSet, basename="client")
router.register(r"search-profiles", SearchProfileViewSet, basename="searchprofile")
router.register(r"interactions", InteractionViewSet, basename="interaction")

urlpatterns = [
    path("health/", health, name="health"),
    path("api/v1/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/v1/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
    path("api/v1/", include(router.urls)),
]
