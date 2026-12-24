
from unittest.mock import patch

from django.test import SimpleTestCase

from routing.services.trip_analysis import (
    analyze_trip,
    TripAnalysisError,
)


class TripAnalysisTests(SimpleTestCase):

    def setUp(self):

        self.origin = {
            "name": "Coimbatore",
            "display_name": "Coimbatore, Tamil Nadu, India",
            "latitude": 11.0168,
            "longitude": 76.9558,
        }

        self.destination = {
            "name": "Tiruppur",
            "display_name": "Tiruppur, Tamil Nadu, India",
            "latitude": 11.1085,
            "longitude": 77.3411,
        }

        self.route = {
            "route_id": 1,
            "distance_meters": 16093.44,
            "distance_km": 16.09,
            "duration_seconds": 3600,
            "duration_minutes": 60,
            "geometry": [
                [76.9558, 11.0168],
                [77.3411, 11.1085],
            ],
        }

        self.checkpoints = [
            {
                "checkpoint_id": "CP-00",
                "distance_miles": 0,
                "latitude": 11.0168,
                "longitude": 76.9558,
                "estimated_arrival": "2026-12-23T08:00:00+05:30",
                "weather": {
                    "wind_speed_mph": 10,
                    "rain_inches_per_hour": 0,
                    "snowfall_inches_per_hour": 0,
                },
            },
            {
                "checkpoint_id": "CP-01",
                "distance_miles": 10,
                "latitude": 11.1085,
                "longitude": 77.3411,
                "estimated_arrival": "2026-12-23T09:00:00+05:30",
                "weather": {
                    "wind_speed_mph": 15,
                    "rain_inches_per_hour": 0,
                    "snowfall_inches_per_hour": 0,
                },
            },
        ]

        self.evaluated_checkpoints = [
            {
                **checkpoint,
                "risk": {
                    "overall_risk": "LOW",
                    "risk_score": 1,
                },
            }
            for checkpoint in self.checkpoints
        ]

        self.route_metrics = {
            "route_id": 1,
            "distance_miles": 10,
            "duration_seconds": 3600,
            "duration_minutes": 60,
            "severe_miles": 0,
            "high_miles": 0,
            "no_travel_miles": 0,
            "average_risk": 1,
            "no_travel_detected": False,
            "safe_to_recommend": True,
        }

    @patch("routing.services.trip_analysis.recommend_route")
    @patch("routing.services.trip_analysis.evaluate_checkpoints")
    @patch("routing.services.trip_analysis.fetch_weather_timeline")
    @patch("routing.services.trip_analysis.fetch_weather_for_checkpoints")
    @patch("routing.services.trip_analysis.generate_checkpoints")
    @patch("routing.services.trip_analysis.get_route_options")
    @patch("routing.services.trip_analysis.search_places")
    
    def test_complete_trip_analysis(
        self,
        mock_search,
        mock_routes,
        mock_checkpoints,
        mock_weather,
        mock_timeline,
        mock_risk,
        mock_recommendation,
       
    ):

        mock_search.side_effect = [
            [self.origin],
            [self.destination],
        ]

        mock_routes.return_value = [self.route]

        mock_checkpoints.return_value = self.checkpoints

        mock_weather.return_value = self.checkpoints

        mock_risk.return_value = self.evaluated_checkpoints

       

        mock_recommendation.return_value = {
            "status": "SUCCESS",
            "recommended_route_id": 1,
            "message": "Route 1 is the safest alternative.",
            "ranked_routes": [self.route_metrics],
        }
        

        mock_timeline.return_value = {
            "start_time": "2026-12-23T08:00:00+05:30",
            "end_time": "2026-12-25T08:00:00+05:30",
            "step_hours": 1,
            "available_hours": list(range(49)),
            "checkpoints": [
               {
                 "checkpoint_id": "CP-00",
                 "latitude": 11.0168,
                 "longitude": 76.9558,
                 "forecasts": [
                     {
                       "offset_hours": 0,
                       "target_time": "2026-12-23T08:00:00+05:30",
                       "forecast_time": "2026-12-23T08:00:00+05:30",
                       "forecast_offset_minutes": 0,
                       "wind_speed_mph": 10,
                       "rain_inches_per_hour": 0,
                       "snowfall_inches_per_hour": 0,
                     }
                   ],
                 }
               ],
             }
        result = analyze_trip(
            origin_query="Coimbatore",
            destination_query="Tiruppur",
            departure_time="2026-12-23T08:00:00+05:30",
            load_weight_lb=35000,
            checkpoint_interval_miles=10,
            target_count=3,
        )

        self.assertEqual(result["status"], "SUCCESS")

        self.assertEqual(result["route_count"], 1)

        self.assertEqual(
            result["recommendation"]["recommended_route_id"],
            1,
        )

        self.assertTrue(result["routes"][0]["is_recommended"])

        self.assertEqual(
            len(result["routes"][0]["checkpoints"]),
            2,
        )

        mock_search.assert_called()

        mock_routes.assert_called_once()

        mock_weather.assert_called_once()

        mock_risk.assert_called_once()

        mock_recommendation.assert_called_once()

        mock_timeline.assert_called_once()
                
        mock_recommendation.assert_called_once()

    def test_naive_departure_time_is_rejected(self):

        with self.assertRaises(TripAnalysisError):

            analyze_trip(
                origin_query="Coimbatore",
                destination_query="Tiruppur",
                departure_time="2026-12-23T08:00:00",
                load_weight_lb=35000,
            )

    @patch("routing.services.trip_analysis.get_route_options")
    @patch(
        "routing.services.trip_analysis.search_places",
        return_value=[],
    )
    def test_missing_origin_is_rejected(
        self,
        mock_search,
        mock_routes,
    ):

        with self.assertRaises(TripAnalysisError):

            analyze_trip(
                origin_query="Unknown Location",
                destination_query="Tiruppur",
                departure_time="2026-12-23T08:00:00+05:30",
                load_weight_lb=35000,
            )

        mock_routes.assert_not_called()
