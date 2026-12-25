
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
 * Convert backend validation errors into readable messages.
 */
function formatErrorDetails(value) {
  if (typeof value === "string") {
    return value;
  }

  if (Array.isArray(value)) {
    return value
      .map(formatErrorDetails)
      .filter(Boolean)
      .join(", ");
  }

  if (value && typeof value === "object") {
    return Object.entries(value)
      .map(
        ([field, details]) =>
          `${field}: ${formatErrorDetails(details)}`
      )
      .join("; ");
  }

  return "";
}

/**
 * Generate a user-friendly API error message.
 */
function getApiErrorMessage(error) {
  if (axios.isCancel(error)) {
    return "Trip analysis request was cancelled.";
  }

  if (
    error.code === "ECONNABORTED" ||
    error.code === "ETIMEDOUT"
  ) {
    return "The request timed out. Please try again.";
  }

  const status = error.response?.status;
  const responseData = error.response?.data;

  const backendMessage =
    typeof responseData === "string"
      ? responseData
      : responseData?.message ||
        responseData?.detail ||
        responseData?.error;

  if (backendMessage) {
    return String(backendMessage);
  }

  if (status === 400) {
    const details = formatErrorDetails(
      responseData?.errors || responseData
    );

    return details
      ? `Invalid trip details: ${details}`
      : "Invalid trip details. Please check your inputs.";
  }

  if (status === 401) {
    return "Authentication required. Please sign in again.";
  }

  if (status === 403) {
    return "You do not have permission to perform this request.";
  }

  if (status === 404) {
    return "The requested API endpoint was not found.";
  }

  if (status === 429) {
    return "Too many requests. Please try again later.";
  }

  if (status >= 500) {
    return "The server encountered an error. Please try again later.";
  }

  if (!error.response) {
    return "Unable to reach the backend server. Check that Django is running and try again.";
  }

  return error.message || "Unable to analyze the trip.";
}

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
    console.error("Trip analysis API error:", error);

    throw new Error(getApiErrorMessage(error), {
      cause: error,
    });
  }
}

export default api;
