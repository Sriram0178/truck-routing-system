
import requests

from django.conf import settings


class GeocodingError(Exception):
    """Raised when a location search fails."""


def search_places(query, limit=5):
    """
    Search for a place using the HeiGIT Photon geocoding API.

    Args:
        query: Location entered by the user.
        limit: Maximum number of results.

    Returns:
        A list of locations with names and coordinates.
    """

    query = query.strip() if isinstance(query, str) else ""

    if not query:
        raise ValueError("Location search cannot be empty.")

    if not 1 <= limit <= 10:
        raise ValueError("Limit must be between 1 and 10.")

    if not settings.ORS_API_KEY:
        raise GeocodingError("OpenRouteService API key is not configured.")

    url = f"{settings.ORS_GEOCODING_URL}/api"

    params = {
        "q": query,
        "limit": limit,
        "countrycode": "IN",
        "lang": "en",
    }

    headers = {
        "Authorization": settings.ORS_API_KEY,
        "Accept": "application/json",
    }

    try:
        response = requests.get(
            url,
            params=params,
            headers=headers,
            timeout=15,
        )

        if response.status_code in (401, 403):
            raise GeocodingError(
                "HeiGIT rejected the API key. Check your key configuration."
            )

        if response.status_code == 429:
            raise GeocodingError(
                "API request limit reached. Please try again later."
            )

        response.raise_for_status()
        data = response.json()

    except requests.Timeout as exc:
        raise GeocodingError(
            "Location service timed out. Please try again."
        ) from exc

    except requests.RequestException as exc:
        raise GeocodingError(
            f"Location service request failed: {exc}"
        ) from exc

    except ValueError as exc:
        if isinstance(exc, ValueError):
            raise GeocodingError(
                "Invalid response received from the location service."
            ) from exc
        raise

    results = []

    for feature in data.get("features", []):
        properties = feature.get("properties", {})
        geometry = feature.get("geometry", {})
        coordinates = geometry.get("coordinates", [])

        if len(coordinates) < 2:
            continue

        longitude, latitude = coordinates[:2]

        if not isinstance(latitude, (int, float)):
            continue

        if not isinstance(longitude, (int, float)):
            continue

        fields = [
            "name",
            "housenumber",
            "street",
            "district",
            "city",
            "county",
            "state",
            "postcode",
            "country",
        ]

        address_parts = []

        for field in fields:
            value = properties.get(field)

            if value and str(value) not in address_parts:
                address_parts.append(str(value))

        results.append({
            "name": (
                properties.get("name")
                or properties.get("city")
                or query
            ),
            "display_name": ", ".join(address_parts),
            "latitude": latitude,
            "longitude": longitude,
            "country": properties.get("country"),
            "state": properties.get("state"),
            "city": properties.get("city"),
        })

    return results
