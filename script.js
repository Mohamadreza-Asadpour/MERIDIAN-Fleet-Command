    (function () {
      "use strict";

      /* ========================= CONFIG ========================= */
      const TOTAL_ACTIVE = 42,
        TOTAL_DELAYED = 3,
        TOTAL_MAINT = 2;
      const STATUS_HEX = {
        active: "#0c9a89",
        delayed: "#dc900f",
        maintenance: "#ea4767",
      };
      const STATUS_LABEL = {
        active: "On route",
        delayed: "Delayed",
        maintenance: "In maintenance",
      };
      const DRIVERS = [
        "A. Novak",
        "R. Keane",
        "J. Okoye",
        "M. Farrow",
        "T. Lindqvist",
        "S. Batra",
        "D. Marchetti",
        "L. Ferreira",
        "K. Solberg",
        "H. Aoyama",
        "P. Vance",
        "E. Duarte",
        "N. Kapoor",
        "B. Meyers",
        "C. Larsson",
        "W. Osei",
        "G. Petrov",
        "F. Andrade",
        "I. Kowalski",
        "Y. Tanaka",
        "O. Brandt",
        "R. Salinas",
        "M. Coetzee",
        "J. Renner",
        "A. Beaumont",
        "S. Okafor",
        "V. Lindgren",
      ];
      const CARGO = [
        "General freight",
        "Refrigerated goods",
        "Palletized cargo",
        "Retail stock",
        "Auto parts",
        "Bulk containers",
        "Fragile goods",
        "Construction materials",
      ];

      // Real hub locations spread across Germany, used as depots / route endpoints.
      const HUBS = [
        { name: "Berlin Nord Hub", lat: 52.52, lon: 13.405 },
        { name: "Hamburg Port Depot", lat: 53.5511, lon: 9.9937 },
        { name: "Munich South Terminal", lat: 48.1351, lon: 11.582 },
        { name: "Cologne Cross-dock", lat: 50.9375, lon: 6.9603 },
        { name: "Frankfurt Central", lat: 50.1109, lon: 8.6821 },
        { name: "Stuttgart Yard", lat: 48.7758, lon: 9.1829 },
        { name: "Düsseldorf Gateway", lat: 51.2277, lon: 6.7735 },
        { name: "Leipzig Distribution", lat: 51.3397, lon: 12.3731 },
        { name: "Dortmund Depot", lat: 51.5136, lon: 7.4653 },
        { name: "Dresden Terminal", lat: 51.0504, lon: 13.7373 },
        { name: "Hannover Logistics Park", lat: 52.3759, lon: 9.732 },
        { name: "Nuremberg Hub", lat: 49.4521, lon: 11.0767 },
        { name: "Bremen Coastal Depot", lat: 53.0793, lon: 8.8017 },
        { name: "Essen Yard", lat: 51.4556, lon: 7.0116 },
      ];

      const MAP_CENTER = [51.1657, 10.4515];

      /* ========================= STATE ========================= */
      let map, streetLayer, satLayer;
      let vehicles = [];
      let selectedId = null;
      let activeFilter = "all";
      let searchQuery = "";
      let routeCache = {}; // key "latlon|latlon" -> {points:[[lat,lon]...], distances:[...], total}
      let selectedPolyline = null,
        selectedPolylineGlow = null,
        selectedStartMarker = null,
        selectedEndMarker = null;
      let lastTick = performance.now();

      function rand(a, b) {
        return Math.random() * (b - a) + a;
      }
      function pick(arr) {
        return arr[Math.floor(Math.random() * arr.length)];
      }
      function pad(n) {
        return n.toString().padStart(2, "0");
      }
      function fmtId(i) {
        return "MRD-" + (100 + i);
      }

      /* ========================= GEO HELPERS ========================= */
      function haversine(a, b) {
        const R = 6371000;
        const dLat = ((b[0] - a[0]) * Math.PI) / 180;
        const dLon = ((b[1] - a[1]) * Math.PI) / 180;
        const la1 = (a[0] * Math.PI) / 180,
          la2 = (b[0] * Math.PI) / 180;
        const h =
          Math.sin(dLat / 2) ** 2 +
          Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2;
        return 2 * R * Math.asin(Math.sqrt(h));
      }
      function bearing(a, b) {
        const la1 = (a[0] * Math.PI) / 180,
          la2 = (b[0] * Math.PI) / 180;
        const dLon = ((b[1] - a[1]) * Math.PI) / 180;
        const y = Math.sin(dLon) * Math.cos(la2);
        const x =
          Math.cos(la1) * Math.sin(la2) -
          Math.sin(la1) * Math.cos(la2) * Math.cos(dLon);
        return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
      }
      function lerp(a, b, t) {
        return a + (b - a) * t;
      }
      function interpPoint(a, b, t) {
        return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
      }

      function fallbackCurve(a, b) {
        // gentle multi-point curve between two hubs, used if live routing is unavailable
        const pts = [];
        const steps = 10;
        const dLat = b.lat - a.lat,
          dLon = b.lon - a.lon;
        const dist = haversine([a.lat, a.lon], [b.lat, b.lon]);
        const bendMag = Math.min(0.012, dist / 6000000);
        const bendDir = Math.abs(dLat * 1000 + dLon * 731) % 2 === 0 ? 1 : -1;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const lat = lerp(a.lat, b.lat, t);
          const lon = lerp(a.lon, b.lon, t);
          const bend = Math.sin(t * Math.PI) * bendMag * bendDir;
          pts.push([lat + bend * 0.6, lon - bend * 0.9]);
        }
        return pts;
      }

      function buildDistances(points) {
        const distances = [0];
        let total = 0;
        for (let i = 1; i < points.length; i++) {
          total += haversine(points[i - 1], points[i]);
          distances.push(total);
        }
        return { distances, total };
      }

      async function fetchRoadRoute(a, b) {
        const controller = new AbortController();
        const t = setTimeout(() => controller.abort(), 4500);
        try {
          const url = `https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=simplified&geometries=geojson`;
          const res = await fetch(url, { signal: controller.signal });
          clearTimeout(t);
          if (!res.ok) throw new Error("bad response");
          const data = await res.json();
          const coords =
            data.routes &&
            data.routes[0] &&
            data.routes[0].geometry &&
            data.routes[0].geometry.coordinates;
          if (!coords || coords.length < 2) throw new Error("no geometry");
          return coords.map((c) => [c[1], c[0]]); // lon,lat -> lat,lon
        } catch (e) {
          clearTimeout(t);
          return fallbackCurve(a, b);
        }
      }

      async function getRoute(hubA, hubB) {
        const key = hubA.name + "__" + hubB.name;
        if (routeCache[key]) return routeCache[key];
        const rev = hubB.name + "__" + hubA.name;
        if (routeCache[rev]) {
          const r = routeCache[rev];
          const points = r.points.slice().reverse();
          const built = buildDistances(points);
          routeCache[key] = {
            points,
            distances: built.distances,
            total: built.total,
          };
          return routeCache[key];
        }
        const points = await fetchRoadRoute(hubA, hubB);
        const built = buildDistances(points);
        routeCache[key] = {
          points,
          distances: built.distances,
          total: built.total,
        };
        return routeCache[key];
      }

      function pointAtDistance(route, dist) {
        const pts = route.points,
          dists = route.distances;
        const d = Math.max(0, Math.min(route.total, dist));
        let lo = 0,
          hi = dists.length - 1;
        while (lo < hi - 1) {
          const mid = (lo + hi) >> 1;
          if (dists[mid] <= d) lo = mid;
          else hi = mid;
        }
        const segLen = dists[hi] - dists[lo] || 1;
        const t = (d - dists[lo]) / segLen;
        const pos = interpPoint(pts[lo], pts[hi], t);
        const head = bearing(pts[lo], pts[hi]);
        return { pos, heading: head };
      }

      /* ========================= VEHICLE MODEL ========================= */
      function buildVehicles() {
        const list = [];
        let n = 1;
        function addBatch(status, count) {
          for (let i = 0; i < count; i++) {
            const home = pick(HUBS);
            let dest = pick(HUBS);
            while (dest === home) dest = pick(HUBS);
            const speedKmh =
              status === "active"
                ? rand(65, 138)
                : status === "delayed"
                  ? rand(6, 20)
                  : 0;
            list.push({
              id: fmtId(n++),
              status,
              driver: pick(DRIVERS),
              cargo: pick(CARGO),
              home,
              dest,
              speedKmh,
              fuel: rand(status === "maintenance" ? 12 : 24, 96),
              route: null,
              distanceTraveled: 0,
              direction: 1,
              marker: null,
              lastTickHeading: 0,
              etaMin: status === "maintenance" ? null : rand(8, 140),
            });
          }
        }
        addBatch("active", TOTAL_ACTIVE);
        addBatch("delayed", TOTAL_DELAYED);
        addBatch("maintenance", TOTAL_MAINT);
        return list;
      }

      /* ========================= MAP SETUP ========================= */
      function initMap() {
        map = L.map("mapEl", {
          zoomControl: false,
          attributionControl: true,
          minZoom: 4,
        }).setView(MAP_CENTER, 6);
        streetLayer = L.tileLayer(
          "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
          {
            subdomains: "abcd",
            maxZoom: 20,
            attribution: "",
          },
        ).addTo(map);
        satLayer = L.tileLayer(
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
          {
            maxZoom: 19,
            attribution: "Tiles &copy; Esri",
          },
        );
        L.control.zoom({ position: "bottomright" }).addTo(map);
        L.control
          .scale({ position: "bottomleft", metric: true, imperial: false })
          .addTo(map);

        HUBS.forEach((h) => {
          L.marker([h.lat, h.lon], {
            icon: L.divIcon({
              className: "hub-icon",
              html: `<div class="hub-pin"><svg viewBox="0 0 24 24" fill="none" stroke="#0b1c33" stroke-width="2.4"><path d="M3 10l9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-9z"/></svg></div><div class="hub-label">${h.name}</div>`,
              iconSize: [16, 16],
              iconAnchor: [8, 8],
            }),
            interactive: false,
          }).addTo(map);
        });

        document
          .getElementById("layerStreets")
          .addEventListener("click", () => switchLayer("streets"));
        document
          .getElementById("layerSat")
          .addEventListener("click", () => switchLayer("sat"));
        document
          .getElementById("fabRecenter")
          .addEventListener("click", fitAll);

        const mapEl = document.getElementById("mapEl");
        function updateLabelDensity() {
          mapEl.classList.toggle("zoomed-out", map.getZoom() < 7);
        }
        map.on("zoomend", updateLabelDensity);
        updateLabelDensity();
      }

      function switchLayer(which) {
        document
          .getElementById("layerStreets")
          .classList.toggle("on", which === "streets");
        document
          .getElementById("layerSat")
          .classList.toggle("on", which === "sat");
        if (which === "streets") {
          if (map.hasLayer(satLayer)) map.removeLayer(satLayer);
          if (!map.hasLayer(streetLayer)) streetLayer.addTo(map);
        } else {
          if (map.hasLayer(streetLayer)) map.removeLayer(streetLayer);
          if (!map.hasLayer(satLayer)) satLayer.addTo(map);
        }
      }

      function fitAll() {
        const pts = vehicles
          .filter((v) => v.marker)
          .map((v) => v.marker.getLatLng());
        if (pts.length)
          map.fitBounds(L.latLngBounds(pts), { padding: [40, 40] });
      }

      function truckMarkerHtml(status) {
        return `<div class="truck-wrap ${status}" style="--m-color:${STATUS_HEX[status]}">
    <div class="truck-halo"></div>
    <div class="truck-body"><div class="truck-rot"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2 L19 21 L12 17 L5 21 Z"/></svg></div></div>
  </div>`;
      }

      function createMarkers() {
        vehicles.forEach((v) => {
          const startLatLng = [v.home.lat, v.home.lon];
          v.marker = L.marker(startLatLng, {
            icon: L.divIcon({
              className: "truck-divicon",
              html: truckMarkerHtml(v.status),
              iconSize: [22, 22],
              iconAnchor: [11, 11],
            }),
            zIndexOffset: v.status === "active" ? 200 : 100,
          }).addTo(map);
          v.marker.on("click", () => selectVehicle(v.id));
        });
      }

      /* ========================= ROUTE LOADING ========================= */
      async function loadAllRoutes() {
        const badge = document.getElementById("connBadge");
        badge.classList.add("show");
        const pairs = [];
        const seen = new Set();
        vehicles.forEach((v) => {
          const key = v.home.name + "__" + v.dest.name;
          const revKey = v.dest.name + "__" + v.home.name;
          if (!seen.has(key) && !seen.has(revKey)) {
            seen.add(key);
            pairs.push([v.home, v.dest]);
          }
        });
        let done = 0;
        for (const [a, b] of pairs) {
          document.getElementById("connText").textContent =
            `Snapping routes to road network… (${done + 1}/${pairs.length})`;
          await getRoute(a, b);
          done++;
        }
        // assign to vehicles + set initial position along route with random progress
        for (const v of vehicles) {
          v.route = await getRoute(v.home, v.dest);
          if (v.status === "maintenance") {
            v.marker.setLatLng([v.home.lat, v.home.lon]);
            v.marker
              .getElement()
              ?.querySelector(".truck-rot")
              ?.style.setProperty("transform", "rotate(0deg)");
          } else {
            v.distanceTraveled = rand(0, v.route.total);
            const p = pointAtDistance(v.route, v.distanceTraveled);
            v.marker.setLatLng(p.pos);
            setHeading(v, p.heading);
          }
        }
        badge.classList.remove("show");
        fitAll();
      }

      function setHeading(v, heading) {
        v.lastTickHeading = heading;
        const el = v.marker.getElement();
        if (el) {
          const rot = el.querySelector(".truck-rot");
          if (rot) rot.style.transform = `rotate(${heading}deg)`;
        }
      }

      /* ========================= ANIMATION LOOP ========================= */
      function animate(now) {
        const dt = Math.min(0.5, (now - lastTick) / 1000);
        lastTick = now;
        vehicles.forEach((v) => {
          if (v.status === "maintenance" || !v.route) return;
          const speedMps = v.speedKmh / 3.6;
          v.distanceTraveled += speedMps * dt * v.direction;
          if (v.distanceTraveled >= v.route.total) {
            v.distanceTraveled = v.route.total;
            v.direction = -1;
          }
          if (v.distanceTraveled <= 0) {
            v.distanceTraveled = 0;
            v.direction = 1;
          }
          const p = pointAtDistance(v.route, v.distanceTraveled);
          v.marker.setLatLng(p.pos);
          setHeading(v, p.heading);
          // gentle speed / fuel drift
          v.speedKmh += rand(-1.2, 1.2);
          if (v.status === "active")
            v.speedKmh = Math.min(142, Math.max(55, v.speedKmh));
          if (v.status === "delayed")
            v.speedKmh = Math.min(24, Math.max(0, v.speedKmh));
          v.fuel = Math.max(4, v.fuel - dt * 0.02);
          if (v.etaMin !== null) v.etaMin = Math.max(1, v.etaMin - dt * 0.02);
        });
        if (selectedId) refreshSelectedRouteVisual(false);
        requestAnimationFrame(animate);
      }

      /* ========================= ROUTE VISUAL FOR SELECTED ========================= */
      function clearRouteVisual() {
        [
          selectedPolyline,
          selectedPolylineGlow,
          selectedStartMarker,
          selectedEndMarker,
        ].forEach((l) => {
          if (l) map.removeLayer(l);
        });
        selectedPolyline =
          selectedPolylineGlow =
          selectedStartMarker =
          selectedEndMarker =
            null;
      }

      function refreshSelectedRouteVisual(fresh) {
        const v = vehicles.find((x) => x.id === selectedId);
        if (!v || !v.route) return;
        if (fresh) {
          clearRouteVisual();
          selectedPolylineGlow = L.polyline(v.route.points, {
            color: "#0ea5e9",
            weight: 7,
            opacity: 0.16,
            className: "route-glow",
          }).addTo(map);
          selectedPolyline = L.polyline(v.route.points, {
            color: "#0ea5e9",
            weight: 3,
            opacity: 0.9,
            dashArray: "1 10",
            lineCap: "round",
          }).addTo(map);
          selectedStartMarker = L.circleMarker([v.home.lat, v.home.lon], {
            radius: 5,
            color: "#0ea5e9",
            weight: 2,
            fillColor: "#fff",
            fillOpacity: 1,
          }).addTo(map);
          selectedEndMarker = L.circleMarker([v.dest.lat, v.dest.lon], {
            radius: 5,
            color: "#ea4767",
            weight: 2,
            fillColor: "#fff",
            fillOpacity: 1,
          }).addTo(map);
        }
      }

      /* ========================= FILTER / LIST / STATS ========================= */
      function getFiltered() {
        return vehicles.filter((v) => {
          if (activeFilter !== "all" && v.status !== activeFilter)
            return false;
          if (searchQuery) {
            const q = searchQuery.toLowerCase();
            if (
              !(
                v.id.toLowerCase().includes(q) ||
                v.driver.toLowerCase().includes(q) ||
                v.home.name.toLowerCase().includes(q) ||
                v.dest.name.toLowerCase().includes(q)
              )
            )
              return false;
          }
          return true;
        });
      }

      function renderStats() {
        document.getElementById("statActive").textContent = vehicles.filter(
          (v) => v.status === "active",
        ).length;
        document.getElementById("statDelayed").textContent = vehicles.filter(
          (v) => v.status === "delayed",
        ).length;
        document.getElementById("statMaint").textContent = vehicles.filter(
          (v) => v.status === "maintenance",
        ).length;
      }

      function renderList() {
        const wrap = document.getElementById("vlist");
        const filtered = getFiltered();
        document.getElementById("listCount").textContent =
          filtered.length + " unit" + (filtered.length === 1 ? "" : "s");
        wrap.innerHTML = filtered
          .map(
            (v) => `
  <div class="vitem ${v.id === selectedId ? "sel" : ""}" data-id="${v.id}">
    <span class="vdot ${v.status === "active" ? "blink" : ""}" style="background:${STATUS_HEX[v.status]}"></span>
    <div class="vinfo">
      <div class="vid">${v.id}</div>
      <div class="vsub">${v.driver} · ${v.home.name} → ${v.dest.name}</div>
    </div>
    <div class="vspeed">${v.status === "maintenance" ? "—" : Math.round(v.speedKmh) + " km/h"}<small>${STATUS_LABEL[v.status]}</small></div>
  </div>
`,
          )
          .join("");
        wrap
          .querySelectorAll(".vitem")
          .forEach((el) =>
            el.addEventListener("click", () =>
              selectVehicle(el.getAttribute("data-id")),
            ),
          );
      }

      function updateMarkerVisualStates() {
        const filtered = new Set(getFiltered().map((v) => v.id));
        vehicles.forEach((v) => {
          const el = v.marker.getElement();
          if (!el) return;
          el.style.opacity = filtered.has(v.id) ? "1" : "0.2";
          const wrap = el.querySelector(".truck-wrap");
          if (wrap) wrap.classList.toggle("sel", v.id === selectedId);
        });
      }

      /* ========================= DETAIL PANEL ========================= */
      function fmtEta(min) {
        const d = new Date();
        d.setMinutes(d.getMinutes() + min);
        const h = d.getHours(),
          m = d.getMinutes();
        return `${h % 12 || 12}:${pad(m)} ${h >= 12 ? "PM" : "AM"}`;
      }

      function renderDetail(fresh) {
        const panel = document.getElementById("dpanel");
        const empty = document.getElementById("detailEmpty");
        const v = vehicles.find((x) => x.id === selectedId);
        if (!v) {
          panel.classList.remove("on");
          empty.style.display = "flex";
          closeMobileSheet();
          return;
        }
        empty.style.display = "none";
        panel.classList.add("on");
        const ll = v.marker.getLatLng();
        const badgeColor = STATUS_HEX[v.status];
        const progressPct = v.route
          ? Math.round((v.distanceTraveled / v.route.total) * 100)
          : 0;

        if (!fresh) {
          document.getElementById("dLat").textContent =
            ll.lat.toFixed(5) + "°";
          document.getElementById("dLon").textContent =
            ll.lng.toFixed(5) + "°";
          document.getElementById("dSpeed").innerHTML =
            Math.round(v.speedKmh) + "<small> km/h</small>";
          document.getElementById("dHeading").textContent =
            Math.round(v.lastTickHeading) + "°";
          document.getElementById("dFuel").textContent =
            Math.round(v.fuel) + "%";
          document.getElementById("dFuelBar").style.width = v.fuel + "%";
          document.getElementById("dProgress").style.width =
            progressPct + "%";
          document.getElementById("dProgressPct").textContent =
            progressPct + "% of route complete";
          if (v.etaMin !== null) {
            document.getElementById("dEta").textContent = fmtEta(v.etaMin);
          }
          document.getElementById("dFresh").textContent = "synced just now";
          return;
        }

        panel.innerHTML = `
  <div class="dhead">
    <div class="dhead-top">
      <div class="id disp">${v.id}</div>
      <div class="dclose" id="dcloseBtn"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M6 6l12 12M18 6L6 18"/></svg></div>
    </div>
    <div class="dbadge" style="background:${badgeColor}22; color:${badgeColor}"><i></i>${STATUS_LABEL[v.status]}</div>
  </div>
  <div class="dbody">
    <div class="dgroup">
      <div class="dgroup-label">POSITION <span class="fresh" id="dFresh">synced just now</span></div>
      <div class="grid2">
        <div class="tile"><div class="tl">LATITUDE</div><div class="tv" id="dLat">${ll.lat.toFixed(5)}°</div></div>
        <div class="tile"><div class="tl">LONGITUDE</div><div class="tv" id="dLon">${ll.lng.toFixed(5)}°</div></div>
      </div>
    </div>
    <div class="dgroup">
      <div class="dgroup-label">TELEMETRY</div>
      <div class="grid2">
        <div class="tile"><div class="tl">SPEED</div><div class="tv big" id="dSpeed">${Math.round(v.speedKmh)}<small> km/h</small></div></div>
        <div class="tile"><div class="tl">HEADING</div><div class="tv" id="dHeading">${Math.round(v.lastTickHeading)}°</div></div>
      </div>
    </div>
    <div class="dgroup">
      <div class="dgroup-label">DRIVER</div>
      <div class="driver-row">
        <div class="driver-ava">${v.driver
          .split(" ")
          .map((p) => p[0])
          .join("")}</div>
        <div><div class="driver-name">${v.driver}</div><div class="driver-sub">${v.cargo}</div></div>
      </div>
    </div>
    <div class="dgroup">
      <div class="dgroup-label">FUEL LEVEL</div>
      <div class="tile">
        <div style="display:flex; justify-content:space-between; align-items:baseline;">
          <span class="tv" id="dFuel">${Math.round(v.fuel)}%</span>
          <span style="font-size:10px; color:var(--text-3); font-weight:600;">${v.fuel < 25 ? "LOW — refuel soon" : "NOMINAL"}</span>
        </div>
        <div class="fuel-bar"><div class="fuel-fill" id="dFuelBar" style="width:${v.fuel}%"></div></div>
      </div>
    </div>
    <div class="dgroup">
      <div class="dgroup-label">ROUTE</div>
      <div class="tile">
        <div class="route-line"><span class="dotstart"></span>${v.home.name}</div>
        <div class="route-track"><div class="route-fill" id="dProgress" style="width:${progressPct}%"></div></div>
        <div class="route-line" style="justify-content:flex-end;">${v.dest.name}<span class="dotend"></span></div>
        <div class="route-pct" id="dProgressPct">${progressPct}% of route complete</div>
      </div>
    </div>
    <div class="dgroup" style="margin-bottom:4px;">
      <div class="dgroup-label">ESTIMATED ARRIVAL</div>
      <div class="eta-tile">
        <div><div class="l">${v.status === "maintenance" ? "Vehicle offline" : "Arriving at " + v.dest.name}</div><div class="v" id="dEta">${v.etaMin === null ? "—" : fmtEta(v.etaMin)}</div></div>
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="var(--sky-dark)" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
      </div>
    </div>
  </div>`;
        document
          .getElementById("dcloseBtn")
          .addEventListener("click", () => selectVehicle(null));
      }

      /* ========================= SELECTION ========================= */
      function selectVehicle(id) {
        selectedId = id;
        renderList();
        updateMarkerVisualStates();
        clearRouteVisual();
        if (id) {
          refreshSelectedRouteVisual(true);
          const v = vehicles.find((x) => x.id === id);
          if (v)
            map.panTo(v.marker.getLatLng(), { animate: true, duration: 0.6 });
        }
        renderDetail(true);
        if (window.innerWidth <= 980 && id) openMobileSheet();
        else if (!id) closeMobileSheet();
      }

      /* ========================= MOBILE ========================= */
      const detailEl = document.getElementById("detail");
      function openMobileSheet() {
        detailEl.classList.add("open");
        document.getElementById("sheetBackdrop").classList.add("on");
      }
      function closeMobileSheet() {
        detailEl.classList.remove("open");
        document.getElementById("sheetBackdrop").classList.remove("on");
      }
      document
        .getElementById("sheetBackdrop")
        .addEventListener("click", () => selectVehicle(null));

      /* Swipe-down-to-dismiss on the mobile sheet handle */
      (function () {
        const handleHit = document.getElementById("sheetHandleHit");
        let startY = 0,
          curY = 0,
          dragging = false,
          sheetHeight = 0;
        function onStart(e) {
          if (window.innerWidth > 980) return;
          dragging = true;
          startY = curY = e.clientY;
          sheetHeight = detailEl.getBoundingClientRect().height || 1;
          detailEl.classList.add("dragging");
          handleHit.setPointerCapture &&
            e.pointerId != null &&
            handleHit.setPointerCapture(e.pointerId);
        }
        function onMove(e) {
          if (!dragging) return;
          curY = e.clientY;
          const dy = Math.max(0, curY - startY);
          detailEl.style.transform = `translateY(${dy}px)`;
        }
        function onEnd() {
          if (!dragging) return;
          dragging = false;
          detailEl.classList.remove("dragging");
          const dy = Math.max(0, curY - startY);
          detailEl.style.transform = "";
          if (dy > sheetHeight * 0.22) selectVehicle(null);
        }
        handleHit.addEventListener("pointerdown", onStart);
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onEnd);
        window.addEventListener("pointercancel", onEnd);
      })();

      const tabMap = document.getElementById("tabMap"),
        tabList = document.getElementById("tabList");
      tabMap.addEventListener("click", () => {
        tabMap.classList.add("on");
        tabList.classList.remove("on");
        document.getElementById("sidebar").classList.remove("showmob");
        document.getElementById("mapwrap").classList.remove("hidemob");
        setTimeout(() => map && map.invalidateSize(), 50);
      });
      tabList.addEventListener("click", () => {
        tabList.classList.add("on");
        tabMap.classList.remove("on");
        document.getElementById("sidebar").classList.add("showmob");
        document.getElementById("mapwrap").classList.add("hidemob");
      });

      document.getElementById("filterRow").addEventListener("click", (e) => {
        const chip = e.target.closest(".chip");
        if (!chip) return;
        document
          .querySelectorAll(".chip")
          .forEach((c) => c.classList.remove("on"));
        chip.classList.add("on");
        activeFilter = chip.getAttribute("data-f");
        renderList();
        updateMarkerVisualStates();
      });
      document
        .getElementById("searchInput")
        .addEventListener("input", (e) => {
          searchQuery = e.target.value.trim();
          renderList();
          updateMarkerVisualStates();
        });

      /* ========================= CLOCK ========================= */
      function tickClock() {
        const d = new Date();
        document.getElementById("clock").textContent =
          `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
      }
      setInterval(tickClock, 1000);
      tickClock();

      /* ========================= LIST REFRESH (throttled) ========================= */
      setInterval(() => {
        renderList();
        if (selectedId) renderDetail(false);
      }, 1400);

      /* ========================= DISPATCH TICKER ========================= */
      const TICKER_TEMPLATES = [
        (v) => `<b>${v.id}</b> departed ${v.home.name}`,
        (v) => `<b>${v.id}</b> arrived at ${v.dest.name}`,
        (v) =>
          `<b>${v.id}</b> speed normalized to ${Math.round(v.speedKmh)} km/h`,
        (v) => `<b>${v.id}</b> checkpoint passed near ${pick(HUBS).name}`,
        (v) => `<b>${v.id}</b> fuel level at ${Math.round(v.fuel)}%`,
        (v) => `<b>${v.id}</b> route re-optimized — ETA updated`,
        (v) => `<b>${v.id}</b> geofence entry: ${v.dest.name}`,
      ];
      function pushTicker() {
        const feed = document.getElementById("tickerFeed");
        const v = pick(vehicles.filter((x) => x.status !== "maintenance"));
        if (!v) return;
        const line = document.createElement("div");
        line.className = "ticker-line";
        line.innerHTML = pick(TICKER_TEMPLATES)(v);
        feed.innerHTML = "";
        feed.appendChild(line);
        requestAnimationFrame(() =>
          requestAnimationFrame(() => line.classList.add("show")),
        );
      }
      setInterval(pushTicker, 3600);

      /* ========================= INIT ========================= */
      async function init() {
        vehicles = buildVehicles();
        initMap();
        createMarkers();
        renderStats();
        renderList();
        pushTicker();
        if (window.innerWidth <= 980)
          document.getElementById("sidebar").classList.remove("showmob");
        await loadAllRoutes();
        lastTick = performance.now();
        requestAnimationFrame(animate);
        window.addEventListener("resize", () => map && map.invalidateSize());
        window.addEventListener("orientationchange", () =>
          setTimeout(() => map && map.invalidateSize(), 300),
        );
      }
      init();
    })();
