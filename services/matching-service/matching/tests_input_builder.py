from decimal import Decimal

from django.test import SimpleTestCase

from matching.services.input_builder import (
    SCORING_CATEGORIES,
    build_category_scores,
    build_required_checks,
    build_scoring_inputs,
    resolve_location_relation,
    resolve_property_type_relation,
)
from matching.services.scoring_configuration_service import (
    DEFAULT_WEIGHTS,
)
from matching.services.scoring_service import calculate_global_score


def make_property(**overrides):
    data = {
        "id": "property-1",
        "price": 2000,
        "surface": 100,
        "bedrooms": 3,
        "municipality": "Bab Ezzouar",
        "region": "Algiers",
        "property_type": "apartment",
        "features": {
            "parking": True,
            "balcony": True,
            "elevator": True,
        },
        "published": True,
        "available": True,
    }
    data.update(overrides)
    return data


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
        "preferred": ["balcony", "elevator"],
    },
}


class CategoryScoreTests(SimpleTestCase):

    def test_budget_score(self):
        profile = {
            "budget": {
                "minimum": 1000,
                "ideal": 2000,
                "maximum": 3000,
            }
        }

        cases = {
            1500: Decimal("50.00"),
            2000: Decimal("100.00"),
            2500: Decimal("50.00"),
            1000: Decimal("0.00"),
            4000: Decimal("0.00"),
        }

        for price, expected in cases.items():
            with self.subTest(price=price):
                scores = build_category_scores(
                    profile,
                    make_property(price=price),
                )
                self.assertEqual(scores["budget"], expected)

    def test_surface_score(self):
        profile = {
            "surface": {
                "minimum": 50,
                "ideal": 100,
                "maximum": 150,
            }
        }

        scores = build_category_scores(
            profile,
            make_property(surface=75),
        )

        self.assertEqual(scores["surface"], Decimal("50.00"))

    def test_bedrooms_score(self):
        profile = {
            "bedrooms": {
                "minimum": 1,
                "ideal": 3,
                "maximum": 5,
            }
        }

        cases = {
            3: Decimal("100.00"),
            2: Decimal("50.00"),
            5: Decimal("50.00"),
            0: Decimal("0.00"),
        }

        for bedrooms, expected in cases.items():
            with self.subTest(bedrooms=bedrooms):
                scores = build_category_scores(
                    profile,
                    make_property(bedrooms=bedrooms),
                )
                self.assertEqual(
                    scores["bedrooms"],
                    expected,
                )

    def test_location_scores(self):
        profile = {
            "location": {
                "municipality": "Bab Ezzouar",
                "region": "Algiers",
                "neighboring_municipalities": [
                    "Bordj El Kiffan"
                ],
            }
        }

        cases = [
            (
                make_property(),
                Decimal("100.00"),
            ),
            (
                make_property(
                    municipality="Bordj El Kiffan"
                ),
                Decimal("75.00"),
            ),
            (
                make_property(municipality="Hydra"),
                Decimal("50.00"),
            ),
            (
                make_property(
                    municipality="Oran Centre",
                    region="Oran",
                ),
                Decimal("0.00"),
            ),
            (
                {"id": "property-1"},
                None,
            ),
        ]

        for property_data, expected in cases:
            with self.subTest(property=property_data):
                scores = build_category_scores(
                    profile,
                    property_data,
                )
                self.assertEqual(
                    scores["location"],
                    expected,
                )

    def test_property_type_scores(self):
        profile = {"property_type": {"value": "apartment"}}

        cases = [
            ("apartment", Decimal("100.00")),
            ("studio", Decimal("50.00")),
            ("villa", Decimal("0.00")),
            (None, None),
        ]

        for property_type, expected in cases:
            with self.subTest(property_type=property_type):
                scores = build_category_scores(
                    profile,
                    make_property(
                        property_type=property_type
                    ),
                )
                self.assertEqual(
                    scores["property_type"],
                    expected,
                )

    def test_other_characteristics_average(self):
        profile = {
            "other_characteristics": {
                "required": ["parking"],
                "preferred": ["balcony", "elevator"],
            }
        }

        scores = build_category_scores(
            profile,
            make_property(
                features={
                    "parking": True,
                    "balcony": False,
                    "elevator": True,
                }
            ),
        )

        self.assertEqual(
            scores["other_characteristics"],
            Decimal("66.67"),
        )

    def test_unknown_preferred_feature_is_ignored(self):
        profile = {
            "other_characteristics": {
                "required": ["parking"],
                "preferred": ["balcony", "elevator"],
            }
        }

        scores = build_category_scores(
            profile,
            make_property(
                features={
                    "parking": True,
                    "balcony": False,
                    "elevator": None,
                }
            ),
        )

        self.assertEqual(
            scores["other_characteristics"],
            Decimal("50.00"),
        )

    def test_no_evaluable_features_returns_none(self):
        profile = {
            "other_characteristics": {
                "required": ["parking"],
                "preferred": ["balcony"],
            }
        }

        scores = build_category_scores(
            profile,
            make_property(features={}),
        )

        self.assertIsNone(
            scores["other_characteristics"]
        )

    def test_no_requested_features_returns_none(self):
        profile = {
            "other_characteristics": {
                "required": [],
                "preferred": [],
            }
        }

        scores = build_category_scores(
            profile,
            make_property(),
        )

        self.assertIsNone(
            scores["other_characteristics"]
        )

    def test_all_categories_are_always_present(self):
        scores = build_category_scores({}, {})

        self.assertEqual(
            list(scores),
            list(SCORING_CATEGORIES),
        )
        self.assertEqual(
            set(scores),
            set(DEFAULT_WEIGHTS),
        )
        self.assertTrue(
            all(score is None for score in scores.values())
        )

    def test_scores_can_be_combined_with_default_weights(self):
        scores = build_category_scores(
            FULL_PROFILE,
            make_property(
                features={
                    "parking": True,
                    "balcony": False,
                    "elevator": True,
                }
            ),
        )

        global_score = calculate_global_score(
            scores,
            DEFAULT_WEIGHTS,
        )

        self.assertEqual(
            global_score,
            Decimal("96.67"),
        )


class RelationResolutionTests(SimpleTestCase):

    def test_location_relation_is_unknown_without_regions(self):
        relation = resolve_location_relation(
            {
                "municipality": "Bab Ezzouar",
                "region": None,
            },
            {
                "municipality": "Hydra",
                "region": None,
            },
        )

        self.assertIsNone(relation)

    def test_location_relation_detects_neighbor(self):
        relation = resolve_location_relation(
            {
                "municipality": "Bab Ezzouar",
                "neighboring_municipalities": [
                    "Bordj El Kiffan"
                ],
            },
            {"municipality": "Bordj El Kiffan"},
        )

        self.assertEqual(
            relation,
            "neighboring_municipality",
        )

    def test_property_type_relation(self):
        cases = [
            ("apartment", "apartment", "exact"),
            ("apartment", "studio", "equivalent"),
            ("villa", "house", "equivalent"),
            ("apartment", "villa", "different"),
            (None, "villa", None),
        ]

        for requested, available, expected in cases:
            with self.subTest(
                requested=requested,
                available=available,
            ):
                self.assertEqual(
                    resolve_property_type_relation(
                        requested,
                        available,
                    ),
                    expected,
                )


class RequiredCriteriaTests(SimpleTestCase):

    def required_profile(self):
        profile = {
            category: dict(criteria)
            for category, criteria in FULL_PROFILE.items()
        }
        profile["budget"]["required"] = True
        profile["surface"]["required"] = True
        profile["bedrooms"]["required"] = True
        profile["location"]["required"] = True
        profile["property_type"]["required"] = True
        return profile

    def test_all_required_criteria_pass(self):
        checks = build_required_checks(
            self.required_profile(),
            make_property(),
        )

        self.assertEqual(checks, [True] * 6)

    def test_no_required_criteria_returns_empty_list(self):
        self.assertEqual(
            build_required_checks({}, {}),
            [],
        )

    def test_required_budget_outside_range_fails(self):
        checks = build_required_checks(
            self.required_profile(),
            make_property(price=4000),
        )

        self.assertFalse(checks[0])

    def test_missing_required_budget_fails(self):
        property_data = make_property()
        del property_data["price"]

        checks = build_required_checks(
            self.required_profile(),
            property_data,
        )

        self.assertFalse(checks[0])

    def test_missing_ideal_boundary_does_not_fail_required_budget(self):
        profile = {
            "budget": {
                "minimum": 1000,
                "maximum": 3000,
                "required": True,
            }
        }

        checks = build_required_checks(
            profile,
            make_property(price=2000),
        )
        scores = build_category_scores(
            profile,
            make_property(price=2000),
        )

        self.assertEqual(checks, [True])
        self.assertIsNone(scores["budget"])

    def test_missing_required_surface_fails(self):
        property_data = make_property()
        del property_data["surface"]

        checks = build_required_checks(
            self.required_profile(),
            property_data,
        )

        self.assertFalse(checks[1])

    def test_missing_required_bedrooms_fails(self):
        property_data = make_property()
        del property_data["bedrooms"]

        checks = build_required_checks(
            self.required_profile(),
            property_data,
        )

        self.assertFalse(checks[2])

    def test_unknown_required_location_fails(self):
        checks = build_required_checks(
            self.required_profile(),
            {"id": "property-1"},
        )

        self.assertFalse(checks[3])

    def test_required_location_outside_region_fails(self):
        checks = build_required_checks(
            self.required_profile(),
            make_property(
                municipality="Oran Centre",
                region="Oran",
            ),
        )

        self.assertFalse(checks[3])

    def test_required_location_neighboring_municipality_passes(self):
        checks = build_required_checks(
            self.required_profile(),
            make_property(municipality="Bordj El Kiffan"),
        )

        self.assertTrue(checks[3])

    def test_required_location_same_region_alone_fails(self):
        checks = build_required_checks(
            self.required_profile(),
            make_property(municipality="Hydra"),
        )

        self.assertFalse(checks[3])

    def test_unknown_required_property_type_fails(self):
        checks = build_required_checks(
            self.required_profile(),
            make_property(property_type=None),
        )

        self.assertFalse(checks[4])

    def test_equivalent_property_type_passes(self):
        checks = build_required_checks(
            self.required_profile(),
            make_property(property_type="studio"),
        )

        self.assertTrue(checks[4])

    def test_required_feature_must_be_present(self):
        profile = {
            "other_characteristics": {
                "required": ["parking"],
            }
        }

        cases = [
            ({}, False),
            ({"parking": False}, False),
            ({"parking": None}, False),
            ({"parking": True}, True),
        ]

        for features, expected in cases:
            with self.subTest(features=features):
                checks = build_required_checks(
                    profile,
                    make_property(features=features),
                )
                self.assertEqual(checks, [expected])

    def test_unknown_preferred_information_is_ignored(self):
        profile = {
            "location": {
                "municipality": "Bab Ezzouar",
                "required": False,
            }
        }
        property_data = {"id": "property-1"}

        checks = build_required_checks(
            profile,
            property_data,
        )
        scores = build_category_scores(
            profile,
            property_data,
        )

        self.assertEqual(checks, [])
        self.assertIsNone(scores["location"])


class ScoringInputTests(SimpleTestCase):

    def test_published_and_available_are_passed_through(self):
        inputs = build_scoring_inputs(
            {},
            {
                "id": "property-1",
                "published": False,
                "available": True,
            },
        )

        self.assertIs(inputs["published"], False)
        self.assertIs(inputs["available"], True)

    def test_missing_publication_status_is_none(self):
        inputs = build_scoring_inputs(
            {},
            {"id": "property-1"},
        )

        self.assertIsNone(inputs["published"])
        self.assertIsNone(inputs["available"])

    def test_input_contains_required_checks_and_scores(self):
        inputs = build_scoring_inputs(
            FULL_PROFILE,
            make_property(),
        )

        self.assertEqual(
            inputs["required_checks"],
            [True],
        )
        self.assertEqual(
            set(inputs["category_scores"]),
            set(SCORING_CATEGORIES),
        )
