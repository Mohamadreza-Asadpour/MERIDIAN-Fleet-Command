# 🚛 MERIDIAN — Fleet Command

### Real-Time Fleet Tracking & Intelligent Logistics Visualization

\<p align="center">   \<strong>One Fleet. Complete Visibility. Smarter Operations.\</strong> \</p>

\<p align="center">   A modern interactive fleet management dashboard featuring live vehicle simulation, road-based route visualization, logistics monitoring, and detailed vehicle telemetry. \</p>

---

## 🌍 Overview

**MERIDIAN Fleet Command** is a modern logistics visualization platform designed to monitor and manage vehicle fleets through an interactive geographic dashboard.

Built with a focus on operational visibility and user experience, MERIDIAN provides a centralized interface for tracking vehicle movements, monitoring fleet statuses, exploring transportation routes, and accessing detailed vehicle information.

The platform combines interactive mapping, animated vehicle tracking, dynamic statistics, and intelligent route visualization to create an immersive fleet management experience.

## ✨ Key Features

### 🗺️ Interactive Fleet Map

- Interactive geographic map powered by Leaflet.
- Vehicle markers with animated movement.
- Multiple logistics hubs across Germany.
- Street and satellite map layers.
- Automatic map positioning and recentering.
- Road-based route visualization.

### 🚚 Vehicle Tracking

- Dynamic fleet movement simulation.
- Individual vehicle identification.
- Driver and cargo information.
- Vehicle speed monitoring.
- Fuel level visualization.
- Estimated arrival time (ETA).
- Direction and route progress tracking.

### 📊 Fleet Analytics

Monitor fleet performance through dynamic statistics:

| Metric           | Description                     |
| ---------------- | ------------------------------- |
| Active Vehicles  | Vehicles currently on route     |
| Delayed Vehicles | Vehicles experiencing delays    |
| Maintenance      | Vehicles undergoing maintenance |
| Fleet Overview   | Total vehicle distribution      |

**Demo Fleet Configuration:**

- 42 Active Vehicles
- 3 Delayed Vehicles
- 2 Vehicles in Maintenance
- 47 Vehicles in Total

### 🔍 Advanced Fleet Filtering

- View all vehicles.
- Filter active vehicles.
- Identify delayed vehicles.
- Monitor maintenance vehicles.
- Search by vehicle ID.
- Search by driver name.
- Search by transportation route.

### 📍 Intelligent Route Visualization

- Road routing through the OSRM Routing API.
- Automatic route geometry retrieval.
- Route distance calculations.
- Vehicle movement along route coordinates.
- Direction and bearing calculations.
- Fallback route generation when routing services are unavailable.
- Route caching for improved performance.

### 📡 Dispatch Activity Feed

- Dynamic dispatch notifications.
- Automatic activity updates.
- Vehicle movement events.
- Operational status messages.

### 🚛 Detailed Vehicle Telemetry

Select any vehicle to access its detailed information:

- Vehicle identification number.
- Driver information.
- Cargo category.
- Current operational status.
- Speed and fuel level.
- Destination and origin.
- Route progress.
- Estimated arrival time.

### 📱 Responsive Interface

- Desktop dashboard layout.
- Mobile-friendly fleet navigation.
- Interactive mobile vehicle details panel.
- Touch-friendly controls.
- Adaptive interface components.

---

## 🛠️ Technology Stack

| Technology                     | Purpose                            |
| ------------------------------ | ---------------------------------- |
| HTML5                          | Application structure              |
| CSS3                           | Modern styling and animations      |
| Vanilla JavaScript             | Application logic and interactions |
| Leaflet.js 1.9.4               | Interactive mapping                |
| OpenStreetMap-compatible tiles | Geographic visualization           |
| OSRM API                       | Road routing and route geometry    |
| CartoDB                        | Map tile rendering                 |
| Esri World Imagery             | Satellite map layer                |
| Google Fonts                   | Typography                         |

## 🏗️ Architecture & Project Structure

```text
MERIDIAN/
│
├── index.html       # Main application interface
│
├── style.css        # Dashboard styling and animations
│
└── script.js        # Fleet simulation and application logic
```

## ⚡ Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/USERNAME/meridian-fleet.git
```

### 2. Navigate to the Project

```bash
cd meridian-fleet
```

### 3. Run the Application

You can open `index.html` directly in a modern browser.

Alternatively, start a local development server:

```bash
python -m http.server 8000
```

Open the following address:

```text
http://localhost:8000
```

No backend installation or database configuration is required.

## 🌐 External Services

MERIDIAN uses external services for mapping and route visualization:

- **Leaflet:** Interactive map rendering.
- **CartoDB:** Street map tiles.
- **Esri:** Satellite imagery.
- **OSRM:** Road route calculation.

An active internet connection is required for these external resources.

If the OSRM routing service is unavailable, the application automatically generates fallback routes for visualization.

## ⚙️ Technical Highlights

The project demonstrates several practical JavaScript and geospatial programming concepts:

- Haversine formula for geographic distance calculations.
- Bearing calculations for directional movement.
- Linear interpolation between geographic coordinates.
- Animated vehicle positioning along routes.
- Asynchronous API requests.
- Route caching and reverse-route optimization.
- Dynamic DOM rendering.
- Responsive layout management.
- Event-driven application architecture.

## 🔮 Future Improvements

Potential extensions for a production-ready fleet management system:

- Integration with real GPS tracking devices.
- WebSocket-based live telemetry.
- Backend API and database integration.
- Driver authentication and management.
- Historical route tracking.
- Advanced fuel consumption analytics.
- Fleet maintenance scheduling.
- Automated delivery notifications.
- Route optimization and traffic-aware planning.
- Multi-user access and permission management.

## 👨‍💻 Developer

**Mohammadreza Asadpoor**

Software Developer | Web Development | AI & Technology

🌐 Website: [https://mmd-ai.com](https://mmd-ai.com)

**Project:** MERIDIAN — Fleet Command

**Category:** Fleet Management / Logistics Technology / Geospatial Visualization

---

\<p align="center">
&#x20; \<strong>Track Smarter. Move Faster. Operate Better.\</strong>
\</p>

\<p align="center">
&#x20; © 2026 MERIDIAN Fleet Command
\</p>
