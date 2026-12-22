
RISK_ORDER = {
    "LOW": 1,
    "MODERATE": 2,
    "HIGH": 3,
    "SEVERE": 4,
    "NO_TRAVEL": 5,
}


class RecommendationError(Exception):
    """Raised when route recommendation cannot be calculated."""


def analyze_route(route, checkpoints):
    """
    Calculate risk mileage and average risk for one route.

    Each checkpoint's risk represents the road segment
    from that checkpoint to the next checkpoint.
    """

    if not isinstance(route, dict):
        raise RecommendationError("Invalid route data.")

    if not isinstance(checkpoints, list) or len(checkpoints) < 2:
        raise RecommendationError(
            "At least two checkpoints are required."
        )

    route_id = route.get("route_id")

    duration = route.get("duration_seconds")

    if (
        isinstance(duration, bool)
        or not isinstance(duration, (int, float))
        or duration < 0
    ):
        raise RecommendationError("Invalid route duration.")

    distances = []

    for checkpoint in checkpoints:
        distance = checkpoint.get("distance_miles")

        if (
            isinstance(distance, bool)
            or not isinstance(distance, (int, float))
            or distance < 0
        ):
            raise RecommendationError(
                "Invalid checkpoint distance."
            )

        distances.append(float(distance))

    if distances[0] != 0:
        raise RecommendationError(
            "The first checkpoint must be at zero miles."
        )

    if any(
        distances[i] >= distances[i + 1]
        for i in range(len(distances) - 1)
    ):
        raise RecommendationError(
            "Checkpoint distances must increase strictly."
        )

    severe_miles = 0.0
    high_miles = 0.0
    no_travel_miles = 0.0

    weighted_risk = 0.0
    total_miles = distances[-1]

    no_travel_checkpoint = False

    for index, checkpoint in enumerate(checkpoints):

        risk_data = checkpoint.get("risk")

        if not isinstance(risk_data, dict):
            raise RecommendationError(
                "Missing risk information for a checkpoint."
            )

        risk_level = risk_data.get("overall_risk")

        if risk_level not in RISK_ORDER:
            raise RecommendationError(
                f"Invalid risk level: {risk_level}"
            )

        if risk_level == "NO_TRAVEL":
            no_travel_checkpoint = True

        # The last checkpoint represents the destination
        # and therefore has no additional segment mileage.
        if index == len(checkpoints) - 1:
            continue

        segment_miles = (
            distances[index + 1] - distances[index]
        )

        if risk_level == "SEVERE":
            severe_miles += segment_miles

        elif risk_level == "HIGH":
            high_miles += segment_miles

        elif risk_level == "NO_TRAVEL":
            no_travel_miles += segment_miles

        weighted_risk += (
            RISK_ORDER[risk_level] * segment_miles
        )

    if total_miles <= 0:
        raise RecommendationError(
            "Route must have a positive distance."
        )

    average_risk = weighted_risk / total_miles

    return {
        "route_id": route_id,
        "distance_miles": round(total_miles, 2),
        "duration_seconds": duration,
        "duration_minutes": round(duration / 60, 2),
        "severe_miles": round(severe_miles, 2),
        "high_miles": round(high_miles, 2),
        "no_travel_miles": round(no_travel_miles, 2),
        "average_risk": round(average_risk, 3),
        "no_travel_detected": no_travel_checkpoint,
        "safe_to_recommend": not no_travel_checkpoint,
    }


def recommend_route(routes_with_checkpoints):
    """
    Compare alternative routes and recommend the safest
    available route.

    Input format:
    [
        {
            "route": route_dictionary,
            "checkpoints": evaluated_checkpoint_list
        }
    ]
    """

    if not isinstance(routes_with_checkpoints, list):
        raise RecommendationError(
            "Routes must be provided as a list."
        )

    if not routes_with_checkpoints:
        raise RecommendationError(
            "At least one route is required."
        )

    analyzed_routes = []
    seen_ids = set()

    for item in routes_with_checkpoints:

        if not isinstance(item, dict):
            raise RecommendationError("Invalid route entry.")

        metrics = analyze_route(
            item.get("route"),
            item.get("checkpoints")
        )

        route_id = metrics["route_id"]

        if route_id is None:
            raise RecommendationError("Route ID is missing.")

        if route_id in seen_ids:
            raise RecommendationError("Duplicate route ID.")

        seen_ids.add(route_id)

        analyzed_routes.append(metrics)

    # Unsafe routes always appear after safe routes.
    # Within each group, follow the assessment's priority.
    analyzed_routes.sort(
        key=lambda route: (
            route["no_travel_detected"],
            route["severe_miles"],
            route["high_miles"],
            route["average_risk"],
            route["duration_seconds"],
            str(route["route_id"]),
        )
    )

    safe_routes = [
        route for route in analyzed_routes
        if route["safe_to_recommend"]
    ]

    if not safe_routes:
        return {
            "status": "NO_SAFE_ROUTE",
            "recommended_route_id": None,
            "message": (
                "No safe route is available. "
                "All alternatives contain No Travel conditions."
            ),
            "ranked_routes": analyzed_routes,
        }

    recommended = safe_routes[0]

    return {
        "status": "SUCCESS",
        "recommended_route_id": recommended["route_id"],
        "message": (
            f"Route {recommended['route_id']} is the "
            "safest available alternative."
        ),
        "ranked_routes": analyzed_routes,
    }
