from django.urls import include, path
from rest_framework_simplejwt.views import TokenRefreshView
from rest_framework.routers import DefaultRouter

from .views import LoginView, AgencyViewSet, AgencyRegisterView

router = DefaultRouter()
router.register("agencies", AgencyViewSet, basename="agency")

urlpatterns = [
    path("auth/login/", LoginView.as_view(), name="login"),
    path("auth/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    #L'inscription doit être avant le routeur, sinon "register"serait pris pour un identifiant.
    path("agencies/register/", AgencyRegisterView.as_view(), name="agency-register"),
    path("", include(router.urls)),
]