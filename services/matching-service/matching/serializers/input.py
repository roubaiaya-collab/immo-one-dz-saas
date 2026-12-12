from rest_framework import serializers

from matching.models import Recommendation


class RangeCriterionSerializer(serializers.Serializer):
    minimum = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        required=False,
        allow_null=True,
        min_value=0,
    )
    ideal = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        required=False,
        allow_null=True,
        min_value=0,
    )
    maximum = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        required=False,
        allow_null=True,
        min_value=0,
    )
    required = serializers.BooleanField(default=False)

    def validate(self, attrs):
        minimum = attrs.get("minimum")
        ideal = attrs.get("ideal")
        maximum = attrs.get("maximum")

        if (
            minimum is not None
            and maximum is not None
            and minimum > maximum
        ):
            raise serializers.ValidationError(
                "minimum must not be greater than maximum."
            )

        if (
            minimum is not None
            and ideal is not None
            and maximum is not None
            and not minimum < ideal < maximum
        ):
            raise serializers.ValidationError(
                "Expected minimum < ideal < maximum."
            )

        return attrs


class BedroomsCriterionSerializer(serializers.Serializer):
    minimum = serializers.IntegerField(
        required=False,
        allow_null=True,
        min_value=0,
    )
    ideal = serializers.IntegerField(
        required=False,
        allow_null=True,
        min_value=0,
    )
    maximum = serializers.IntegerField(
        required=False,
        allow_null=True,
        min_value=0,
    )
    required = serializers.BooleanField(default=False)

    def validate(self, attrs):
        minimum = attrs.get("minimum")
        ideal = attrs.get("ideal")
        maximum = attrs.get("maximum")

        if (
            minimum is not None
            and maximum is not None
            and minimum > maximum
        ):
            raise serializers.ValidationError(
                "minimum must not be greater than maximum."
            )

        if (
            minimum is not None
            and ideal is not None
            and maximum is not None
            and not minimum <= ideal <= maximum
        ):
            raise serializers.ValidationError(
                "Expected minimum <= ideal <= maximum."
            )

        return attrs


class LocationCriterionSerializer(serializers.Serializer):
    municipality = serializers.CharField(
        required=False,
        allow_blank=True,
        allow_null=True,
    )
    region = serializers.CharField(
        required=False,
        allow_blank=True,
        allow_null=True,
    )
    neighboring_municipalities = serializers.ListField(
        child=serializers.CharField(allow_blank=False),
        required=False,
    )
    required = serializers.BooleanField(default=False)


class PropertyTypeCriterionSerializer(serializers.Serializer):
    value = serializers.CharField(
        required=False,
        allow_blank=True,
        allow_null=True,
    )
    required = serializers.BooleanField(default=False)


class OtherCharacteristicsCriterionSerializer(serializers.Serializer):
    required = serializers.ListField(
        child=serializers.CharField(allow_blank=False),
        required=False,
    )
    preferred = serializers.ListField(
        child=serializers.CharField(allow_blank=False),
        required=False,
    )


class ClientProfileSerializer(serializers.Serializer):
    budget = RangeCriterionSerializer(required=False)
    location = LocationCriterionSerializer(required=False)
    property_type = PropertyTypeCriterionSerializer(required=False)
    surface = RangeCriterionSerializer(required=False)
    bedrooms = BedroomsCriterionSerializer(required=False)
    other_characteristics = (
        OtherCharacteristicsCriterionSerializer(required=False)
    )


class PropertyInputSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    price = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        required=False,
        allow_null=True,
        min_value=0,
    )
    surface = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        required=False,
        allow_null=True,
        min_value=0,
    )
    bedrooms = serializers.IntegerField(
        required=False,
        allow_null=True,
        min_value=0,
    )
    municipality = serializers.CharField(
        required=False,
        allow_blank=True,
        allow_null=True,
    )
    region = serializers.CharField(
        required=False,
        allow_blank=True,
        allow_null=True,
    )
    property_type = serializers.CharField(
        required=False,
        allow_blank=True,
        allow_null=True,
    )
    features = serializers.DictField(
        child=serializers.BooleanField(allow_null=True),
        required=False,
    )
    published = serializers.BooleanField()
    available = serializers.BooleanField()


class MatchingRunSerializer(serializers.Serializer):
    # Accepted only for backward compatibility with Phase 2 clients. It is
    # never trusted: the view requires it to equal the JWT agency claim and
    # always uses the token value.
    agency_id = serializers.UUIDField(required=False)
    client_id = serializers.UUIDField()
    client_profile = ClientProfileSerializer()
    properties = PropertyInputSerializer(
        many=True,
        allow_empty=False,
    )


class RecommendationFilterSerializer(serializers.Serializer):
    client_id = serializers.UUIDField(required=False)
    property_id = serializers.UUIDField(required=False)
    compatibility_state = serializers.ChoiceField(
        choices=Recommendation.CompatibilityState.choices,
        required=False,
    )
    commercial_status = serializers.ChoiceField(
        choices=Recommendation.CommercialStatus.choices,
        required=False,
    )
    is_converted = serializers.BooleanField(required=False)


class CommercialStatusUpdateSerializer(serializers.Serializer):
    commercial_status = serializers.ChoiceField(
        choices=Recommendation.CommercialStatus.choices,
    )


class RejectionRequestSerializer(serializers.Serializer):
    reason_id = serializers.UUIDField()
    comment = serializers.CharField(
        required=False,
        allow_blank=True,
        allow_null=True,
        max_length=2000,
    )
