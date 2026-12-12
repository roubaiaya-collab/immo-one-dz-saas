from uuid import uuid4

from matching.services.matching_orchestrator import (
    run_matching_for_client,
)
from matching.tests_auth_support import auth_headers


FULL_PROFILE = {
    "budget": {
        "minimum": 1000,
        "ideal": 2000,
        "maximum": 3000,
    },
    "location": {
        "municipality": "Bab Ezzouar",
        "region": "Algiers",
        "neighboring_municipalities": ["Bordj El Kiffan"],
    },
    "property_type": {
        "value": "apartment",
    },
    "surface": {
        "minimum": 50,
        "ideal": 100,
        "maximum": 150,
    },
    "bedrooms": {
        "minimum": 1,
        "ideal": 3,
        "maximum": 5,
    },
    "other_characteristics": {
        "required": ["parking"],
        "preferred": ["balcony"],
    },
}


def make_property(property_id=None, **overrides):
    data = {
        "id": str(property_id or uuid4()),
        "price": 2000,
        "surface": 100,
        "bedrooms": 3,
        "municipality": "Bab Ezzouar",
        "region": "Algiers",
        "property_type": "apartment",
        "features": {
            "parking": True,
            "balcony": True,
        },
        "published": True,
        "available": True,
    }
    data.update(overrides)
    return data


def create_recommendation(
    agency_id,
    client_id,
    property_data=None,
    profile=None,
):
    if property_data is None:
        property_data = make_property()

    return run_matching_for_client(
        agency_id=agency_id,
        client_id=client_id,
        client_profile=profile or FULL_PROFILE,
        properties=[property_data],
    )[0]


def agency_headers(agency_id, actor_id=None, role="agent", **claims):
    """Return an Authorization header carrying a signed test JWT.

    The name is kept for compatibility with earlier API tests. The agency
    and actor are now conveyed only by token claims.
    """
    return auth_headers(
        agency_id=agency_id,
        actor_id=actor_id,
        role=role,
        **claims,
    )
