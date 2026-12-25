
function WeatherSummary({
  routes = [],
  selectedRouteId,
  forecastHour = 0,
}) {
  const selectedRoute =
    routes.find((route) => route.route_id === selectedRouteId) ||
    routes.find((route) => route.is_recommended) ||
    routes[0];

  if (!selectedRoute) {
    return null;
  }

  const checkpoints =
    selectedRoute.weather_timeline?.checkpoints || [];

  const forecastData = checkpoints.map((checkpoint) => {
    const forecast = (checkpoint.forecasts || []).find(
      (item) => item.offset_hours === forecastHour
    );

    const risk =
      forecast?.risk?.overall_risk ||
      (forecast?.risk_status === "AVAILABLE"
        ? "UNAVAILABLE"
        : "UNAVAILABLE");

    return {
      ...checkpoint,
      forecast,
      risk,
      riskScore: forecast?.risk?.risk_score,
    };
  });

  const riskLevels = [
    "LOW",
    "MODERATE",
    "HIGH",
    "SEVERE",
    "NO_TRAVEL",
  ];

  const riskCounts = Object.fromEntries(
    riskLevels.map((level) => [
      level,
      forecastData.filter((item) => item.risk === level).length,
    ])
  );

  const unavailableCount = forecastData.filter(
    (item) => !item.forecast ||
      item.forecast.risk_status !== "AVAILABLE"
  ).length;

  const highestRisk = forecastData
    .filter((item) => item.riskScore !== undefined)
    .sort((a, b) => b.riskScore - a.riskScore)[0];

  const getMeasurement = (forecast, key, fallbackKey) => {
    const value =
      forecast?.risk?.conditions?.[key]?.value ??
      forecast?.[fallbackKey];

    return value === null || value === undefined
      ? "N/A"
      : value;
  };

  const riskClass = (risk) =>
    `weather-risk-${risk.toLowerCase().replace("_", "-")}`;

  return (
    <section className="weather-summary">
      <div className="weather-summary-heading">
        <div>
          <h2>Weather intelligence</h2>
          <p>
            Checkpoint weather analysis for Route{" "}
            {selectedRoute.route_id}, forecast hour {forecastHour}.
          </p>
        </div>

        <span className="weather-summary-time">
          {forecastData.find((item) => item.forecast)
            ?.forecast?.forecast_time || "Forecast unavailable"}
        </span>
      </div>

      <div className="weather-risk-grid">
        {riskLevels.map((level) => (
          <article
            className={`weather-risk-card ${riskClass(level)}`}
            key={level}
          >
            <span>{level.replace("_", " ")}</span>
            <strong>{riskCounts[level]}</strong>
            <small>Checkpoints</small>
          </article>
        ))}

        <article className="weather-risk-card weather-risk-unavailable">
          <span>UNAVAILABLE</span>
          <strong>{unavailableCount}</strong>
          <small>Checkpoints</small>
        </article>
      </div>

      {highestRisk && (
        <div className="highest-risk-card">
          <div>
            <span className="weather-eyebrow">
              HIGHEST RISK CHECKPOINT
            </span>
            <h3>{highestRisk.checkpoint_id}</h3>
            <p>
              Distance: {highestRisk.distance_miles ?? "N/A"} miles
            </p>
          </div>

          <div className="highest-risk-score">
            <strong>{highestRisk.riskScore}</strong>
            <span>Risk score</span>
            <span className={riskClass(highestRisk.risk)}>
              {highestRisk.risk.replace("_", " ")}
            </span>
          </div>
        </div>
      )}

      <div className="checkpoint-weather-list">
        <h3>Checkpoint weather breakdown</h3>

        {forecastData.map((item, index) => {
          const forecast = item.forecast;
          const reasons = forecast?.risk?.reasons || [];

          return (
            <article
              className="checkpoint-weather-card"
              key={item.checkpoint_id || index}
            >
              <div className="checkpoint-weather-header">
                <div>
                  <strong>
                    {item.checkpoint_id || `Checkpoint ${index + 1}`}
                  </strong>
                  <span>
                    {item.distance_miles ?? "N/A"} miles
                  </span>
                </div>

                <span className={riskClass(item.risk)}>
                  {item.risk.replace("_", " ")}
                </span>
              </div>

              <div className="checkpoint-measurements">
                <div>
                  <span>Wind</span>
                  <strong>
                    {getMeasurement(
                      forecast,
                      "wind",
                      "wind_speed_mph"
                    )} mph
                  </strong>
                </div>

                <div>
                  <span>Rainfall</span>
                  <strong>
                    {getMeasurement(
                      forecast,
                      "rain",
                      "rain_inches_per_hour"
                    )} in/hr
                  </strong>
                </div>

                <div>
                  <span>Snowfall</span>
                  <strong>
                    {getMeasurement(
                      forecast,
                      "snow",
                      "snowfall_inches_per_hour"
                    )} in/hr
                  </strong>
                </div>

                <div>
                  <span>Risk score</span>
                  <strong>
                    {item.riskScore ?? "N/A"}
                  </strong>
                </div>
              </div>

              {reasons.length > 0 && (
                <div className="checkpoint-risk-reasons">
                  {reasons.map((reason, reasonIndex) => (
                    <p key={reasonIndex}>• {reason}</p>
                  ))}
                </div>
              )}

              {!forecast ||
                forecast.risk_status !== "AVAILABLE" ? (
                  <p className="weather-unavailable-message">
                    Weather data unavailable for this forecast hour.
                  </p>
                ) : null}
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default WeatherSummary;
