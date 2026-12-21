
import requests

from django.conf import settings


class RoutingError(Exception):
    """Raised when route generation fails."""


def _get_coordinates(location):
    """
    Convert a location dictionary into [longitude, latitude].
    """

    if not isinstance(location, dict):
        raise ValueError("Location must be a dictionary.")

    latitude = location.get("latitude")
    longitude = location.get("longitude")

    if not isinstance(latitude, (int, float)):
        raise ValueError("Invalid latitude.")

    if not isinstance(longitude, (int, float)):
        raise ValueError("Invalid longitude.")

    if not -90 <= latitude <= 90:
        raise ValueError("Latitude must be between -90 and 90.")

    if not -180 <= longitude <= 180:
        raise ValueError("Longitude must be between -180 and 180.")

    return [longitude, latitude]


def get_route_options(origin, destination, target_count=3):
    """
    Generate alternative heavy goods vehicle routes.

    Args:
        origin: Dictionary containing latitude and longitude.
        destination: Dictionary containing latitude and longitude.
        target_count: Desired number of route options (maximum 3).

    Returns:
        List of route dictionaries.
    """

    if not 1 <= target_count <= 3:
        raise ValueError("Target count must be between 1 and 3.")

    if not settings.ORS_API_KEY:
        raise RoutingError("OpenRouteService API key is missing.")

    origin_coordinates = _get_coordinates(origin)
    destination_coordinates = _get_coordinates(destination)

    url = (
        f"{settings.ORS_DIRECTIONS_URL}/"
        "driving-hgv/geojson"
    )

    headers = {
        "Authorization": settings.ORS_API_KEY,
        "Content-Type": "application/json",
        "Accept": "application/geo+json",
    }

    payload = {
        "coordinates": [
            origin_coordinates,
            destination_coordinates,
        ],
        "preference": "recommended",
        "instructions": False,
        "geometry": True,
        "units": "m",
        "alternative_routes": {
            "target_count": target_count,
            "share_factor": 0.6,
            "weight_factor": 1.4,
        },
    }

    try:
        response = requests.post(
            url,
            json=payload,
            headers=headers,
            timeout=45,
        )

    except requests.Timeout as exc:
        raise RoutingError(
            "Routing service timed out."
        ) from exc

    except requests.RequestException as exc:
        raise RoutingError(
            f"Could not connect to routing service: {exc}"
        ) from exc

    try:
        data = response.json()
    except ValueError as exc:
        raise RoutingError(
            "Routing service returned an invalid response."
        ) from exc

    if not response.ok:
        error_data = data.get("error", {})
        error_message = (
            error_data.get("message")
            if isinstance(error_data, dict)
            else None
        )

        if response.status_code in (401, 403):
            raise RoutingError(
                "Routing API authentication failed. "
                "Check your API key and account access."
            )

        if response.status_code == 429:
            raise RoutingError(
                "Routing API request quota exceeded."
            )

        raise RoutingError(
            f"Routing API error {response.status_code}: "
            f"{error_message or 'Route request failed.'}"
        )

    features = data.get("features", [])

    if not features:
        raise RoutingError(
            "No routes were returned by the routing service."
        )

    routes = []

    for index, feature in enumerate(features, start=1):

        properties = feature.get("properties", {})
        summary = properties.get("summary", {})
        geometry = feature.get("geometry", {})

        coordinates = geometry.get("coordinates", [])

        distance = summary.get("distance")
        duration = summary.get("duration")

        if not coordinates or distance is None or duration is None:
            continue

        if not isinstance(distance, (int, float)):
            continue

        if not isinstance(duration, (int, float)):
            continue

        routes.append({
            "route_id": index,
            "distance_meters": distance,
            "distance_km": round(distance / 1000, 2),
            "duration_seconds": duration,
            "duration_minutes": round(duration / 60, 2),
            "geometry": coordinates,
        })

    if not routes:
        raise RoutingError(
            "The routing service did not return valid route data."
        )

    return routes
