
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

function formatWeather(value, unit) {
  if (value === null || value === undefined) {
    return `Unavailable ${unit}`;
  }

  return `${value} ${unit}`;
}

function RouteMap({
  routes = [],
  selectedRouteId,
  onRouteSelect,
}) {
  const routeLayers = useMemo(() => {
    return routes.map((route, index) => {
      const geometry = Array.isArray(route.geometry)
        ? route.geometry
        : [];

      // ORS geometry uses [longitude, latitude].
      // Leaflet expects [latitude, longitude].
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

  if (!routes.length || !allPositions.length) {
    return (
      <div className="map-empty">
        <h3>Map geometry unavailable</h3>
        <p>No valid route coordinates were returned.</p>
      </div>
    );
  }

  const selectedCheckpoints = selectedRoute?.checkpoints || [];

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

          const risk = checkpoint.risk?.overall_risk || "LOW";

          const weather = checkpoint.weather || {};

          return (
            <CircleMarker
              key={`${checkpoint.checkpoint_id}-${index}`}
              center={[latitude, longitude]}
              radius={7}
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
                    Distance: {checkpoint.distance_miles} miles
                  </p>

                  <p>
                    ETA: {checkpoint.estimated_arrival}
                  </p>

                  <p>
                    Risk: <strong>{risk}</strong>
                  </p>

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
                    Load: {checkpoint.risk?.load_weight_lb ?? "N/A"} lb
                  </p>
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>

      <div className="map-legend">
        <strong>Checkpoint risk</strong>

        {Object.entries(RISK_COLORS).map(([risk, color]) => (
          <span key={risk}>
            <i style={{ backgroundColor: color }} />
            {risk.replace("_", " ")}
          </span>
        ))}
      </div>

    </div>
  );
}

export default RouteMap;
