
from rest_framework import serializers


class RouteRequestSerializer(serializers.Serializer):

    origin = serializers.CharField(
        max_length=200,
        trim_whitespace=True
    )

    destination = serializers.CharField(
        max_length=200,
        trim_whitespace=True
    )

    target_count = serializers.IntegerField(
        default=3,
        min_value=1,
        max_value=3
    )

    def validate(self, attrs):
        if attrs["origin"].casefold() == attrs["destination"].casefold():
            raise serializers.ValidationError(
                "Origin and destination must be different."
            )

        return attrs


class TripAnalysisRequestSerializer(serializers.Serializer):

    origin = serializers.CharField(
        max_length=200,
        trim_whitespace=True
    )

    destination = serializers.CharField(
        max_length=200,
        trim_whitespace=True
    )

    departure_time = serializers.CharField(
        max_length=64
    )

    load_weight_lb = serializers.FloatField(
        min_value=0
    )

    checkpoint_interval_miles = serializers.IntegerField(
        default=10
    )

    target_count = serializers.IntegerField(
        default=3,
        min_value=1,
        max_value=3
    )

    def validate_checkpoint_interval_miles(self, value):
        if value not in (10, 25, 50):
            raise serializers.ValidationError(
                "Checkpoint interval must be 10, 25 or 50 miles."
            )

        return value

    def validate_departure_time(self, value):
        from datetime import datetime

        try:
            parsed = datetime.fromisoformat(
                value.replace("Z", "+00:00")
            )
        except ValueError as exc:
            raise serializers.ValidationError(
                "Use a valid ISO 8601 departure time."
            ) from exc

        if (
            parsed.tzinfo is None
            or parsed.utcoffset() is None
        ):
            raise serializers.ValidationError(
                "Departure time must include a timezone offset."
            )

        return parsed.isoformat()

    def validate(self, attrs):
        if attrs["origin"].casefold() == attrs["destination"].casefold():
            raise serializers.ValidationError(
                "Origin and destination must be different."
            )

        return attrs
