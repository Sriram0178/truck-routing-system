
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
