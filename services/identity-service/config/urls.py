
from django.contrib import admin
from django.urls import path, include
from config.health import health

urlpatterns = [
    path('admin/', admin.site.urls),
    path("api/v1/", include("accounts.urls")),
    path("health", health, name="health"),
]


