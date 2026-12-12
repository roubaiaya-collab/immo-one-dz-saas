
from decimal import Decimal, ROUND_HALF_UP


def calculate_range_score(
    value,
    minimum,
    ideal,
    maximum
):
    """
    Calculate a score from 0 to 100 using
    minimum, ideal and maximum boundaries.

    Returns None when the category cannot be evaluated.
    """
    #calculate range score based on budget and surface
    # Missing information: category cannot be evaluated.
    if any(
        item is None
        for item in (value, minimum, ideal, maximum)
    ):
        return None

    value = Decimal(str(value))
    minimum = Decimal(str(minimum))
    ideal = Decimal(str(ideal))
    maximum = Decimal(str(maximum))

    # Validate the profile boundaries.
    if not minimum < ideal < maximum:
        raise ValueError(
            "Expected minimum < ideal < maximum."
        )

    # Outside or exactly on the boundaries.
    if value <= minimum or value >= maximum:
        return Decimal("0.00")

    # Between minimum and ideal.
    if value <= ideal:
        score = (
            (value - minimum)
            / (ideal - minimum)
        ) * Decimal("100")

    # Between ideal and maximum.
    else:
        score = (
            (maximum - value)
            / (maximum - ideal)
        ) * Decimal("100")

    return score.quantize(
        Decimal("0.01"),
        rounding=ROUND_HALF_UP
    )


def calculate_location_score(location_relation):
    """
    Calculate the location score based on
    the predefined geographical relationship.
    """

    if location_relation is None:
        return None

    location_scores = {
        "requested_municipality": Decimal("100.00"),
        "neighboring_municipality": Decimal("75.00"),
        "same_region": Decimal("50.00"),
        "outside_desired_region": Decimal("0.00"),
    }

    if location_relation not in location_scores:
        raise ValueError("Invalid location relation.")

    return location_scores[location_relation]


def calculate_property_type_score(type_relation):
    """
    Calculate the property type compatibility score.
    """

    if type_relation is None:
        return None

    type_scores = {
        "exact": Decimal("100.00"),
        "equivalent": Decimal("50.00"),
        "different": Decimal("0.00"),
    }

    if type_relation not in type_scores:
        raise ValueError("Invalid property type relation.")

    return type_scores[type_relation]

def calculate_bedrooms_score(value, minimum, ideal, maximum):
    """
    Calculate the bedroom compatibility score.
    """

    if any(item is None for item in (value, minimum, ideal, maximum)):
        return None

    if not minimum <= ideal <= maximum:
        raise ValueError("Expected minimum <= ideal <= maximum.")

    if value < minimum or value > maximum:
        return Decimal("0.00")

    if value == ideal:
        return Decimal("100.00")

    if value == minimum or value == maximum:
        return Decimal("50.00")

    return Decimal("50.00")

def calculate_feature_score(requested, available):
    """
    Calculate the score for one requested property feature.

    Returns None when the feature cannot be evaluated.
    """

    if requested is None or available is None:
        return None

    if not requested:
        return None

    return Decimal("100.00") if available else Decimal("0.00")

def calculate_global_score(category_scores, category_weights):
    """
    Calculate the global compatibility score.

    Only evaluable categories contribute to the result.
    Their weights are automatically normalized.

    Returns None when no category is evaluable.
    """

    if set(category_scores) != set(category_weights):
        raise ValueError(
            "Scores and weights must contain the same categories."
        )

    total_weight = Decimal("0")
    weighted_score = Decimal("0")

    for category, score in category_scores.items():

        weight = Decimal(str(category_weights[category]))

        if weight < 0:
            raise ValueError("Weights cannot be negative.")

        if weight > 100:
            raise ValueError("Weights cannot exceed 100.")

        if score is None:
            continue

        score = Decimal(str(score))

        if not Decimal("0") <= score <= Decimal("100"):
            raise ValueError("Scores must be between 0 and 100.")

        weighted_score += score * weight
        total_weight += weight

    if total_weight == 0:
        return None

    global_score = weighted_score / total_weight

    return global_score.quantize(
        Decimal("0.01"),
        rounding=ROUND_HALF_UP
    )

def is_score_eligible(score):
    """
    Check whether a compatibility score meets
    the minimum recommendation threshold.
    """

    if score is None:
        return False

    score = Decimal(str(score))

    return score >= Decimal("50")

def check_required_criteria(required_checks):
    """
    Check whether all required criteria are satisfied.

    Each value must be:
    - True: criterion is satisfied.
    - False: criterion is not satisfied.
    - None: required information is unknown.

    Returns True only when all criteria are satisfied.
    """

    if not required_checks:
        return True

    return all(result is True for result in required_checks)

def is_property_eligible(published, available):
    """
    Check whether a property is published and available.
    """
    return published is True and available is True
