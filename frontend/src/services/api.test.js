
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockPost } = vi.hoisted(() => ({
  mockPost: vi.fn(),
}));

vi.mock("axios", () => ({
  default: {
    create: vi.fn(() => ({
      post: mockPost,
    })),
    isCancel: vi.fn(() => false),
  },
}));

import { analyzeTrip } from "./api";

describe("analyzeTrip API service", () => {
  beforeEach(() => {
    mockPost.mockReset();
  });

  it("returns trip analysis data when the API succeeds", async () => {
    const tripData = {
      origin: "Coimbatore",
      destination: "Tiruppur",
      load_weight_lb: 35000,
      checkpoint_interval_miles: 10,
    };

    const expectedResult = {
      status: "SUCCESS",
      routes: [
        { route_id: 1 },
        { route_id: 2 },
        { route_id: 3 },
      ],
    };

    mockPost.mockResolvedValue({
      data: expectedResult,
    });

    const result = await analyzeTrip(tripData);

    expect(result).toEqual(expectedResult);

    expect(mockPost).toHaveBeenCalledWith(
      "/api/trips/analyze/",
      tripData
    );
  });

  it("handles backend validation errors", async () => {
    mockPost.mockRejectedValue({
      response: {
        status: 400,
        data: {
          message: "Invalid trip details.",
        },
      },
    });

    await expect(
      analyzeTrip({})
    ).rejects.toThrow("Invalid trip details.");
  });

  it("handles request timeout errors", async () => {
    mockPost.mockRejectedValue({
      code: "ECONNABORTED",
      message: "Request timed out",
    });

    await expect(
      analyzeTrip({})
    ).rejects.toThrow(
      "The request timed out. Please try again."
    );
  });

  it("handles backend connection failures", async () => {
    mockPost.mockRejectedValue({
      message: "Network Error",
    });

    await expect(
      analyzeTrip({})
    ).rejects.toThrow(
      "Unable to reach the backend server. Check that Django is running and try again."
    );
  });
});
