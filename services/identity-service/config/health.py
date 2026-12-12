from django.conf import settings
from django.db import connection
from django.http import JsonResponse



def health(request):
    """Contrôle de santé (Consul, Traefik): le service et sa base répondent-ils ?"""
    body = {"service": settings.SERVICE_NAME}
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
    except Exception:
        body.update(status="error", database="down")
        return JsonResponse(body, status=503)
    body.update(status="ok", database="up")
    return JsonResponse(body)


