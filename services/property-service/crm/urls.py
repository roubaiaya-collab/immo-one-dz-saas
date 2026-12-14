from rest_framework.routers import DefaultRouter

from .views import ClientViewSet, SearchProfileViewSet, VisitViewSet

router = DefaultRouter()
router.register("clients", ClientViewSet, basename="client")
router.register("search-profiles", SearchProfileViewSet, basename="search-profile")
router.register("visits", VisitViewSet, basename="visit")

urlpatterns = router.urls
