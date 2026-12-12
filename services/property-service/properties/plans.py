
import requests
from django.conf import settings
from rest_framework.exceptions import APIException


class IdentityUnavailable(APIException):
    status_code = 503
    default_detail = "Le service d'identité ne répond pas. Réessayez plus tard."
    default_code = "identity_unavailable"


def get_max_properties(request):
    """Demande à identity le forfait de l'agence, avec le jeton de l'utilisateur."""
    url = f"{settings.IDENTITY_URL}/api/v1/subscription/"
    try:
        response = requests.get(
            url,
            headers={"Authorization": request.META.get("HTTP_AUTHORIZATION", "")},
            timeout=settings.IDENTITY_TIMEOUT,
        )
        response.raise_for_status()
        plan = response.json().get("plan")
    except (requests.RequestException, ValueError):
        raise IdentityUnavailable()
    return plan["max_properties"] if plan else None


