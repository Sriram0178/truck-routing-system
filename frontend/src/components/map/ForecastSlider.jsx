
import { useMemo } from "react";

function ForecastSlider({
  value = 0,
  onChange,
  startTime,
}) {
  const formattedTime = useMemo(() => {
    if (!startTime) return null;

    const date = new Date(startTime);

    if (Number.isNaN(date.getTime())) return null;

    date.setHours(date.getHours() + value);

    return date.toLocaleString("en-IN", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Kolkata",
    });
  }, [startTime, value]);

  return (
    <section className="forecast-slider-section">

      <div className="forecast-slider-header">
        <div>
          <h3>Weather forecast timeline</h3>
          <p>
            Explore changing checkpoint weather
            over the next 48 hours.
          </p>
        </div>

        <div className="forecast-hour-display">
          <strong>+{value}h</strong>
          <span>Forecast hour</span>
        </div>
      </div>

      <input
        type="range"
        className="forecast-range"
        min="0"
        max="48"
        step="1"
        value={value}
        onChange={(event) => {
          onChange?.(Number(event.target.value));
        }}
        aria-label="Select weather forecast hour"
      />

      <div className="forecast-range-labels">
        <span>Now · 0h</span>
        <span>12h</span>
        <span>24h</span>
        <span>36h</span>
        <span>48h</span>
      </div>

      {formattedTime && (
        <div className="forecast-selected-time">
          <span>Selected forecast time</span>
          <strong>{formattedTime}</strong>
        </div>
      )}

    </section>
  );
}

export default ForecastSlider;
