import jwt
from django.conf import settings
from rest_framework import authentication, exceptions


class TokenUser:
    """Utilisateur reconstruit à partir du jeton (aucune table User dans ce service)."""

    is_authenticated = True
    is_active = True

    def __init__(self, payload):
        self.id = payload.get("user_id")
        self.role = payload.get("role")
        self.agency_id = payload.get("agency_id")

    @property
    def pk(self):
        return self.id


class AgencyJWTAuthentication(authentication.BaseAuthentication):
    """Valide le jeton d'accès délivré par identity."""

    def authenticate(self, request):
        header = authentication.get_authorization_header(request).split()
        if not header or header[0].lower() != b"bearer":
            return None
        if len(header) != 2:
            raise exceptions.AuthenticationFailed("En-tête Authorization invalide.")
        try:
            payload = jwt.decode(
                header[1], settings.JWT_SIGNING_KEY, algorithms=["HS256"]
            )
        except jwt.PyJWTError:
            raise exceptions.AuthenticationFailed("Jeton invalide ou expiré.")
        if payload.get("token_type") != "access":
            raise exceptions.AuthenticationFailed("Type de jeton invalide.")
        return (TokenUser(payload), payload)

    def authenticate_header(self, request):
        return "Bearer"