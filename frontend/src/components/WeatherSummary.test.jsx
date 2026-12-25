
import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import WeatherSummary from "./WeatherSummary";

const createForecast = (risk = "LOW", score = 1) => ({
  offset_hours: 0,
  forecast_time: "2026-12-25T13:00:00+05:30",
  risk_status: "AVAILABLE",
  wind_speed_mph: 5,
  rain_inches_per_hour: 0,
  snowfall_inches_per_hour: 0,
  risk: {
    overall_risk: risk,
    risk_score: score,
    reasons: [`${risk} weather risk`],
    conditions: {
      wind: { value: 5, unit: "mph", risk },
      rain: { value: 0, unit: "in/hr", risk: "LOW" },
      snow: { value: 0, unit: "in/hr", risk: "LOW" },
    },
  },
});

const testRoutes = [
  {
    route_id: 1,
    is_recommended: true,
    weather_timeline: {
      checkpoints: [
        {
          checkpoint_id: "CP-00",
          distance_miles: 0,
          forecasts: [createForecast("LOW", 1)],
        },
        {
          checkpoint_id: "CP-01",
          distance_miles: 10,
          forecasts: [createForecast("HIGH", 5)],
        },
      ],
    },
  },
];

describe("WeatherSummary", () => {
  it("displays checkpoint risk counts and measurements", () => {
    render(
      <WeatherSummary
        routes={testRoutes}
        selectedRouteId={1}
        forecastHour={0}
      />
    );

    expect(
      screen.getByText("Checkpoint weather breakdown")
    ).toBeInTheDocument();

    const breakdown = screen.getByText(
  "Checkpoint weather breakdown"
).parentElement;

expect(
  within(breakdown).getByText("CP-00")
).toBeInTheDocument();

expect(
  within(breakdown).getByText("CP-01")
).toBeInTheDocument();

    const checkpointCards = within(breakdown).getAllByRole("article");

expect(
  within(checkpointCards[0]).getByText("5 mph")
).toBeInTheDocument();

expect(
  within(checkpointCards[1]).getByText("5 mph")
).toBeInTheDocument();

    expect(
  within(checkpointCards[0]).getByText("• LOW weather risk")
).toBeInTheDocument();

expect(
  within(checkpointCards[1]).getByText("• HIGH weather risk")
).toBeInTheDocument();

  });

  it("marks a missing hourly forecast as unavailable", () => {
    render(
      <WeatherSummary
        routes={testRoutes}
        selectedRouteId={1}
        forecastHour={12}
      />
    );

    expect(
      screen.getAllByText("UNAVAILABLE").length
    ).toBeGreaterThan(0);

    expect(
      screen.getAllByText(
        "Weather data unavailable or incomplete for this forecast hour."
      )
    ).toHaveLength(2);

    expect(screen.queryByText("5 mph")).not.toBeInTheDocument();
  });

  it("identifies the highest-risk available checkpoint", () => {
    render(
      <WeatherSummary
        routes={testRoutes}
        selectedRouteId={1}
        forecastHour={0}
      />
    );

    const highestRiskSection = screen
      .getByText("HIGHEST RISK CHECKPOINT")
      .closest(".highest-risk-card");

    expect(highestRiskSection).not.toBeNull();

    expect(
      within(highestRiskSection).getByText("CP-01")
    ).toBeInTheDocument();

    expect(
      within(highestRiskSection).getByText("5")
    ).toBeInTheDocument();
  });

  it("shows an empty state when no route is available", () => {
    const { container } = render(
      <WeatherSummary routes={[]} selectedRouteId={null} />
    );

    expect(container.firstChild).toBeNull();
  });
});
