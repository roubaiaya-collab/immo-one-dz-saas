from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import Agency, User


@admin.register(Agency)
class AgencyAdmin(admin.ModelAdmin):
    list_display = ("name", "status", "email", "created_at")
    list_filter = ("status",)
    search_fields = ("name", "email")


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    list_display = ("username", "email", "role", "agency", "is_active")
    list_filter = ("role", "is_active")
    fieldsets = UserAdmin.fieldsets + (("Plateforme", {"fields": ("role", "agency")}),)
    add_fieldsets = UserAdmin.add_fieldsets + (
        ("Plateforme", {"fields": ("email", "role", "agency")}),
    )

