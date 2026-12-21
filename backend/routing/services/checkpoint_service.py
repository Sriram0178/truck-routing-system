
import math

from datetime import datetime, timedelta


# Earth radius in meters
EARTH_RADIUS_METERS = 6_371_008.8

# One mile in meters
METERS_PER_MILE = 1609.344

# Supported checkpoint intervals
ALLOWED_INTERVALS = (10, 25, 50)


class CheckpointError(Exception):
    """Raised when checkpoint generation fails."""


def calculate_distance(coord1, coord2):
    """
    Calculate distance between two coordinates
    using the Haversine formula.

    Coordinates must be [longitude, latitude].
    Returns distance in meters.
    """

    lon1, lat1 = coord1
    lon2, lat2 = coord2

    lat1 = math.radians(lat1)
    lat2 = math.radians(lat2)

    delta_lat = math.radians(lat2 - lat1)
    delta_lon = math.radians(lon2 - lon1)

    a = (
        math.sin(delta_lat / 2) ** 2
        + math.cos(lat1)
        * math.cos(lat2)
        * math.sin(delta_lon / 2) ** 2
    )

    return (
        2
        * EARTH_RADIUS_METERS
        * math.asin(math.sqrt(a))
    )


def interpolate_coordinate(start, end, fraction):
    """
    Interpolate a coordinate along a short geometry segment.
    """

    longitude = start[0] + (
        end[0] - start[0]
    ) * fraction

    latitude = start[1] + (
        end[1] - start[1]
    ) * fraction

    return [longitude, latitude]


def generate_checkpoints(route, interval_miles, departure_time):
    """
    Generate checkpoints along an actual road route.

    Args:
        route: Route dictionary from route_service.py.
        interval_miles: 10, 25 or 50 miles.
        departure_time: Timezone-aware datetime object.

    Returns:
        List of checkpoint dictionaries.
    """

    if interval_miles not in ALLOWED_INTERVALS:
        raise CheckpointError(
            "Interval must be 10, 25 or 50 miles."
        )

    if not isinstance(departure_time, datetime):
        raise CheckpointError(
            "Departure time must be a datetime object."
        )

    if departure_time.utcoffset() is None:
        raise CheckpointError(
            "Departure time must include a timezone."
        )

    geometry = route.get("geometry", [])
    route_distance = route.get("distance_meters")
    route_duration = route.get("duration_seconds")

    if not isinstance(geometry, list) or len(geometry) < 2:
        raise CheckpointError(
            "Route geometry must contain at least two coordinates."
        )

    if not isinstance(route_distance, (int, float)) or route_distance <= 0:
        raise CheckpointError("Invalid route distance.")

    if not isinstance(route_duration, (int, float)) or route_duration < 0:
        raise CheckpointError("Invalid route duration.")

    cumulative_distances = [0.0]

    # Calculate cumulative distances along the road geometry.
    for index in range(1, len(geometry)):

        previous = geometry[index - 1]
        current = geometry[index]

        if (
            not isinstance(previous, (list, tuple))
            or not isinstance(current, (list, tuple))
            or len(previous) < 2
            or len(current) < 2
        ):
            raise CheckpointError("Invalid route coordinates.")

        for coordinate in (previous, current):
            longitude, latitude = coordinate[:2]

            if (
                not isinstance(longitude, (int, float))
                or not isinstance(latitude, (int, float))
                or not math.isfinite(longitude)
                or not math.isfinite(latitude)
                or not -180 <= longitude <= 180
                or not -90 <= latitude <= 90
            ):
                raise CheckpointError("Invalid GPS coordinate values.")

        segment_distance = calculate_distance(
            previous[:2],
            current[:2]
        )

        cumulative_distances.append(
            cumulative_distances[-1] + segment_distance
        )

    geometry_distance = cumulative_distances[-1]

    if geometry_distance <= 0:
        raise CheckpointError("Route geometry has zero length.")

    total_miles = route_distance / METERS_PER_MILE

    geometry_total = cumulative_distances[-1]

    # Scale geometry distances to the routing API's
    # authoritative route distance.
    geometry_scale = geometry_total / route_distance

    checkpoints = []
    interval_in_meters = interval_miles * METERS_PER_MILE

    # Include origin and interval checkpoints.
    target_distances = [0.0]

    current_distance = interval_in_meters

    while current_distance < route_distance:
        target_distances.append(current_distance)
        current_distance += interval_in_meters

    # Always include the destination.
    if not math.isclose(
        target_distances[-1],
        route_distance,
        rel_tol=1e-9,
        abs_tol=0.01
    ):
        target_distances.append(route_distance)

    for index, target_distance in enumerate(target_distances):

        geometry_target = target_distance * geometry_scale

        coordinate = geometry[-1][:2]

        for segment_index in range(1, len(geometry)):

            segment_start_distance = cumulative_distances[
                segment_index - 1
            ]

            segment_end_distance = cumulative_distances[
                segment_index
            ]

            if segment_end_distance >= geometry_target:

                segment_length = (
                    segment_end_distance - segment_start_distance
                )

                fraction = (
                    (geometry_target - segment_start_distance)
                    / segment_length
                    if segment_length > 0
                    else 0
                )

                coordinate = interpolate_coordinate(
                    geometry[segment_index - 1][:2],
                    geometry[segment_index][:2],
                    fraction
                )

                break

        distance_miles = target_distance / METERS_PER_MILE

        # Initial ETA estimate: distribute the provider's
        # total travel duration proportionally by distance.
        progress = target_distance / route_distance

        elapsed_seconds = route_duration * progress

        estimated_arrival = departure_time + timedelta(
            seconds=elapsed_seconds
        )

        checkpoints.append({
            "checkpoint_id": f"CP-{index:02d}",
            "distance_miles": round(distance_miles, 2),
            "latitude": round(coordinate[1], 6),
            "longitude": round(coordinate[0], 6),
            "elapsed_minutes": round(elapsed_seconds / 60, 2),
            "estimated_arrival": estimated_arrival.isoformat(
                timespec="seconds"
            ),
            "is_destination": math.isclose(
                target_distance,
                route_distance,
                rel_tol=1e-9,
                abs_tol=0.01
            )
        })

    return checkpoints
