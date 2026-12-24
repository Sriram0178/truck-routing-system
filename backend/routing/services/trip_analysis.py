
from datetime import datetime

from .geocoding import search_places, GeocodingError
from .route_service import get_route_options
from .checkpoint_service import generate_checkpoints
from .weather_service import (
    fetch_weather_for_checkpoints,
    fetch_weather_timeline,
)
from .risk_engine import (
    evaluate_checkpoints,
    calculate_checkpoint_risk,
)
from .recommendation import recommend_route


class TripAnalysisError(Exception):
    """Raised when complete trip analysis fails."""


def parse_departure_time(value):
    """Validate and parse a timezone-aware departure time."""

    if isinstance(value, datetime):
        departure = value

    elif isinstance(value, str):
        try:
            departure = datetime.fromisoformat(
                value.replace("Z", "+00:00")
            )
        except ValueError as exc:
            raise TripAnalysisError(
                "Invalid departure time. Use ISO 8601 format."
            ) from exc

    else:
        raise TripAnalysisError(
            "Departure time is required."
        )

    if (
        departure.tzinfo is None
        or departure.utcoffset() is None
    ):
        raise TripAnalysisError(
            "Departure time must include a timezone."
        )

    return departure


def public_location(location):
    """Return the location details needed by the frontend."""

    return {
        "name": location.get("name"),
        "display_name": location.get("display_name"),
        "latitude": location.get("latitude"),
        "longitude": location.get("longitude"),
    }

def attach_timeline_risk(timeline, load_weight_lb):
    """
    Calculate weather and load-based risk for every
    forecast hour at every checkpoint.
    """

    for checkpoint in timeline["checkpoints"]:

        for forecast in checkpoint["forecasts"]:

            weather = {
                "wind_speed_mph": forecast["wind_speed_mph"],
                "rain_inches_per_hour": (
                    forecast["rain_inches_per_hour"]
                ),
                "snowfall_inches_per_hour": (
                    forecast["snowfall_inches_per_hour"]
                ),
            }

            # Missing measurements must not be considered safe.
            if any(value is None for value in weather.values()):
                forecast["risk"] = None
                forecast["risk_status"] = "UNAVAILABLE"
                continue

            forecast["risk"] = calculate_checkpoint_risk(
                weather,
                load_weight_lb,
            )

            forecast["risk_status"] = "AVAILABLE"

    return timeline


def analyze_trip(
    origin_query,
    destination_query,
    departure_time,
    load_weight_lb,
    checkpoint_interval_miles=10,
    target_count=3,
):
    """
    Execute the complete weather-aware truck trip analysis.
    """

    departure = parse_departure_time(departure_time)

    # 1. Resolve locations.
    origin_results = search_places(
        origin_query,
        limit=1
    )

    if not origin_results:
        raise TripAnalysisError(
            f"Origin not found: {origin_query}"
        )

    destination_results = search_places(
        destination_query,
        limit=1
    )

    if not destination_results:
        raise TripAnalysisError(
            f"Destination not found: {destination_query}"
        )

    origin = origin_results[0]
    destination = destination_results[0]

    # 2. Generate alternative HGV routes.
    routes = get_route_options(
        origin,
        destination,
        target_count=target_count,
    )

    routes_for_recommendation = []
    route_details = {}

    # 3. Process every route independently.
    for route in routes:

        # Generate road checkpoints.
        checkpoints = generate_checkpoints(
            route,
            checkpoint_interval_miles,
            departure,
        )

        # Retrieve weather at each checkpoint ETA.
        weather_checkpoints = fetch_weather_for_checkpoints(
            checkpoints
        )

        # Apply weather and truck load rules.
        evaluated_checkpoints = evaluate_checkpoints(
            weather_checkpoints,
            load_weight_lb,
        )
        
        # Retrieve the 0–48-hour weather timeline.
        weather_timeline = fetch_weather_timeline(
        checkpoints,
        departure,
        hours=48,
        )

        # Apply risk calculations to every forecast hour.
        weather_timeline = attach_timeline_risk(
        weather_timeline,
        load_weight_lb,
       )


        route_id = route["route_id"]

        routes_for_recommendation.append({
            "route": route,
            "checkpoints": evaluated_checkpoints,
            
        })

        route_details[route_id] = {
            "route": route,
            "checkpoints": evaluated_checkpoints,
             "weather_timeline": weather_timeline,
        }

    # 4. Compare and rank all alternatives.
    recommendation = recommend_route(
        routes_for_recommendation
    )

    # 5. Construct the final route results in ranking order.
    final_routes = []

    for rank, analysis in enumerate(
        recommendation["ranked_routes"],
        start=1
    ):
        route_id = analysis["route_id"]

        original = route_details[route_id]["route"]
        checkpoints = route_details[route_id]["checkpoints"]

        final_routes.append({
            "route_id": route_id,
            "rank": rank,
            "distance_km": original["distance_km"],
            "distance_miles": analysis["distance_miles"],
            "duration_seconds": original["duration_seconds"],
            "duration_minutes": original["duration_minutes"],
            "geometry": original["geometry"],
            "analysis": analysis,
            "checkpoints": checkpoints,
            "weather_timeline": route_details[route_id][
            "weather_timeline"
            ],
            "is_recommended": (
                recommendation["recommended_route_id"]
                == route_id
            ),
        })

    # 6. Return the complete analysis.
    return {
        "status": recommendation["status"],
        "origin": public_location(origin),
        "destination": public_location(destination),
        "trip": {
            "departure_time": departure.isoformat(),
            "load_weight_lb": load_weight_lb,
            "checkpoint_interval_miles": (
                checkpoint_interval_miles
            ),
        },
        "route_count": len(final_routes),
        "recommendation": {
            "recommended_route_id": (
                recommendation["recommended_route_id"]
            ),
            "message": recommendation["message"],
        },
        "routes": final_routes,
    }
