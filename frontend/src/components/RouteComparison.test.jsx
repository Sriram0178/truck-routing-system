
import { describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import RouteComparison from "./RouteComparison";

const createForecast = (risk = "LOW", score = 1) => ({
  offset_hours: 0,
  risk_status: "AVAILABLE",
  risk: {
    overall_risk: risk,
    risk_score: score,
  },
});

const comparisonRoutes = [
  {
    route_id: 1,
    is_recommended: true,
    distance_km: 83.2,
    duration_minutes: 82.3,
    analysis: {
      severe_miles: 0,
      high_miles: 0,
    },
    weather_timeline: {
      checkpoints: [
        { forecasts: [createForecast("LOW", 1)] },
        { forecasts: [createForecast("LOW", 1)] },
      ],
    },
  },
  {
    route_id: 2,
    is_recommended: false,
    distance_km: 110.4,
    duration_minutes: 94,
    analysis: {
      severe_miles: 0,
      high_miles: 0,
    },
    weather_timeline: {
      checkpoints: [
        { forecasts: [createForecast("LOW", 1)] },
        { forecasts: [createForecast("LOW", 1)] },
      ],
    },
  },
];

describe("RouteComparison", () => {
  it("displays all available route alternatives", () => {
    render(
      <RouteComparison
        routes={comparisonRoutes}
        selectedRouteId={1}
        forecastHour={0}
      />
    );

    expect(screen.getByText("Route 1")).toBeInTheDocument();
    expect(screen.getByText("Route 2")).toBeInTheDocument();

    expect(screen.getByText("83.2 km")).toBeInTheDocument();
    expect(screen.getByText("110.4 km")).toBeInTheDocument();
  });

  it("shows the official recommendation", () => {
    render(
      <RouteComparison
        routes={comparisonRoutes}
        selectedRouteId={1}
        recommendation={{
          message: "Route 1 is the safest available alternative.",
        }}
      />
    );

    expect(
      screen.getByText("Official route recommendation")
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        "Route 1 is the safest available alternative."
      )
    ).toBeInTheDocument();
  });

  it("identifies routes tied for lowest average risk", () => {
    render(
      <RouteComparison
        routes={comparisonRoutes}
        selectedRouteId={1}
        forecastHour={0}
      />
    );

    expect(
      screen.getByText(
        /Routes 1, 2 are tied for the lowest average checkpoint risk score/
      )
    ).toBeInTheDocument();

    expect(screen.getAllByText("LOWEST RISK")).toHaveLength(2);
  });

  it("excludes unavailable forecasts from the average", () => {
    const routesWithMissingForecast = [
      {
        ...comparisonRoutes[0],
        weather_timeline: {
          checkpoints: [
            { forecasts: [createForecast("LOW", 2)] },
            { forecasts: [] },
          ],
        },
      },
    ];

    render(
      <RouteComparison
        routes={routesWithMissingForecast}
        selectedRouteId={1}
        forecastHour={0}
      />
    );

    expect(screen.getByText("1/2")).toBeInTheDocument();

    expect(
      screen.getByText("Available forecasts")
    ).toBeInTheDocument();

    expect(
      screen.getByText("Unavailable")
    ).toBeInTheDocument();

    expect(screen.getByText("2.00")).toBeInTheDocument();
  });

  it("shows unavailable risk when no forecast is available", () => {
    const missingRoutes = [
      {
        ...comparisonRoutes[0],
        weather_timeline: {
          checkpoints: [
            { forecasts: [] },
          ],
        },
      },
    ];

    render(
      <RouteComparison
        routes={missingRoutes}
        selectedRouteId={1}
        forecastHour={12}
      />
    );

    expect(screen.getByText("UNAVAILABLE")).toBeInTheDocument();
    expect(screen.getByText("N/A")).toBeInTheDocument();

    expect(
      screen.queryByText(/lowest average checkpoint risk score/)
    ).not.toBeInTheDocument();
  });

  it("calls the route selection callback", () => {
    const handleRouteSelect = vi.fn();

    render(
      <RouteComparison
        routes={comparisonRoutes}
        selectedRouteId={1}
        onRouteSelect={handleRouteSelect}
      />
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Select route",
      })
    );

    expect(handleRouteSelect).toHaveBeenCalledWith(2);
  });

  it("renders nothing when no routes are supplied", () => {
    const { container } = render(
      <RouteComparison routes={[]} />
    );

    expect(container.firstChild).toBeNull();
  });
});
