
import math


RISK_ORDER = {
    "LOW": 1,
    "MODERATE": 2,
    "HIGH": 3,
    "SEVERE": 4,
    "NO_TRAVEL": 5,
}


class RiskCalculationError(Exception):
    """Raised when weather risk cannot be calculated."""


def validate_weather_value(value, field_name):
    """Validate a weather measurement."""

    if (
        isinstance(value, bool)
        or not isinstance(value, (int, float))
        or not math.isfinite(value)
        or value < 0
    ):
        raise RiskCalculationError(
            f"Invalid or missing weather value: {field_name}"
        )

    return float(value)


def validate_load_weight(load_weight_lb):
    """Validate truck load weight in pounds."""

    if (
        isinstance(load_weight_lb, bool)
        or not isinstance(load_weight_lb, (int, float))
        or not math.isfinite(load_weight_lb)
        or load_weight_lb < 0
    ):
        raise RiskCalculationError(
            "Load weight must be a valid non-negative number in pounds."
        )

    return float(load_weight_lb)


def classify_wind(wind_speed):
    """Classify wind speed in mph."""

    wind_speed = validate_weather_value(
        wind_speed, "wind_speed_mph"
    )

    if wind_speed < 25:
        return "LOW"
    elif wind_speed < 35:
        return "MODERATE"
    elif wind_speed < 45:
        return "HIGH"
    elif wind_speed < 55:
        return "SEVERE"
    else:
        return "NO_TRAVEL"


def classify_rain(rain_intensity):
    """Classify rain intensity in inches per hour."""

    rain_intensity = validate_weather_value(
        rain_intensity, "rain_inches_per_hour"
    )

    if rain_intensity < 0.10:
        return "LOW"
    elif rain_intensity < 0.25:
        return "MODERATE"
    elif rain_intensity < 0.50:
        return "HIGH"
    elif rain_intensity <= 1.00:
        return "SEVERE"
    else:
        return "NO_TRAVEL"


def classify_snow(snow_intensity):
    """Classify snowfall intensity in inches per hour."""

    snow_intensity = validate_weather_value(
        snow_intensity, "snowfall_inches_per_hour"
    )

    if snow_intensity < 0.5:
        return "LOW"
    elif snow_intensity < 1.0:
        return "MODERATE"
    elif snow_intensity < 2.0:
        return "HIGH"
    elif snow_intensity <= 3.0:
        return "SEVERE"
    else:
        return "NO_TRAVEL"


def calculate_checkpoint_risk(weather, load_weight_lb):
    """
    Calculate the overall weather risk at a checkpoint.

    The highest risk among wind, rain and snow
    determines the initial checkpoint risk.

    Truck load rules are then applied to wind risk.
    """

    if not isinstance(weather, dict):
        raise RiskCalculationError(
            "Weather data must be provided as a dictionary."
        )

    wind = validate_weather_value(
        weather.get("wind_speed_mph"),
        "wind_speed_mph"
    )

    rain = validate_weather_value(
        weather.get("rain_inches_per_hour"),
        "rain_inches_per_hour"
    )

    snow = validate_weather_value(
        weather.get("snowfall_inches_per_hour"),
        "snowfall_inches_per_hour"
    )

    load_weight_lb = validate_load_weight(load_weight_lb)

    # Classify individual weather conditions.
    wind_risk = classify_wind(wind)
    rain_risk = classify_rain(rain)
    snow_risk = classify_snow(snow)

    # Apply load-based wind risk rules.
    load_rule_applied = None

    if wind >= 55:
        wind_risk = "NO_TRAVEL"
        load_rule_applied = "WIND_55_MPH_NO_TRAVEL"

    elif 45 <= wind < 55 and load_weight_lb > 30000:
        wind_risk = "NO_TRAVEL"
        load_rule_applied = "WIND_45_54_AND_LOAD_ABOVE_30000"

    elif 35 <= wind < 45 and load_weight_lb > 40000:
        wind_risk = "SEVERE"
        load_rule_applied = "WIND_35_44_AND_LOAD_ABOVE_40000"

    # Find the highest risk across all conditions.
    individual_risks = {
        "wind": wind_risk,
        "rain": rain_risk,
        "snow": snow_risk,
    }

    overall_risk = max(
        individual_risks.values(),
        key=lambda risk: RISK_ORDER[risk]
    )

    reasons = [
        f"Wind risk: {wind_risk}",
        f"Rain risk: {rain_risk}",
        f"Snow risk: {snow_risk}",
    ]

    if load_rule_applied:
        reasons.append(
            f"Load rule applied: {load_rule_applied}"
        )

    return {
        "overall_risk": overall_risk,
        "risk_score": RISK_ORDER[overall_risk],

        "conditions": {
            "wind": {
                "value": wind,
                "unit": "mph",
                "risk": wind_risk,
            },
            "rain": {
                "value": rain,
                "unit": "in/hr",
                "risk": rain_risk,
            },
            "snow": {
                "value": snow,
                "unit": "in/hr",
                "risk": snow_risk,
            },
        },

        "load_weight_lb": load_weight_lb,
        "load_rule_applied": load_rule_applied,
        "reasons": reasons,
    }


def evaluate_checkpoints(checkpoints, load_weight_lb):
    """
    Apply weather risk calculations to every checkpoint.
    """

    if not isinstance(checkpoints, list):
        raise RiskCalculationError(
            "Checkpoints must be provided as a list."
        )

    results = []

    for checkpoint in checkpoints:

        if not isinstance(checkpoint, dict):
            raise RiskCalculationError(
                "Invalid checkpoint data."
            )

        if not isinstance(checkpoint.get("weather"), dict):
            raise RiskCalculationError(
                "Weather data missing for a checkpoint."
            )

        risk = calculate_checkpoint_risk(
            checkpoint["weather"],
            load_weight_lb
        )

        results.append({
            **checkpoint,
            "risk": risk,
        })

    return results
