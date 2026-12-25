

function getWeatherSummary(route, forecastHour) {
  const checkpoints = Array.isArray(
    route.weather_timeline?.checkpoints
  )
    ? route.weather_timeline.checkpoints
    : [];

  const riskLevels = [
    "LOW",
    "MODERATE",
    "HIGH",
    "SEVERE",
    "NO_TRAVEL",
  ];

  const forecasts = checkpoints.map((checkpoint) => {
    const checkpointForecasts = Array.isArray(
      checkpoint.forecasts
    )
      ? checkpoint.forecasts
      : [];

    const forecast = checkpointForecasts.find(
      (item) => item.offset_hours === forecastHour
    );

    const scoreValue = forecast?.risk?.risk_score;
    const score = Number(scoreValue);
    const risk = forecast?.risk?.overall_risk;

    const available =
      forecast?.risk_status === "AVAILABLE" &&
      riskLevels.includes(risk) &&
      scoreValue !== null &&
      scoreValue !== undefined &&
      scoreValue !== "" &&
      Number.isFinite(score);

    return {
      forecast,
      available,
      risk: available ? risk : "UNAVAILABLE",
      score: available ? score : null,
    };
  });

  const availableForecasts = forecasts.filter(
    (item) => item.available
  );

  const riskCounts = Object.fromEntries(
    riskLevels.map((level) => [
      level,
      forecasts.filter(
        (item) => item.available && item.risk === level
      ).length,
    ])
  );

  const averageRiskScore = availableForecasts.length
    ? availableForecasts.reduce(
        (total, item) => total + item.score,
        0
      ) / availableForecasts.length
    : null;

  const riskOrder = [
    "NO_TRAVEL",
    "SEVERE",
    "HIGH",
    "MODERATE",
    "LOW",
  ];

  const highestRisk = riskOrder.find(
    (level) => riskCounts[level] > 0
  ) || "UNAVAILABLE";

  return {
    totalCheckpoints: checkpoints.length,
    availableCount: availableForecasts.length,
    unavailableCount: forecasts.filter(
      (item) => !item.available
    ).length,
    averageRiskScore,
    highestRisk,
    riskCounts,
  };
}


function formatMetric(value, suffix = "") {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return "N/A";
  }

  return `${number.toFixed(1)}${suffix}`;
}

function RouteComparison({
  routes = [],
  selectedRouteId,
  onRouteSelect,
  forecastHour = 0,
  recommendation,
}) {
  if (!routes.length) {
    return null;
  }

  const comparisons = routes.map((route) => ({
    route,
    weather: getWeatherSummary(route, forecastHour),
  }));

  const comparableRoutes = comparisons.filter(
    (item) => item.weather.averageRiskScore !== null
  );

  const lowestAverageRisk = comparableRoutes.length
    ? Math.min(
        ...comparableRoutes.map(
          (item) => item.weather.averageRiskScore
        )
      )
    : null;

  const bestWeatherRoutes =
    lowestAverageRisk === null
      ? []
      : comparableRoutes.filter(
          (item) =>
            Math.abs(
              item.weather.averageRiskScore - lowestAverageRisk
            ) < 0.000001
        );

  const bestWeatherRouteIds = bestWeatherRoutes.map(
    (item) => item.route.route_id
  );

  return (
    <section className="route-comparison-section">
      <div className="route-comparison-heading">
        <div>
          <h2>Advanced route comparison</h2>
          <p>
            Compare route distance, travel time and checkpoint
            weather risk at forecast hour {forecastHour}.
          </p>
        </div>

        <span className="comparison-hour">
          FORECAST: {forecastHour}H
        </span>
      </div>

      {recommendation?.message && (
        <div className="comparison-recommendation">
          <strong>Official route recommendation</strong>
          <p>{recommendation.message}</p>
          <small>
            This recommendation comes from the backend route analysis.
          </small>
        </div>
      )}

      {bestWeatherRoutes.length > 0 && (
        <div className="comparison-weather-leader">
          <strong>Lowest average checkpoint risk at hour {forecastHour}</strong>
          <p>
            {bestWeatherRouteIds.length === 1
              ? `Route ${bestWeatherRouteIds[0]} currently has the lowest average checkpoint risk score (${lowestAverageRisk.toFixed(2)}).`
              : `Routes ${bestWeatherRouteIds.join(", ")} are tied for the lowest average checkpoint risk score (${lowestAverageRisk.toFixed(2)}).`}
          </p>
          <small>
            This is a forecast-hour comparison, not a replacement
            for the official route recommendation.
          </small>
        </div>
      )}

      <div className="route-comparison-grid">
        {comparisons.map(({ route, weather }) => {
          const isSelected =
            route.route_id === selectedRouteId;

          const isRecommended = route.is_recommended;

          const isLowestRisk =
            bestWeatherRouteIds.includes(route.route_id);

          const analysis = route.analysis || {};

          return (
            <article
              className={`route-comparison-card ${
                isSelected ? "comparison-selected" : ""
              }`}
              key={route.route_id}
            >
              <div className="comparison-card-heading">
                <h3>Route {route.route_id}</h3>

                <div className="comparison-badges">
                  {isRecommended && (
                    <span className="official-route-badge">
                      RECOMMENDED
                    </span>
                  )}

                  {isLowestRisk && (
                    <span className="lowest-risk-badge">
                      LOWEST RISK
                    </span>
                  )}
                </div>
              </div>

              <div className="comparison-primary-metrics">
                <div>
                  <span>Distance</span>
                  <strong>
                    {formatMetric(route.distance_km, " km")}
                  </strong>
                </div>

                <div>
                  <span>Travel time</span>
                  <strong>
                    {formatMetric(route.duration_minutes, " min")}
                  </strong>
                </div>
              </div>

              <div className="comparison-divider" />

              <div className="comparison-weather-metrics">
                <div>
                  <span>Average risk score</span>
                  <strong>
                    {weather.averageRiskScore === null
                      ? "N/A"
                      : weather.averageRiskScore.toFixed(2)}
                  </strong>
                </div>

                <div>
                  <span>Highest risk</span>
                  <strong>{weather.highestRisk.replace("_", " ")}</strong>
                </div>

                <div>
                  <span>Available forecasts</span>
                  <strong>
                    {weather.availableCount}/{weather.totalCheckpoints}
                  </strong>
                </div>

                <div>
                  <span>Unavailable</span>
                  <strong>{weather.unavailableCount}</strong>
                </div>
              </div>

              <div className="comparison-risk-counts">
                <span>Checkpoint risk distribution</span>

                {Object.entries(weather.riskCounts).map(
                  ([level, count]) => (
                    <div key={level}>
                      <span>{level.replace("_", " ")}</span>
                      <strong>{count}</strong>
                    </div>
                  )
                )}
              </div>

              <div className="comparison-original-analysis">
                <span>Original route analysis</span>
                <p>
                  Severe miles: {analysis.severe_miles ?? "N/A"}
                  {" · "}
                  High miles: {analysis.high_miles ?? "N/A"}
                </p>
              </div>

              <button
                type="button"
                className="comparison-select-button"
                aria-pressed={isSelected}
                onClick={() => onRouteSelect?.(route.route_id)}
              >
                {isSelected ? "Currently selected" : "Select route"}
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default RouteComparison;
