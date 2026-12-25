
import { useEffect, useMemo } from "react";

import {
  MapContainer,
  TileLayer,
  Polyline,
  CircleMarker,
  Popup,
  useMap,
} from "react-leaflet";

import L from "leaflet";

const ROUTE_COLORS = [
  "#60a5fa",
  "#f59e0b",
  "#a78bfa",
];

const RISK_COLORS = {
  LOW: "#22c55e",
  MODERATE: "#eab308",
  HIGH: "#f97316",
  SEVERE: "#ef4444",
  NO_TRAVEL: "#dc2626",
  UNAVAILABLE: "#94a3b8",
};

const RISK_INTENSITY = {
  LOW: 0.15,
  MODERATE: 0.4,
  HIGH: 0.65,
  SEVERE: 0.9,
  NO_TRAVEL: 1,
};

function FitRoutes({ positions }) {
  const map = useMap();

  useEffect(() => {
    if (!positions.length) return;

    const bounds = L.latLngBounds(positions);

    if (bounds.isValid()) {
      map.fitBounds(bounds, {
        padding: [35, 35],
        maxZoom: 13,
      });
    }
  }, [map, positions]);

  return null;
}


function WeatherHeatLayer({ points }) {
  const map = useMap();

  useEffect(() => {
    if (!points.length) return;

    if (!map.getPane("weatherHeat")) {
      map.createPane("weatherHeat");
      map.getPane("weatherHeat").style.zIndex = "350";
    }

    const heatLayer = L.layerGroup(
      points.map(([latitude, longitude, intensity]) => {
        let color = "#22c55e";

        if (intensity >= 0.9) {
          color = "#ef4444";
        } else if (intensity >= 0.65) {
          color = "#f97316";
        } else if (intensity >= 0.4) {
          color = "#eab308";
        }

        return L.circleMarker([latitude, longitude], {
          pane: "weatherHeat",
          radius: 24,
          stroke: false,
          fillColor: color,
          fillOpacity: 0.25,
          interactive: false,
        });
      })
    );

    heatLayer.addTo(map);

    return () => {
      map.removeLayer(heatLayer);
    };
  }, [map, points]);

  return null;
}


function formatWeather(value, unit) {
  if (value === null || value === undefined) {
    return `Unavailable ${unit}`;
  }

  return `${value} ${unit}`;
}

function getForecast(checkpoint, forecastHour) {
  const forecasts = checkpoint.forecasts || [];

  return (
    forecasts.find(
      (forecast) => forecast.offset_hours === forecastHour
    ) || null
  );
}

function RouteMap({
  routes = [],
  selectedRouteId,
  onRouteSelect,
  forecastHour = 0,
}) {
  const routeLayers = useMemo(() => {
    return routes.map((route, index) => {
      const geometry = Array.isArray(route.geometry)
        ? route.geometry
        : [];

      const positions = geometry
        .filter(
          (point) =>
            Array.isArray(point) &&
            point.length >= 2 &&
            Number.isFinite(Number(point[0])) &&
            Number.isFinite(Number(point[1])) &&
            Math.abs(Number(point[0])) <= 180 &&
            Math.abs(Number(point[1])) <= 90
        )
        .map((point) => [
          Number(point[1]),
          Number(point[0]),
        ]);

      return {
        route,
        positions,
        color: ROUTE_COLORS[index % ROUTE_COLORS.length],
      };
    });
  }, [routes]);

  const activeRouteId =
    routes.some((route) => route.route_id === selectedRouteId)
      ? selectedRouteId
      : routes.find((route) => route.is_recommended)?.route_id ??
        routes[0]?.route_id;

  const allPositions = useMemo(
    () => routeLayers.flatMap((layer) => layer.positions),
    [routeLayers]
  );

  const selectedRoute = routes.find(
    (route) => route.route_id === activeRouteId
  );

  const timelineCheckpoints = useMemo(
    () =>
      selectedRoute?.weather_timeline?.checkpoints || [],
    [selectedRoute]
  );
  

  const hasTimeline = timelineCheckpoints.length > 0;

  const selectedCheckpoints = useMemo(() => {
    if (hasTimeline) {
      return timelineCheckpoints.map((checkpoint) => {
        const forecast = getForecast(checkpoint, forecastHour);

        return {
          ...checkpoint,
          selectedForecast: forecast,
        };
      });
    }

    // Preserve the original ETA-based checkpoint display
    // when hourly timeline data is unavailable.
    return selectedRoute?.checkpoints || [];
  }, [
    hasTimeline,
    timelineCheckpoints,
    forecastHour,
    selectedRoute,
  ]);

  const heatPoints = useMemo(() => {
    return selectedCheckpoints.flatMap((checkpoint) => {
      const latitude = Number(checkpoint.latitude);
      const longitude = Number(checkpoint.longitude);

      if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude)
      ) {
        return [];
      }

      const forecast = checkpoint.selectedForecast;

      if (
        !forecast ||
        forecast.risk_status !== "AVAILABLE" ||
        !forecast.risk
      ) {
        return [];
      }

      const risk = forecast.risk.overall_risk;

      const intensity = RISK_INTENSITY[risk];

      if (intensity === undefined) {
        return [];
      }

      return [[latitude, longitude, intensity]];
    });
  }, [selectedCheckpoints]);

  if (!routes.length || !allPositions.length) {
    return (
      <div className="map-empty">
        <h3>Map geometry unavailable</h3>
        <p>No valid route coordinates were returned.</p>
      </div>
    );
  }

  return (
    <div className="route-map-wrapper">

      <div className="map-toolbar">
        <div>
          <strong>Route visualization</strong>
          <span>
            {routes.length} route option(s) available
          </span>
        </div>

        <span className="map-selection">
          Selected: Route {activeRouteId}
        </span>
      </div>

      {hasTimeline && (
        <div className="forecast-map-status">
          Showing weather forecast at hour {forecastHour}
        </div>
      )}

      <MapContainer
        center={allPositions[0]}
        zoom={9}
        scrollWheelZoom={true}
        className="route-map"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <FitRoutes positions={allPositions} />

        <WeatherHeatLayer points={heatPoints} />

        {routeLayers.map((layer) => {
          const { route, positions, color } = layer;

          const isSelected =
            route.route_id === activeRouteId;

          return (
            <Polyline
              key={route.route_id}
              positions={positions}
              pathOptions={{
                color: isSelected ? "#21c99a" : color,
                weight: isSelected ? 7 : 4,
                opacity: isSelected ? 0.95 : 0.65,
                lineCap: "round",
                lineJoin: "round",
              }}
              eventHandlers={{
                click: () => onRouteSelect?.(route.route_id),
              }}
            >
              <Popup>
                <strong>Route {route.route_id}</strong>
                <br />
                Distance: {route.distance_km} km
                <br />
                Duration: {route.duration_minutes} minutes
                <br />
                {route.is_recommended
                  ? "Recommended route"
                  : "Alternative route"}
              </Popup>
            </Polyline>
          );
        })}

        {selectedCheckpoints.map((checkpoint, index) => {
          const latitude = Number(checkpoint.latitude);
          const longitude = Number(checkpoint.longitude);

          if (
            !Number.isFinite(latitude) ||
            !Number.isFinite(longitude)
          ) {
            return null;
          }

        const forecast = checkpoint.selectedForecast;

        // When a timeline exists, never use old weather data
       // as a fallback for a missing selected-hour forecast.
        const weather = hasTimeline
        ? forecast || {}
        : checkpoint.weather || {};

        const risk = hasTimeline
        ? forecast?.risk?.overall_risk || "UNAVAILABLE"
        : checkpoint.risk?.overall_risk || "UNAVAILABLE";

        const available = hasTimeline
        ? Boolean(
        forecast &&
        forecast.risk_status === "AVAILABLE" &&
        forecast.risk?.overall_risk
        )
        : Boolean(
        checkpoint.weather &&
        checkpoint.risk?.overall_risk
        );

        const riskScore = forecast?.risk?.risk_score ??
        (!hasTimeline ? checkpoint.risk?.risk_score : undefined);

          return (
            <CircleMarker
              key={`${checkpoint.checkpoint_id}-${index}`}
              center={[latitude, longitude]}
              radius={8}
              pathOptions={{
                color: "#ffffff",
                weight: 2,
                fillColor: RISK_COLORS[risk] || "#94a3b8",
                fillOpacity: 0.95,
              }}
            >
              <Popup>
                <div className="checkpoint-popup">
                  <strong>{checkpoint.checkpoint_id}</strong>

                  <p>
                    Distance: {checkpoint.distance_miles ?? "N/A"} miles
                  </p>

                  {forecast && (
                    <p>
                      Forecast hour: {forecast.offset_hours}
                    </p>
                  )}

                  {forecast && (
                    <p>
                      Forecast time: {forecast.forecast_time}
                    </p>
                  )}

                  <p>
                    Risk: <strong>{risk}</strong>
                  </p>

                  {riskScore !== undefined && (
                    <p>Risk score: {riskScore}</p>
                  )}

                  <p>
                    Wind: {formatWeather(
                      weather.wind_speed_mph,
                      "mph"
                    )}
                  </p>

                  <p>
                    Rain: {formatWeather(
                      weather.rain_inches_per_hour,
                      "in/hr"
                    )}
                  </p>

                  <p>
                    Snow: {formatWeather(
                      weather.snowfall_inches_per_hour,
                      "in/hr"
                    )}
                  </p>

                  <p>
                    Load: {
                      forecast?.risk?.load_weight_lb ??
                      checkpoint.risk?.load_weight_lb ??
                      "N/A"
                    } lb
                  </p>

                  {!available && (
                    <p>
                      Weather risk unavailable for this hour.
                    </p>
                  )}
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>

      <div className="map-legend">
        <strong>Weather risk</strong>

        {Object.entries(RISK_COLORS).map(([risk, color]) => (
          <span key={risk}>
            <i style={{ backgroundColor: color }} />
            {risk.replace("_", " ")}
          </span>
        ))}
      </div>

      <div className="heatmap-note">
        Heatmap intensity represents checkpoint risk category,
        not measured rainfall or wind intensity.
      </div>

    </div>
  );
}

export default RouteMap;
