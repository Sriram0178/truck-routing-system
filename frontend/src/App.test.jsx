
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

import App from "./App";
import { analyzeTrip } from "./services/api";

vi.mock("./services/api", () => ({
  analyzeTrip: vi.fn(),
}));

// Mock map and dashboard components so these tests
// focus on App behaviour rather than Leaflet rendering.
vi.mock("./components/map/RouteMap", () => ({
  default: () => null,
}));

vi.mock("./components/map/ForecastSlider", () => ({
  default: () => null,
}));

vi.mock("./components/WeatherSummary", () => ({
  default: () => null,
}));

vi.mock("./components/RouteComparison", () => ({
  default: () => null,
}));

describe("App trip planning", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects identical origin and destination", () => {
    render(<App />);

    fireEvent.change(
      screen.getByPlaceholderText("Enter destination"),
      {
        target: { value: "Coimbatore" },
      }
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: /analyze routes/i,
      })
    );

    expect(
      screen.getByText(
        "Origin and destination must be different."
      )
    ).toBeInTheDocument();

    expect(analyzeTrip).not.toHaveBeenCalled();
  });

  it("rejects a truck load of zero", () => {
    render(<App />);

    fireEvent.change(
      document.querySelector('input[type="number"]'),
      {
        target: { value: "0" },
      }
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: /analyze routes/i,
      })
    );

    expect(
      screen.getByText(
        "Truck load must be a valid number greater than zero."
      )
    ).toBeInTheDocument();

    expect(analyzeTrip).not.toHaveBeenCalled();
  });

  it("rejects a past departure date", () => {
    render(<App />);

    fireEvent.change(
      document.querySelector('input[type="datetime-local"]'),
      {
        target: { value: "2020-01-01T10:00" },
      }
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: /analyze routes/i,
      })
    );

    expect(
      screen.getByText(
        "Departure date and time must be in the future."
      )
    ).toBeInTheDocument();

    expect(analyzeTrip).not.toHaveBeenCalled();
  });

  it("submits valid trip details and displays results", async () => {
    const mockResult = {
      status: "SUCCESS",

      recommendation: {
        recommended_route_id: 1,
        message: "Route 1 is the safest available alternative.",
      },

      routes: [
        {
          route_id: 1,
          is_recommended: true,
          distance_km: 83.2,
          duration_minutes: 82.3,
          geometry: [],
          checkpoints: [],
          analysis: {
            severe_miles: 0,
            high_miles: 0,
            average_risk: "LOW",
          },
          weather_timeline: {
            checkpoints: [],
          },
        },
      ],
    };

    analyzeTrip.mockResolvedValue(mockResult);

    render(<App />);

    fireEvent.click(
      screen.getByRole("button", {
        name: /analyze routes/i,
      })
    );

    await waitFor(() => {
      expect(analyzeTrip).toHaveBeenCalledTimes(1);
    });

    expect(
      await screen.findByText(
        "Safest available route identified"
      )
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        "Route 1 is the safest available alternative."
      )
    ).toBeInTheDocument();
  });
});
