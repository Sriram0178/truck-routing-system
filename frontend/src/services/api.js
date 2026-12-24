
import axios from "axios";

const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_BASE_URL ||
    "http://127.0.0.1:8000",

  timeout: 180000,

  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

/**
 * Submit trip details to Django and receive
 * route, checkpoint, weather and risk analysis.
 */
export async function analyzeTrip(tripData) {
  try {
    const response = await api.post(
      "/api/trips/analyze/",
      tripData
    );

    return response.data;

  } catch (error) {
    const responseData = error.response?.data;

    const message =
      responseData?.message ||
      responseData?.detail ||
      (responseData?.errors
        ? JSON.stringify(responseData.errors)
        : null) ||
      error.message ||
      "Unable to analyze the trip.";

    throw new Error(message, { cause: error });
  }
}

export default api;