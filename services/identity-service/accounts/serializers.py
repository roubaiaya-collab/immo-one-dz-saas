from rest_framework import exceptions
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import Agency, User


class LoginSerializer(TokenObtainPairSerializer):
    """Connexion : le jeton contient user_id, role et agency_id."""


    @classmethod
    def get_token(cls, user):
        token = super().get_token(user) #contient déjà user_id
        token["role"] = user.role
        token["agency_id"] = str(user.agency_id) if user.agency_id else None
        return token


    def validates(self, attrs):
        data = super().validate(attrs)
        user = self.user
        # Seule une agence validée (active) peut se connecter
        if user.role != User.Role.SUPER_ADMIN:
            if user.agency.status != Agency.Status.ACTIVE:
                raise exceptions.AuthenticationFailed(
                    "Agence non active.", code="agency_not_active"
                )
        return data



