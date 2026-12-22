
from datetime import datetime, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import math
import requests

from django.conf import settings


class WeatherServiceError(Exception):
    """Raised when weather forecast retrieval fails."""


WEATHER_VARIABLES = (
    "wind_speed_10m",
    "rain",
    "snowfall",
)

BATCH_SIZE = 50


def _parse_aware_datetime(value, field_name):
    """Parse a datetime that includes a timezone."""

    if isinstance(value, datetime):
        result = value

    elif isinstance(value, str):
        try:
            result = datetime.fromisoformat(
                value.replace("Z", "+00:00")
            )
        except ValueError as exc:
            raise WeatherServiceError(
                f"Invalid {field_name} format."
            ) from exc

    else:
        raise WeatherServiceError(
            f"Invalid {field_name}."
        )

    if result.tzinfo is None or result.utcoffset() is None:
        raise WeatherServiceError(
            f"{field_name} must include a timezone."
        )

    return result


def _parse_weather_time(value, timezone_name):
    """Parse an API forecast timestamp."""

    result = datetime.fromisoformat(
        value.replace("Z", "+00:00")
    )

    if result.tzinfo is None:
        try:
            result = result.replace(
                tzinfo=ZoneInfo(timezone_name)
            )
        except ZoneInfoNotFoundError as exc:
            raise WeatherServiceError(
                "Unknown weather timezone."
            ) from exc

    return result


def _validate_coordinate(checkpoint):
    """Validate checkpoint GPS coordinates."""

    latitude = checkpoint.get("latitude")
    longitude = checkpoint.get("longitude")

    if (
        not isinstance(latitude, (int, float))
        or not isinstance(longitude, (int, float))
        or not math.isfinite(latitude)
        or not math.isfinite(longitude)
        or not -90 <= latitude <= 90
        or not -180 <= longitude <= 180
    ):
        raise WeatherServiceError(
            "Invalid checkpoint coordinates."
        )

    return round(latitude, 6), round(longitude, 6)


def _fetch_weather_batch(coordinates):
    """
    Retrieve hourly weather for multiple locations
    in a single Open-Meteo API request.
    """

    latitude_values = ",".join(
        f"{latitude:.6f}"
        for latitude, longitude in coordinates
    )

    longitude_values = ",".join(
        f"{longitude:.6f}"
        for latitude, longitude in coordinates
    )

    params = {
        "latitude": latitude_values,
        "longitude": longitude_values,
        "hourly": ",".join(WEATHER_VARIABLES),
        "wind_speed_unit": "mph",
        "precipitation_unit": "inch",
        "timezone": "auto",
        "forecast_days": 3,
    }

    try:
        response = requests.get(
            settings.OPEN_METEO_BASE_URL,
            params=params,
            timeout=30,
        )

    except requests.Timeout as exc:
        raise WeatherServiceError(
            "Weather API request timed out."
        ) from exc

    except requests.RequestException as exc:
        raise WeatherServiceError(
            f"Weather API connection failed: {exc}"
        ) from exc

    try:
        data = response.json()
    except ValueError as exc:
        raise WeatherServiceError(
            "Weather API returned invalid JSON."
        ) from exc

    if not response.ok:
        reason = data.get("reason", "Unknown API error")

        raise WeatherServiceError(
            f"Weather API error {response.status_code}: {reason}"
        )

    if isinstance(data, dict) and data.get("error"):
        raise WeatherServiceError(
            data.get("reason", "Weather API request failed.")
        )

    if len(coordinates) == 1 and isinstance(data, dict):
        results = [data]

    elif isinstance(data, list):
        results = data

    else:
        raise WeatherServiceError(
            "Unexpected weather API response format."
        )

    if len(results) != len(coordinates):
        raise WeatherServiceError(
            "Weather response count does not match requested locations."
        )

    return results


def _extract_weather_at_eta(weather_data, estimated_arrival):
    """
    Find the closest hourly weather forecast
    to the checkpoint's estimated arrival time.
    """

    eta = _parse_aware_datetime(
        estimated_arrival,
        "Checkpoint ETA"
    )

    hourly = weather_data.get("hourly", {})
    times = hourly.get("time", [])

    if not times:
        raise WeatherServiceError(
            "No hourly forecast times available."
        )

    timezone_name = weather_data.get("timezone")

    if not timezone_name:
        raise WeatherServiceError(
            "Weather timezone is missing."
        )

    forecast_times = [
        _parse_weather_time(value, timezone_name)
        for value in times
    ]

    eta_utc = eta.astimezone(timezone.utc)

    differences = [
        abs(
            (forecast_time.astimezone(timezone.utc) - eta_utc)
            .total_seconds()
        )
        for forecast_time in forecast_times
    ]

    closest_index = differences.index(min(differences))

    offset_seconds = (
        forecast_times[closest_index].astimezone(timezone.utc)
        - eta_utc
    ).total_seconds()

    if abs(offset_seconds) > 60 * 60:
        raise WeatherServiceError(
            "No hourly forecast is available near the checkpoint ETA."
        )

    extracted_values = {}

    for variable in WEATHER_VARIABLES:

        values = hourly.get(variable)

        if not isinstance(values, list) or len(values) != len(times):
            raise WeatherServiceError(
                f"Missing or invalid forecast variable: {variable}"
            )

        value = values[closest_index]

        if value is not None:
            if (
                not isinstance(value, (int, float))
                or not math.isfinite(value)
            ):
                raise WeatherServiceError(
                    f"Invalid weather value: {variable}"
                )

        extracted_values[variable] = value

    return {
        "wind_speed_mph": extracted_values["wind_speed_10m"],
        "rain_inches_per_hour": extracted_values["rain"],
        "snowfall_inches_per_hour": extracted_values["snowfall"],
        "forecast_time": forecast_times[closest_index].isoformat(),
        "forecast_offset_minutes": round(
            offset_seconds / 60,
            2
        ),
        "source": "Open-Meteo",
    }


def fetch_weather_for_checkpoints(checkpoints):
    """
    Fetch weather forecasts for all route checkpoints.

    Multiple GPS coordinates are batched into API requests
    to avoid making one request per checkpoint.

    Returns:
        A list of checkpoint dictionaries with attached weather.
    """

    if not isinstance(checkpoints, list):
        raise WeatherServiceError(
            "Checkpoints must be supplied as a list."
        )

    if not checkpoints:
        return []

    # Store each unique GPS coordinate once.
    unique_coordinates = list(dict.fromkeys(
        _validate_coordinate(checkpoint)
        for checkpoint in checkpoints
    ))

    # Retrieve forecasts in batches.
    weather_by_coordinate = {}

    for start in range(0, len(unique_coordinates), BATCH_SIZE):

        batch = unique_coordinates[
            start:start + BATCH_SIZE
        ]

        batch_results = _fetch_weather_batch(batch)

        for coordinate, forecast in zip(batch, batch_results):
            weather_by_coordinate[coordinate] = forecast

    # Attach the weather corresponding to each ETA.
    enriched_checkpoints = []

    for checkpoint in checkpoints:

        coordinate = _validate_coordinate(checkpoint)

        weather_data = weather_by_coordinate[coordinate]

        weather = _extract_weather_at_eta(
            weather_data,
            checkpoint.get("estimated_arrival")
        )

        enriched_checkpoints.append({
            **checkpoint,
            "weather": weather,
        })

    return enriched_checkpoints
