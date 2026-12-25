import { analyzeTrip } from "./services/api";
import {
  LayoutDashboard,
  Route,
  CloudSun,
  MapPinned,
  Settings,
  Bell,
  Search,
  MapPin,
  Navigation,
  CalendarDays,
  Truck,
  ArrowRight,
  ShieldCheck,
  Wind,
  Menu,
} from "lucide-react";
import { useState } from "react";
import "./App.css";
import RouteMap from "./components/map/RouteMap";
import WeatherSummary from "./components/WeatherSummary";
import ForecastSlider from "./components/map/ForecastSlider";
import RouteComparison from "./components/RouteComparison";

function App() {
  const [origin, setOrigin] = useState("Coimbatore");
  const [destination, setDestination] = useState("Tiruppur");
  const [loadWeight, setLoadWeight] = useState("35000");
  const [interval, setInterval] = useState("10");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [tripResult, setTripResult] = useState(null);
  const [selectedRouteId, setSelectedRouteId] = useState(null);
  const [forecastHour, setForecastHour] = useState(0);
  const getDefaultDeparture = () => {
  const date = new Date(Date.now() + 60 * 60 * 1000);
  const localDate = new Date(
    date.getTime() - date.getTimezoneOffset() * 60000
  );

  return localDate.toISOString().slice(0, 16);
  };

  const [departure, setDeparture] = useState(getDefaultDeparture);
  

  const navigation = [
    { label: "Dashboard", icon: LayoutDashboard, active: true },
    { label: "Route Planning", icon: Route },
    { label: "Weather Analysis", icon: CloudSun },
    { label: "Live Map", icon: MapPinned },
  ];

 
async function handleSubmit(event) {
  event.preventDefault();

  setLoading(true);
  setError("");
  setTripResult(null);

  try {
    const tripData = {
      origin: origin.trim(),
      destination: destination.trim(),

      departure_time: new Date(departure).toISOString(),

      load_weight_lb: Number(loadWeight),

      checkpoint_interval_miles: Number(interval),

      target_count: 3,
    };

    const result = await analyzeTrip(tripData);

    setTripResult(result);
    setForecastHour(0);
    setSelectedRouteId(
    result.recommendation?.recommended_route_id ??
    result.routes?.[0]?.route_id ??
    null
    );

  } catch (err) {
    console.error("Trip analysis failed:", err);
    setError(err.message || "Unable to analyze trip.");

  } finally {
    setLoading(false);
  }
}


  return (
    <div className="app-container">

      {/* Sidebar */}
      <aside className="sidebar">

        <div className="brand">
          <div className="brand-icon">
            <Truck size={23} />
          </div>

          <div>
            <h2>RouteWise</h2>
            <span>WEATHER INTELLIGENCE</span>
          </div>
        </div>

        <div className="sidebar-section">
          <p className="section-label">WORKSPACE</p>

          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <button
                className={`nav-item ${item.active ? "active" : ""}`}
                key={item.label}
                type="button"
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="sidebar-bottom">
          <button className="nav-item" type="button">
            <Settings size={19} />
            <span>Settings</span>
          </button>

          <div className="profile">
            <div className="avatar">SR</div>
            <div>
              <strong>Administrator</strong>
              <span>Fleet Manager</span>
            </div>
          </div>
        </div>

      </aside>

      {/* Main content */}
      <main className="main-content">

        {/* Header */}
        <header className="topbar">

          <div className="mobile-menu">
            <Menu size={22} />
          </div>

          <div className="breadcrumb">
            Workspace <span>/</span> Dashboard
          </div>

          <div className="topbar-actions">

            <div className="system-status">
              <span className="status-dot"></span>
              System operational
            </div>

            <button className="icon-button" type="button">
              <Bell size={19} />
            </button>

            <div className="header-avatar">SR</div>

          </div>
        </header>

        {/* Dashboard body */}
        <div className="dashboard-content">

          <section className="welcome-section">
            <div>
              <p className="eyebrow">FLEET MANAGEMENT</p>
              <h1>Weather-Aware Truck Routing</h1>
              <p className="welcome-description">
                Plan safer journeys with intelligent weather
                analysis and optimized truck routes.
              </p>
            </div>

            <div className="live-indicator">
              <span className="status-dot"></span>
              Live monitoring
            </div>
          </section>

          {/* Summary cards */}
          <section className="stats-grid">

            <div className="stat-card">
              <div className="stat-icon blue">
                <Route size={21} />
              </div>

              <span>ROUTE ENGINE</span>
              <h3>Ready</h3>
              <p>Alternative route analysis</p>
            </div>

            <div className="stat-card">
              <div className="stat-icon green">
                <ShieldCheck size={21} />
              </div>

              <span>SAFETY ENGINE</span>
              <h3>Active</h3>
              <p>Weather risk assessment</p>
            </div>

            <div className="stat-card">
              <div className="stat-icon orange">
                <Wind size={21} />
              </div>

              <span>WEATHER MONITOR</span>
              <h3>Connected</h3>
              <p>Forecast service integration</p>
            </div>

            <div className="stat-card">
              <div className="stat-icon purple">
                <MapPinned size={21} />
              </div>

              <span>MAP SERVICE</span>
              <h3>Ready</h3>
              <p>Geographic route visualization</p>
            </div>

          </section>

          {/* Trip planning */}
          <section className="planning-section">

            <div className="section-heading">
              <div>
                <h2>Plan your journey</h2>
                <p>
                  Enter trip details to analyze weather-aware
                  truck routes.
                </p>
              </div>

              <span className="step-label">TRIP PLANNER</span>
            </div>

            <form onSubmit={handleSubmit}>

              <div className="form-grid">

                <div className="form-group">
                  <label>
                    <MapPin size={16} />
                    ORIGIN
                  </label>

                  <input
                    type="text"
                    value={origin}
                    onChange={(e) => setOrigin(e.target.value)}
                    placeholder="Enter starting location"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>
                    <Navigation size={16} />
                    DESTINATION
                  </label>

                  <input
                    type="text"
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    placeholder="Enter destination"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>
                    <CalendarDays size={16} />
                    DEPARTURE DATE & TIME
                  </label>

                  <input
                    type="datetime-local"
                    value={departure}
                    onChange={(e) => setDeparture(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>
                    <Truck size={16} />
                    TRUCK LOAD (LB)
                  </label>

                  <input
                    type="number"
                    min="0"
                    value={loadWeight}
                    onChange={(e) => setLoadWeight(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>
                    <MapPinned size={16} />
                    CHECKPOINT INTERVAL
                  </label>

                  <select
                    value={interval}
                    onChange={(e) => setInterval(e.target.value)}
                  >
                    <option value="10">10 miles</option>
                    <option value="25">25 miles</option>
                    <option value="50">50 miles</option>
                  </select>
                </div>

              </div>

              <div className="form-footer">
                <p>
                  <ShieldCheck size={16} />
                  Weather and road-risk analysis enabled
                </p>

                <button className="primary-button" type="submit">
                  Analyze routes
                  <ArrowRight size={18} />
                </button>
              </div>

            </form>
          </section>

          {/* Results placeholder */}
          
<section className="results-section">

  <div className="section-heading">
    <div>
      <h2>Route analysis</h2>
      <p>
        Weather-aware comparison of alternative truck routes.
      </p>
    </div>

    <span className="step-label">
      {tripResult ? "ANALYSIS COMPLETE" : "AWAITING TRIP"}
    </span>
  </div>

  {loading && (
    <div className="analysis-message" role="status">
      <div className="loading-spinner"></div>
      <h3>Analyzing your journey...</h3>
      <p>
        Fetching routes, checkpoints, weather conditions
        and safety recommendations.
      </p>
    </div>
  )}

  {error && (
    <div className="error-message" role="alert">
      <ShieldCheck size={22} />
      <div>
        <strong>Trip analysis failed</strong>
        <p>{error}</p>
      </div>
    </div>
  )}

  {!loading && tripResult && (
    <div className="analysis-results">

      <div className="recommendation-banner">
        <ShieldCheck size={25} />

        <div>
          <strong>
            {tripResult.status === "SUCCESS"
              ? "Safest available route identified"
              : "No safe route available"}
          </strong>

          <p>{tripResult.recommendation.message}</p>
        </div>
      </div>

      <div className="route-results-grid">

        {tripResult.routes.map((route) => (

          <article
            key={route.route_id}
            className={`route-result-card ${
              route.is_recommended ? "recommended" : ""
            }`}
          >

            <div className="route-card-header">
              <h3>Route {route.route_id}</h3>

              {route.is_recommended && (
                <span className="recommended-tag">
                  RECOMMENDED
                </span>
              )}
            </div>

            <div className="route-metrics">

              <div>
                <span>Distance</span>
                <strong>{route.distance_km} km</strong>
              </div>

              <div>
                <span>Travel time</span>
                <strong>
                  {route.duration_minutes.toFixed(1)} min
                </strong>
              </div>

              <div>
                <span>Severe miles</span>
                <strong>{route.analysis.severe_miles}</strong>
              </div>

              <div>
                <span>High miles</span>
                <strong>{route.analysis.high_miles}</strong>
              </div>

              <div>
                <span>Average risk</span>
                <strong>{route.analysis.average_risk}</strong>
              </div>

              <div>
                <span>Checkpoints</span>
                <strong>{route.checkpoints.length}</strong>
              </div>

            </div>

            <div className="route-risk-footer">
              <span>
                {route.analysis.no_travel_detected
                  ? "NO TRAVEL CONDITION"
                  : "No No-Travel condition detected"}
              </span>
              <button
                  type="button"
                  className="map-select-button"
                  onClick={() => setSelectedRouteId(route.route_id)}
                 >Show on map</button>
            </div>

          </article>

        ))}

      </div>

    </div>
  )}

  {!loading && !error && !tripResult && (
    <div className="empty-results">

      <div className="empty-icon">
        <Search size={29} />
      </div>

      <h3>Ready to analyze your journey?</h3>

      <p>
        Enter your origin and destination above.
        We'll compare available truck routes using
        weather conditions, load weight and safety risks.
      </p>

    </div>
  )}

</section>
        
        {/* Advanced route comparison */}
{tripResult?.routes?.length > 0 && (
  <RouteComparison
    routes={tripResult.routes}
    selectedRouteId={selectedRouteId}
    onRouteSelect={setSelectedRouteId}
    forecastHour={forecastHour}
    recommendation={tripResult.recommendation}
  />
)}

{tripResult?.routes?.length > 0 && (
  <section className="map-section">

    <div className="section-heading">
      <div>
        <h2>Interactive route map</h2>
        <p>
          Explore route alternatives and checkpoint
          weather conditions.
        </p>
      </div>

      <span className="step-label">
        LIVE ROUTE DATA
      </span>
    </div>

    <ForecastSlider
      value={forecastHour}
      onChange={setForecastHour}
      startTime={departure}
    />

    <RouteMap
    routes={tripResult.routes}
    selectedRouteId={selectedRouteId}
    onRouteSelect={setSelectedRouteId}
    forecastHour={forecastHour}
    />

  </section>
)}

{/* Weather intelligence dashboard */}
    {tripResult?.routes?.length > 0 ? (
     <WeatherSummary
       routes={tripResult.routes}
       selectedRouteId={selectedRouteId}
       forecastHour={forecastHour}
      />
      ) : (
      <section className="weather-preview">

       <div className="section-heading">
        <div>
         <h2>Weather intelligence</h2>
         <p>Weather data will appear after trip analysis.</p>
        </div>
        </div>

       <div className="weather-placeholder">
        <CloudSun size={30} />
        <span>Waiting for trip data</span>
        </div>

     </section>
 )}

          <footer className="footer">
            Weather-Aware Truck Routing System
            <span>Powered by intelligent route analysis</span>
          </footer>

        </div>
      </main>
    </div>
  );
}

export default App;
