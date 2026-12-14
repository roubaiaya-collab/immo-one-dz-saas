from django.urls import path, include
from rest_framework.routers import DefaultRouter
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

from .views import VisitViewSet, NotificationViewSet, TaskViewSet, health

router = DefaultRouter()
router.register(r"visits", VisitViewSet, basename="visit")
router.register(r"notifications", NotificationViewSet, basename="notification")
router.register(r"tasks", TaskViewSet, basename="task")

urlpatterns = [
    path("health/", health, name="health"),
    path("api/v1/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/v1/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
    path("api/v1/", include(router.urls)),
]
