from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    AgencyRegisterView,
    AgencyViewSet,
    EmployeeViewSet,
    LoginView,
    MeView,
    PaymentViewSet,
    PlanViewSet,
    SubscriptionView,
)

router = DefaultRouter()
router.register("agencies", AgencyViewSet, basename="agency")
router.register("employees", EmployeeViewSet, basename="employee")
router.register("plans", PlanViewSet, basename="plan")
router.register("payments", PaymentViewSet, basename="payment")

urlpatterns = [
    path("auth/login/", LoginView.as_view(), name="login"),
    path("auth/me/", MeView.as_view(), name="me"),
    path("auth/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    # L'inscription doit être avant le routeur, sinon "register" serait pris pour un identifiant.
    path("agencies/register/", AgencyRegisterView.as_view(), name="agency-register"),
    path("subscription/", SubscriptionView.as_view(), name="subscription"),
    path("", include(router.urls)),
]

