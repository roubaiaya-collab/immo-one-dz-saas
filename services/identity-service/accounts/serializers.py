from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from rest_framework import exceptions, serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import Agency, User, Payment, Plan


class LoginSerializer(TokenObtainPairSerializer):
    """Connexion : le jeton contient user_id, role et agency_id.

    Le champ ``username`` accepte aussi une adresse e-mail : si aucune
    correspondance exacte n'existe pour le nom d'utilisateur, on résout
    l'identifiant par e-mail (insensible à la casse). Les contrôles de mot
    de passe, de compte actif et d'agence active restent ceux de SimpleJWT
    et de :meth:`validate`.
    """

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)  # contient déjà user_id
        token["role"] = user.role
        token["agency_id"] = str(user.agency_id) if user.agency_id else None
        return token

    def validate(self, attrs):
        identifier = (attrs.get(self.username_field) or "").strip()
        if identifier:
            attrs[self.username_field] = identifier
            # Priorité au nom d'utilisateur exact (comportement historique).
            if not User.objects.filter(username=identifier).exists():
                user = User.objects.filter(email__iexact=identifier).first()
                if user is not None:
                    attrs[self.username_field] = user.get_username()

        data = super().validate(attrs)
        user = self.user
        # Seule une agence validée (active) peut se connecter.
        if user.role != User.Role.SUPER_ADMIN:
            if user.agency.status != Agency.Status.ACTIVE:
                raise exceptions.AuthenticationFailed(
                    "Agence non active.", code="agency_not_active"
                )
        return data


class AgencySerializer(serializers.ModelSerializer):
    """Lecture d'une agence (utilisé par le super administrateur)."""

    class Meta:
        model = Agency
        fields = ["id", "name", "address", "phone", "email", "status", "created_at"]
        read_only_fields = fields


class AgencyRegistrationSerializer(serializers.Serializer):
    """Inscription : crée l'agence (en attente) et son administrateur."""

    agency_name = serializers.CharField(max_length=150)
    agency_address = serializers.CharField(max_length=255, required=False, allow_blank=True)
    agency_phone = serializers.CharField(max_length=30, required=False, allow_blank=True)
    agency_email = serializers.EmailField(required=False, allow_blank=True)
    admin_username = serializers.CharField(max_length=150)
    admin_email = serializers.EmailField()
    admin_password = serializers.CharField(write_only=True)

    def validate_admin_username(self, value):
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError("Ce nom d'utilisateur existe déjà.")
        return value

    def validate_admin_email(self, value):
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("Cet email est déjà utilisé.")
        return value

    def validate_admin_password(self, value):
        try:
            validate_password(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(list(exc.messages))
        return value

    def create(self, validated_data):
        # Tout ou rien : si la création de l'admin échoue, l'agence n'est pas créée.
        with transaction.atomic():
            agency = Agency.objects.create(
                name=validated_data["agency_name"],
                address=validated_data.get("agency_address", ""),
                phone=validated_data.get("agency_phone", ""),
                email=validated_data.get("agency_email", ""),
            )
            User.objects.create_user(
                username=validated_data["admin_username"],
                email=validated_data["admin_email"],
                password=validated_data["admin_password"],
                role=User.Role.ADMIN,
                agency=agency,
            )
        return agency

    def to_representation(self, agency):
        return AgencySerializer(agency).data


ALLOWED_EMPLOYEE_ROLES = [User.Role.ADMIN, User.Role.MANAGER, User.Role.AGENT]


class EmployeeSerializer(serializers.ModelSerializer):
    """Lecture et modification d'un employé (le nom d'utilisateur ne change pas)."""

    class Meta:
        model = User
        fields = [
            "id", "username", "email", "first_name", "last_name",
            "role", "is_active", "date_joined",
        ]
        read_only_fields = ["id", "username", "is_active", "date_joined"]

    def validate_role(self, value):
        if value not in ALLOWED_EMPLOYEE_ROLES:
            raise serializers.ValidationError("Rôle non autorisé.")
        request = self.context.get("request")
        if (
            self.instance
            and request
            and self.instance.pk == request.user.pk
            and value != self.instance.role
        ):
            raise serializers.ValidationError(
                "Vous ne pouvez pas changer votre propre rôle."
            )
        return value


class EmployeeCreateSerializer(serializers.ModelSerializer):
    """Creation d'un employé : l'agence est celle de l'admin connecté."""


    password = serializers.CharField(write_only=True)

    class Meta:
        model = User
        fields = [
            "id", "username", "email", "first_name", "last_name", "role", "password",
        ]
        read_only_fields = ["id"]

    def validate_role(self, value):
        if value not in ALLOWED_EMPLOYEE_ROLES:
            raise serializers.ValidationError("Rôle non autorisé.")
        return value

    def validate_password(self, value):
        try:
            validate_password(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(list(exc.messages))
        return value

    def create(self, validated_data):
        agency = self.context["request"].user.agency
        return User.objects.create_user(agency=agency, **validated_data)


class PlanSerializer(serializers.ModelSerializer):
    class Meta:
        model = Plan
        fields = ["id", "code", "name", "price", "max_agents", "max_properties"]
        read_only_fields = fields


class PaymentSerializer(serializers.ModelSerializer):
    plan = serializers.SlugRelatedField(slug_field="code", read_only=True)
    plan_name = serializers.CharField(source="plan.name", read_only=True)

    class Meta:
        model = Payment
        fields = [
            "id", "plan", "plan_name", "amount", "status", "provider",
            "invoice_number", "created_at", "paid_at",
        ]
        read_only_fields = fields


class PaymentCreateSerializer(serializers.Serializer):
    """Choix d'un forfait par son code (starter, pro, enterprise)."""

    plan = serializers.SlugRelatedField(
        slug_field="code", queryset=Plan.objects.filter(is_active=True)
    )


class SimulatePaymentSerializer(serializers.Serializer):
    """Résultat choisi sur la page de paiement fictive."""

    result = serializers.ChoiceField(choices=["success", "failure"])

