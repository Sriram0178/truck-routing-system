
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

  const riskLevels = [
    "LOW",
    "MODERATE",
    "HIGH",
    "SEVERE",
    "NO_TRAVEL",
  ];

  // Find the forecast for the selected hour and validate it.
  const forecastData = checkpoints.map((checkpoint) => {
    const forecasts = Array.isArray(checkpoint.forecasts)
      ? checkpoint.forecasts
      : [];

    const forecast = forecasts.find(
      (item) => item.offset_hours === forecastHour
    );

    const scoreValue = forecast?.risk?.risk_score;
    const score = Number(scoreValue);
    const risk = forecast?.risk?.overall_risk;

    const isAvailable =
      forecast?.risk_status === "AVAILABLE" &&
      riskLevels.includes(risk) &&
      scoreValue !== null &&
      scoreValue !== undefined &&
      scoreValue !== "" &&
      Number.isFinite(score);

    return {
      ...checkpoint,
      forecast,
      isAvailable,
      risk: isAvailable ? risk : "UNAVAILABLE",
      riskScore: isAvailable ? score : null,
    };
  });

  // Count checkpoints in each risk category.
  const riskCounts = Object.fromEntries(
    riskLevels.map((level) => [
      level,
      forecastData.filter((item) => item.risk === level).length,
    ])
  );

  // Count missing or incomplete forecasts.
  const unavailableCount = forecastData.filter(
    (item) => !item.isAvailable
  ).length;

  // Identify the highest-risk available checkpoint.
  const highestRisk = forecastData
    .filter((item) => item.isAvailable)
    .sort((a, b) => b.riskScore - a.riskScore)[0];

  // Return N/A instead of displaying stale or missing values.
  const getMeasurement = (item, key, fallbackKey) => {
    if (!item.isAvailable) {
      return "N/A";
    }

    const value =
      item.forecast?.risk?.conditions?.[key]?.value ??
      item.forecast?.[fallbackKey];

    return value === null || value === undefined
      ? "N/A"
      : value;
  };

  const riskClass = (risk) =>
    `weather-risk-${risk.toLowerCase().replace("_", "-")}`;

  const forecastTime =
    forecastData.find((item) => item.forecast)?.forecast
      ?.forecast_time || "Forecast unavailable";

  return (
    <section className="weather-summary">

      {/* Dashboard heading */}
      <div className="weather-summary-heading">
        <div>
          <h2>Weather intelligence</h2>
          <p>
            Checkpoint weather analysis for Route{" "}
            {selectedRoute.route_id}, forecast hour {forecastHour}.
          </p>
        </div>

        <span className="weather-summary-time">
          {forecastTime}
        </span>
      </div>

      {/* Weather risk overview */}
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

      {/* Highest-risk checkpoint */}
      {highestRisk && (
        <div className="highest-risk-card">
          <div>
            <span className="weather-eyebrow">
              HIGHEST RISK CHECKPOINT
            </span>

            <h3>{highestRisk.checkpoint_id}</h3>

            <p>
              Distance:{" "}
              {highestRisk.distance_miles ?? "N/A"} miles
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

      {/* Individual checkpoint weather breakdown */}
      <div className="checkpoint-weather-list">
        <h3>Checkpoint weather breakdown</h3>

        {forecastData.map((item, index) => {
          const forecast = item.forecast;

          const reasons = item.isAvailable
            ? forecast?.risk?.reasons || []
            : [];

          return (
            <article
              className="checkpoint-weather-card"
              key={item.checkpoint_id || index}
            >
              <div className="checkpoint-weather-header">
                <div>
                  <strong>
                    {item.checkpoint_id ||
                      `Checkpoint ${index + 1}`}
                  </strong>

                  <span>
                    {item.distance_miles ?? "N/A"} miles
                  </span>
                </div>

                <span className={riskClass(item.risk)}>
                  {item.risk.replace("_", " ")}
                </span>
              </div>

              {/* Weather measurements */}
              <div className="checkpoint-measurements">

                <div>
                  <span>Wind</span>
                  <strong>
                    {getMeasurement(
                      item,
                      "wind",
                      "wind_speed_mph"
                    )} mph
                  </strong>
                </div>

                <div>
                  <span>Rainfall</span>
                  <strong>
                    {getMeasurement(
                      item,
                      "rain",
                      "rain_inches_per_hour"
                    )} in/hr
                  </strong>
                </div>

                <div>
                  <span>Snowfall</span>
                  <strong>
                    {getMeasurement(
                      item,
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

              {/* Risk explanation */}
              {reasons.length > 0 && (
                <div className="checkpoint-risk-reasons">
                  {reasons.map((reason, reasonIndex) => (
                    <p key={reasonIndex}>
                      • {reason}
                    </p>
                  ))}
                </div>
              )}

              {/* Missing or incomplete forecast warning */}
              {!item.isAvailable && (
                <p className="weather-unavailable-message">
                  Weather data unavailable or incomplete for
                  this forecast hour.
                </p>
              )}

            </article>
          );
        })}
      </div>

    </section>
  );
}

export default WeatherSummary;
