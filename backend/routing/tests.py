
from django.test import SimpleTestCase

from .services.risk_engine import (
    classify_wind,
    classify_rain,
    classify_snow,
    calculate_checkpoint_risk,
    RiskCalculationError,
)


class WeatherRiskTests(SimpleTestCase):

    def test_wind_thresholds(self):
        cases = [
            (24.99, "LOW"),
            (25, "MODERATE"),
            (34.99, "MODERATE"),
            (35, "HIGH"),
            (44.99, "HIGH"),
            (45, "SEVERE"),
            (54.99, "SEVERE"),
            (55, "NO_TRAVEL"),
        ]

        for value, expected in cases:
            with self.subTest(wind=value):
                self.assertEqual(
                    classify_wind(value),
                    expected
                )

    def test_rain_thresholds(self):
        cases = [
            (0.09, "LOW"),
            (0.10, "MODERATE"),
            (0.249, "MODERATE"),
            (0.25, "HIGH"),
            (0.499, "HIGH"),
            (0.50, "SEVERE"),
            (1.00, "SEVERE"),
            (1.01, "NO_TRAVEL"),
        ]

        for value, expected in cases:
            with self.subTest(rain=value):
                self.assertEqual(
                    classify_rain(value),
                    expected
                )

    def test_snow_thresholds(self):
        cases = [
            (0.49, "LOW"),
            (0.5, "MODERATE"),
            (0.999, "MODERATE"),
            (1.0, "HIGH"),
            (1.999, "HIGH"),
            (2.0, "SEVERE"),
            (3.0, "SEVERE"),
            (3.01, "NO_TRAVEL"),
        ]

        for value, expected in cases:
            with self.subTest(snow=value):
                self.assertEqual(
                    classify_snow(value),
                    expected
                )

    def test_heavy_load_increases_wind_risk(self):
        weather = {
            "wind_speed_mph": 40,
            "rain_inches_per_hour": 0,
            "snowfall_inches_per_hour": 0,
        }

        result = calculate_checkpoint_risk(
            weather, 45000
        )

        self.assertEqual(
            result["overall_risk"],
            "SEVERE"
        )

    def test_load_rule_strictly_above_30000(self):
        weather = {
            "wind_speed_mph": 50,
            "rain_inches_per_hour": 0,
            "snowfall_inches_per_hour": 0,
        }

        exact_limit = calculate_checkpoint_risk(
            weather, 30000
        )

        above_limit = calculate_checkpoint_risk(
            weather, 30000.01
        )

        self.assertEqual(
            exact_limit["overall_risk"],
            "SEVERE"
        )

        self.assertEqual(
            above_limit["overall_risk"],
            "NO_TRAVEL"
        )

    def test_wind_55_is_no_travel_for_any_load(self):
        weather = {
            "wind_speed_mph": 55,
            "rain_inches_per_hour": 0,
            "snowfall_inches_per_hour": 0,
        }

        result = calculate_checkpoint_risk(
            weather, 1000
        )

        self.assertEqual(
            result["overall_risk"],
            "NO_TRAVEL"
        )

    def test_highest_weather_risk_wins(self):
        weather = {
            "wind_speed_mph": 20,
            "rain_inches_per_hour": 0.60,
            "snowfall_inches_per_hour": 0,
        }

        result = calculate_checkpoint_risk(
            weather, 10000
        )

        self.assertEqual(
            result["overall_risk"],
            "SEVERE"
        )

    def test_missing_weather_is_rejected(self):
        weather = {
            "wind_speed_mph": None,
            "rain_inches_per_hour": 0,
            "snowfall_inches_per_hour": 0,
        }

        with self.assertRaises(RiskCalculationError):
            calculate_checkpoint_risk(
                weather, 10000
            )

class RouteRecommendationTests(SimpleTestCase):

    def make_route(self, route_id, risks, duration=3600):
        """
        Create a small test route with 10-mile segments.
        """

        checkpoints = []

        for index, risk in enumerate(risks):
            checkpoints.append({
                "checkpoint_id": f"CP-{index:02d}",
                "distance_miles": index * 10,
                "risk": {
                    "overall_risk": risk
                }
            })

        return {
            "route": {
                "route_id": route_id,
                "duration_seconds": duration,
            },
            "checkpoints": checkpoints,
        }

    def test_fewest_severe_miles_has_first_priority(self):
        from .services.recommendation import recommend_route

        route_a = self.make_route(
            1, ["SEVERE", "LOW", "LOW"]
        )

        route_b = self.make_route(
            2, ["LOW", "HIGH", "LOW"]
        )

        result = recommend_route([route_a, route_b])

        self.assertEqual(
            result["recommended_route_id"], 2
        )

    def test_fewest_high_miles_has_second_priority(self):
        from .services.recommendation import recommend_route

        route_a = self.make_route(
            1, ["LOW", "HIGH", "LOW"]
        )

        route_b = self.make_route(
            2, ["LOW", "LOW", "LOW"]
        )

        result = recommend_route([route_a, route_b])

        self.assertEqual(
            result["recommended_route_id"], 2
        )

    def test_average_risk_has_third_priority(self):
        from .services.recommendation import recommend_route

        route_a = self.make_route(
            1, ["MODERATE", "MODERATE", "LOW"]
        )

        route_b = self.make_route(
            2, ["LOW", "LOW", "MODERATE"]
        )

        result = recommend_route([route_a, route_b])

        self.assertEqual(
            result["recommended_route_id"], 2
        )

    def test_shortest_duration_breaks_final_tie(self):
        from .services.recommendation import recommend_route

        route_a = self.make_route(
            1, ["LOW", "LOW", "LOW"], duration=5000
        )

        route_b = self.make_route(
            2, ["LOW", "LOW", "LOW"], duration=4000
        )

        result = recommend_route([route_a, route_b])

        self.assertEqual(
            result["recommended_route_id"], 2
        )

    def test_no_travel_route_is_never_recommended(self):
        from .services.recommendation import recommend_route

        unsafe_route = self.make_route(
            1, ["NO_TRAVEL", "LOW", "LOW"]
        )

        safe_route = self.make_route(
            2, ["LOW", "LOW", "LOW"]
        )

        result = recommend_route([
            unsafe_route,
            safe_route,
        ])

        self.assertEqual(
            result["recommended_route_id"], 2
        )

    def test_all_no_travel_returns_no_safe_route(self):
        from .services.recommendation import recommend_route

        route_a = self.make_route(
            1, ["NO_TRAVEL", "LOW", "LOW"]
        )

        route_b = self.make_route(
            2, ["LOW", "NO_TRAVEL", "LOW"]
        )

        result = recommend_route([route_a, route_b])

        self.assertEqual(result["status"], "NO_SAFE_ROUTE")

        self.assertIsNone(
            result["recommended_route_id"]
        )
