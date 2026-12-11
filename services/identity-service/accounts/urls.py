from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

from .views import AgencyRegisterView, AgencyViewSet, EmployeeViewSet, LoginView

router = DefaultRouter()
router.register("agencies", AgencyViewSet, basename="agency")
router.register("employees", EmployeeViewSet, basename="employee")

urlpatterns = [
    path("auth/login/", LoginView.as_view(), name="login"),
    path("auth/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    # L'inscription doit être avant le routeur, sinon "register" serait pris pour un identifiant.
    path("agencies/register/", AgencyRegisterView.as_view(), name="agency-register"),
    path("", include(router.urls)),
]