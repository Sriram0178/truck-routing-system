
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status

from .serializers import RouteRequestSerializer

from .services.geocoding import (
    search_places,
    GeocodingError
)

from .services.route_service import (
    get_route_options,
    RoutingError
)

from .serializers import TripAnalysisRequestSerializer

from .services.trip_analysis import (
    analyze_trip as run_trip_analysis,
    TripAnalysisError,
)

from .services.weather_service import WeatherServiceError

from .services.checkpoint_service import CheckpointError

from .services.risk_engine import RiskCalculationError

from .services.recommendation import RecommendationError


@api_view(["GET"])
def health_check(request):
    return Response(
        {
            "status": "success",
            "message": "Truck Routing API is running!",
            "project": "Weather-Aware Truck Routing",
            "version": "1.0.0"
        },
        status=status.HTTP_200_OK
    )


@api_view(["POST"])
def generate_routes(request):
    """
    Generate alternative truck routes between two locations.
    """

    serializer = RouteRequestSerializer(data=request.data)

    if not serializer.is_valid():
        return Response(
            {
                "status": "error",
                "errors": serializer.errors
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    origin_query = serializer.validated_data["origin"]
    destination_query = serializer.validated_data["destination"]
    target_count = serializer.validated_data["target_count"]

    try:
        origin_results = search_places(origin_query, limit=1)
        destination_results = search_places(destination_query, limit=1)

        if not origin_results:
            return Response(
                {
                    "status": "error",
                    "message": f"Origin not found: {origin_query}"
                },
                status=status.HTTP_404_NOT_FOUND
            )

        if not destination_results:
            return Response(
                {
                    "status": "error",
                    "message": f"Destination not found: {destination_query}"
                },
                status=status.HTTP_404_NOT_FOUND
            )

        origin = origin_results[0]
        destination = destination_results[0]

        routes = get_route_options(
            origin,
            destination,
            target_count=target_count
        )

        return Response(
            {
                "status": "success",
                "origin": origin,
                "destination": destination,
                "route_count": len(routes),
                "routes": routes
            },
            status=status.HTTP_200_OK
        )

    except (GeocodingError, RoutingError) as exc:
        return Response(
            {
                "status": "error",
                "message": str(exc)
            },
            status=status.HTTP_502_BAD_GATEWAY
        )

    except ValueError as exc:
        return Response(
            {
                "status": "error",
                "message": str(exc)
            },
            status=status.HTTP_400_BAD_REQUEST
        )

@api_view(["POST"])
def analyze_trip(request):
    """
    Execute complete weather-aware truck trip analysis.
    """

    serializer = TripAnalysisRequestSerializer(
        data=request.data
    )

    if not serializer.is_valid():
        return Response(
            {
                "status": "error",
                "errors": serializer.errors,
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    data = serializer.validated_data

    try:
        result = run_trip_analysis(
            origin_query=data["origin"],
            destination_query=data["destination"],
            departure_time=data["departure_time"],
            load_weight_lb=data["load_weight_lb"],
            checkpoint_interval_miles=(
                data["checkpoint_interval_miles"]
            ),
            target_count=data["target_count"],
        )

        return Response(
            result,
            status=status.HTTP_200_OK,
        )

    except (GeocodingError, RoutingError, WeatherServiceError) as exc:
        return Response(
            {
                "status": "error",
                "message": str(exc),
            },
            status=status.HTTP_502_BAD_GATEWAY,
        )

    except (
        TripAnalysisError,
        CheckpointError,
        RiskCalculationError,
        RecommendationError,
        ValueError,
    ) as exc:
        return Response(
            {
                "status": "error",
                "message": str(exc),
            },
            status=status.HTTP_400_BAD_REQUEST,
        )
