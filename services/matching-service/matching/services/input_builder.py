"""
Build scoring inputs from a client search profile and a property.

No client or property models exist in this service yet. Both inputs are
plain dictionaries supplied by the caller (tests, a future API, or a
future integration with the Clients and Properties services).

Client search profile contract
------------------------------

::

    {
        "budget": {
            "minimum": 2000000,
            "ideal": 3500000,
            "maximum": 5000000,
            "required": True,
        },
        "surface": {
            "minimum": 50,
            "ideal": 90,
            "maximum": 130,
            "required": False,
        },
        "bedrooms": {
            "minimum": 1,
            "ideal": 3,
            "maximum": 5,
            "required": False,
        },
        "location": {
            "municipality": "Bab Ezzouar",
            "region": "Algiers",
            "neighboring_municipalities": ["Bordj El Kiffan"],
            "required": True,
        },
        "property_type": {
            "value": "apartment",
            "required": False,
        },
        "other_characteristics": {
            "required": ["parking"],
            "preferred": ["balcony", "elevator"],
        },
    }

Every category is optional. ``required`` defaults to ``False``.

- ``budget``, ``surface`` and ``bedrooms`` use the existing range rules
  (``minimum < ideal < maximum`` for budget and surface, and
  ``minimum <= ideal <= maximum`` for bedrooms).
- ``location`` uses a small comparison of municipality and region names.
  A property is in a neighboring municipality only when the profile
  explicitly lists that municipality in ``neighboring_municipalities``.
- ``property_type`` uses a short, predefined equivalence list
  (for now: apartment/studio and villa/house).
- ``other_characteristics`` lists requested feature names. Features in
  ``required`` must be present; features in ``preferred`` only affect
  the score. Unknown feature values are ignored.

Property data contract
----------------------

::

    {
        "id": "7f1c...",
        "price": 3200000,
        "surface": 85,
        "bedrooms": 3,
        "municipality": "Bab Ezzouar",
        "region": "Algiers",
        "property_type": "apartment",
        "features": {
            "parking": True,
            "balcony": False,
            "elevator": True,
        },
        "published": True,
        "available": True,
    }

``id`` is required by the matching orchestration service but is not
used by the scoring builder. ``features`` values must be booleans.
``published`` and ``available`` must be booleans to be eligible.

Required criteria are checked with simple, documented assumptions:

- required budget, surface or bedrooms: the property value must be
  inside the inclusive ``minimum``/``maximum`` range;
- required location: the property must be in the requested municipality
  or in an explicitly listed neighboring municipality. Being in the same
  region alone is not sufficient;
- required property type: the relation must be ``exact`` or
  ``equivalent``;
- required feature: the property must explicitly have it (``True``).

Missing or unknown required information always fails the criterion.
Unknown preferred information is ignored.
"""

from decimal import Decimal, InvalidOperation, ROUND_HALF_UP

from matching.services.scoring_service import (
    calculate_bedrooms_score,
    calculate_feature_score,
    calculate_location_score,
    calculate_property_type_score,
    calculate_range_score,
)


SCORING_CATEGORIES = (
    "budget",
    "location",
    "property_type",
    "surface",
    "bedrooms",
    "other_characteristics",
)

# Minimal predefined equivalence list. Two property types in the same
# group are considered "equivalent" by the scoring rules.
EQUIVALENT_PROPERTY_TYPE_GROUPS = (
    frozenset({"apartment", "studio"}),
    frozenset({"villa", "house"}),
)


def _as_decimal(value):
    """
    Convert a value to a finite Decimal, or return None.
    """

    if value is None:
        return None

    try:
        number = Decimal(str(value))
    except (InvalidOperation, TypeError, ValueError):
        return None

    if not number.is_finite():
        return None

    return number


def _normalise_name(value):
    if not isinstance(value, str):
        return None

    value = value.strip().lower()
    return value or None


def _normalise_names(values):
    if not isinstance(values, (list, tuple, set)):
        return []

    names = []
    for value in values:
        name = _normalise_name(value)
        if name is not None and name not in names:
            names.append(name)

    return names


def _is_required(criteria):
    return (
        isinstance(criteria, dict)
        and criteria.get("required") is True
    )


def _is_within_range(value, minimum, maximum):
    value = _as_decimal(value)
    minimum = _as_decimal(minimum)
    maximum = _as_decimal(maximum)

    if value is None or minimum is None or maximum is None:
        return False

    return minimum <= value <= maximum


def _range_category_score(criteria, value):
    if not isinstance(criteria, dict):
        return None

    return calculate_range_score(
        value,
        criteria.get("minimum"),
        criteria.get("ideal"),
        criteria.get("maximum"),
    )


def _bedrooms_category_score(criteria, value):
    if not isinstance(criteria, dict):
        return None

    return calculate_bedrooms_score(
        value,
        criteria.get("minimum"),
        criteria.get("ideal"),
        criteria.get("maximum"),
    )


def resolve_location_relation(profile_location, property_data):
    """
    Determine the location relation between the profile and property.

    Returns one of the values accepted by ``calculate_location_score``,
    or None when the relation cannot be determined.
    """

    if (
        not isinstance(profile_location, dict)
        or not isinstance(property_data, dict)
    ):
        return None

    requested_municipality = _normalise_name(
        profile_location.get("municipality")
    )
    requested_region = _normalise_name(
        profile_location.get("region")
    )
    neighboring_municipalities = _normalise_names(
        profile_location.get("neighboring_municipalities")
    )

    property_municipality = _normalise_name(
        property_data.get("municipality")
    )
    property_region = _normalise_name(
        property_data.get("region")
    )

    if requested_municipality and property_municipality:
        if property_municipality == requested_municipality:
            return "requested_municipality"
        if property_municipality in neighboring_municipalities:
            return "neighboring_municipality"

    if requested_region and property_region:
        if property_region == requested_region:
            return "same_region"
        return "outside_desired_region"

    return None


def resolve_property_type_relation(requested_type, property_type):
    """
    Determine the property type relation.

    Returns ``exact``, ``equivalent``, ``different`` or None when the
    relation cannot be determined.
    """

    requested_type = _normalise_name(requested_type)
    property_type = _normalise_name(property_type)

    if requested_type is None or property_type is None:
        return None

    if requested_type == property_type:
        return "exact"

    for group in EQUIVALENT_PROPERTY_TYPE_GROUPS:
        if requested_type in group and property_type in group:
            return "equivalent"

    return "different"


def _location_category_score(profile_location, property_data):
    if not isinstance(profile_location, dict):
        return None

    relation = resolve_location_relation(
        profile_location,
        property_data,
    )

    return calculate_location_score(relation)


def _property_type_category_score(profile_type, property_data):
    if not isinstance(profile_type, dict):
        return None

    relation = resolve_property_type_relation(
        profile_type.get("value"),
        property_data.get("property_type")
        if isinstance(property_data, dict)
        else None,
    )

    return calculate_property_type_score(relation)


def _property_features(property_data):
    if not isinstance(property_data, dict):
        return {}

    features = property_data.get("features")
    if not isinstance(features, dict):
        return {}

    normalised_features = {}
    for name, value in features.items():
        normalised_name = _normalise_name(name)
        if normalised_name is not None:
            normalised_features[normalised_name] = value

    return normalised_features


def _requested_feature_names(profile_features):
    if not isinstance(profile_features, dict):
        return []

    names = _normalise_names(profile_features.get("required"))
    for name in _normalise_names(profile_features.get("preferred")):
        if name not in names:
            names.append(name)

    return names


def calculate_characteristics_score(
    profile_features,
    property_data,
):
    """
    Calculate the average score of the requested, evaluable features.

    Required and preferred features are both included. Unknown
    availability values are ignored. Returns None when no feature can
    be evaluated.
    """

    if not isinstance(profile_features, dict):
        return None

    available_features = _property_features(property_data)
    scores = []

    for name in _requested_feature_names(profile_features):
        score = calculate_feature_score(
            True,
            available_features.get(name),
        )
        if score is not None:
            scores.append(score)

    if not scores:
        return None

    average = sum(scores) / Decimal(len(scores))

    return average.quantize(
        Decimal("0.01"),
        rounding=ROUND_HALF_UP,
    )


def build_category_scores(client_profile, property_data):
    """
    Build the six category scores expected by the scoring engine.

    Every category is always present; it is None when the category is
    not requested or cannot be evaluated.
    """

    profile = (
        client_profile
        if isinstance(client_profile, dict)
        else {}
    )
    property_data = (
        property_data
        if isinstance(property_data, dict)
        else {}
    )

    return {
        "budget": _range_category_score(
            profile.get("budget"),
            property_data.get("price"),
        ),
        "location": _location_category_score(
            profile.get("location"),
            property_data,
        ),
        "property_type": _property_type_category_score(
            profile.get("property_type"),
            property_data,
        ),
        "surface": _range_category_score(
            profile.get("surface"),
            property_data.get("surface"),
        ),
        "bedrooms": _bedrooms_category_score(
            profile.get("bedrooms"),
            property_data.get("bedrooms"),
        ),
        "other_characteristics": calculate_characteristics_score(
            profile.get("other_characteristics"),
            property_data,
        ),
    }


def build_required_checks(client_profile, property_data):
    """
    Build the list of mandatory criteria results.

    Each item is True or False. Missing or unknown information is
    treated as a failed mandatory criterion.
    """

    profile = (
        client_profile
        if isinstance(client_profile, dict)
        else {}
    )
    property_data = (
        property_data
        if isinstance(property_data, dict)
        else {}
    )

    checks = []

    budget = profile.get("budget")
    if _is_required(budget):
        checks.append(
            _is_within_range(
                property_data.get("price"),
                budget.get("minimum"),
                budget.get("maximum"),
            )
        )

    surface = profile.get("surface")
    if _is_required(surface):
        checks.append(
            _is_within_range(
                property_data.get("surface"),
                surface.get("minimum"),
                surface.get("maximum"),
            )
        )

    bedrooms = profile.get("bedrooms")
    if _is_required(bedrooms):
        checks.append(
            _is_within_range(
                property_data.get("bedrooms"),
                bedrooms.get("minimum"),
                bedrooms.get("maximum"),
            )
        )

    location = profile.get("location")
    if _is_required(location):
        relation = resolve_location_relation(
            location,
            property_data,
        )
        checks.append(
            relation in (
                "requested_municipality",
                "neighboring_municipality",
            )
        )

    property_type = profile.get("property_type")
    if _is_required(property_type):
        relation = resolve_property_type_relation(
            property_type.get("value"),
            property_data.get("property_type"),
        )
        checks.append(
            relation in ("exact", "equivalent")
        )

    profile_features = profile.get("other_characteristics")
    if isinstance(profile_features, dict):
        available_features = _property_features(property_data)
        for name in _normalise_names(
            profile_features.get("required")
        ):
            checks.append(
                available_features.get(name) is True
            )

    return checks


def build_scoring_inputs(client_profile, property_data):
    """
    Build everything the compatibility engine needs for one property.
    """

    property_data = (
        property_data
        if isinstance(property_data, dict)
        else {}
    )

    return {
        "published": property_data.get("published"),
        "available": property_data.get("available"),
        "required_checks": build_required_checks(
            client_profile,
            property_data,
        ),
        "category_scores": build_category_scores(
            client_profile,
            property_data,
        ),
    }
