import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapPin } from "./Icons.jsx";

const RISK_COLOR_MAP = {
  LOW: {
    bg: "#10B981",
    border: "#059669",
    text: "#065F46",
    lightBg: "#ECFDF5",
    label: "LOW (0-30)",
  },
  MEDIUM: {
    bg: "#F59E0B",
    border: "#D97706",
    text: "#92400E",
    lightBg: "#FFFBEB",
    label: "MEDIUM (31-60)",
  },
  HIGH: {
    bg: "#F97316",
    border: "#EA580C",
    text: "#9A3412",
    lightBg: "#FFF7ED",
    label: "HIGH (61-80)",
  },
  CRITICAL: {
    bg: "#EF4444",
    border: "#DC2626",
    text: "#991B1B",
    lightBg: "#FEF2F2",
    label: "CRITICAL (81-100)",
  },
};

export default function MineRiskHeatmap({
  minesRisk = [],
  onSelectMine,
  selectedMineId,
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersRef = useRef([]);
  const linesRef = useRef([]);
  const initialFitRef = useRef(false);
  const lastCoordsHashRef = useRef("");
  const [filterLevel, setFilterLevel] = useState("ALL");

  const filteredMines =
    filterLevel === "ALL"
      ? minesRisk
      : minesRisk.filter((m) => m.riskLevel === filterLevel);

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return;

    // Centered on central India coal mining belt
    const map = L.map(mapContainerRef.current, {
      center: [23.2, 84.5],
      zoom: 6,
      minZoom: 4,
      maxZoom: 14,
      scrollWheelZoom: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | COALGUARD Risk Intelligence',
      maxZoom: 18,
    }).addTo(map);

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Reset fit flag if filter changes so map re-centers on active filtered sites
  useEffect(() => {
    initialFitRef.current = false;
  }, [filterLevel]);

  // Update Markers & apply rendering-layer visual offset for nearby/overlapping mines
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const renderMarkers = () => {
      // Clear previous markers & connector lines
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      linesRef.current.forEach((line) => line.remove());
      linesRef.current = [];

      const bounds = L.latLngBounds([]);

      // 1. Collect mines with valid geographic coordinates (database coordinates remain 100% untouched)
      const validMines = [];
      filteredMines.forEach((mine) => {
        let rawLat = 23.7;
        let rawLng = 86.4;
        if (mine.coordinates) {
          if (typeof mine.coordinates === "object") {
            rawLat = mine.coordinates.lat ?? mine.coordinates.latitude ?? rawLat;
            rawLng = mine.coordinates.lng ?? mine.coordinates.longitude ?? rawLng;
          } else if (typeof mine.coordinates === "string") {
            try {
              const p = JSON.parse(mine.coordinates);
              rawLat = p.lat ?? p.latitude ?? rawLat;
              rawLng = p.lng ?? p.longitude ?? rawLng;
            } catch {}
          }
        } else {
          if (mine.latitude !== undefined) rawLat = mine.latitude;
          if (mine.longitude !== undefined) rawLng = mine.longitude;
        }

        const lat = Number(rawLat);
        const lng = Number(rawLng);

        if (!isNaN(lat) && !isNaN(lng)) {
          const trueLatLng = L.latLng(lat, lng);
          validMines.push({
            mine,
            trueLatLng,
            trueLat: lat,
            trueLng: lng,
          });
          bounds.extend(trueLatLng);
        }
      });

      // 2. Identify visual overlap clusters based on current screen pixel distance
      // Badges are ~85px wide and ~32px high; if distance < 75px, they overlap visually
      const COLLISION_THRESHOLD = 75;
      const n = validMines.length;
      const visited = new Set();
      const clusters = [];

      for (let i = 0; i < n; i++) {
        if (visited.has(i)) continue;
        const cluster = [i];
        visited.add(i);

        for (let j = i + 1; j < n; j++) {
          if (visited.has(j)) continue;
          const ptI = map.latLngToLayerPoint(validMines[i].trueLatLng);
          const ptJ = map.latLngToLayerPoint(validMines[j].trueLatLng);
          if (ptI.distanceTo(ptJ) < COLLISION_THRESHOLD) {
            cluster.push(j);
            visited.add(j);
          }
        }
        clusters.push(cluster);
      }

      // 3. Render markers: if clustered, apply visual display offset & leader line
      clusters.forEach((cluster) => {
        if (cluster.length === 1) {
          // Single mine without collision -> place at true coordinates
          const item = validMines[cluster[0]];
          createMarker(item.mine, item.trueLatLng);
        } else if (cluster.length === 2) {
          // Pair of nearby/overlapping mines (e.g. Jharia & Kusmunda)
          // Sort north-to-south: northern mine first
          const sorted = cluster
            .map((idx) => validMines[idx])
            .sort((a, b) => b.trueLat - a.trueLat);

          const mineTop = sorted[0]; // e.g. Jharia (lat: 23.7431)
          const mineBottom = sorted[1]; // e.g. Kusmunda (lat: 23.7000)

          const ptTop = map.latLngToLayerPoint(mineTop.trueLatLng);
          const ptBottom = map.latLngToLayerPoint(mineBottom.trueLatLng);

          // Visual displacement only at rendering layer:
          // Northern mine offset up-left, southern mine offset down-right
          const offsetPtTop = ptTop.add(L.point(-44, -26));
          const offsetPtBottom = ptBottom.add(L.point(44, 26));

          const visualLatLngTop = map.layerPointToLatLng(offsetPtTop);
          const visualLatLngBottom = map.layerPointToLatLng(offsetPtBottom);

          // Draw visual connector line between the two markers:
          //           Jharia ●
          //                  \
          //                   ● Kusmunda
          const connector = L.polyline([visualLatLngTop, visualLatLngBottom], {
            color: "#94a3b8", // slate-400
            weight: 2,
            dashArray: "4, 4",
            opacity: 0.85,
            interactive: false,
          }).addTo(map);
          linesRef.current.push(connector);

          // Subtle anchor dot at true geographic center coordinates
          [mineTop.trueLatLng, mineBottom.trueLatLng].forEach((truePt) => {
            const anchor = L.circleMarker(truePt, {
              radius: 3,
              color: "#64748b",
              fillColor: "#94a3b8",
              fillOpacity: 0.9,
              interactive: false,
            }).addTo(map);
            linesRef.current.push(anchor);
          });

          // Create both markers independently visible and clickable
          createMarker(mineTop.mine, visualLatLngTop);
          createMarker(mineBottom.mine, visualLatLngBottom);
        } else {
          // 3 or more clustered mines -> radial spiderfy
          const items = cluster.map((idx) => validMines[idx]);
          const centerPt = items
            .reduce(
              (acc, item) => acc.add(map.latLngToLayerPoint(item.trueLatLng)),
              L.point(0, 0)
            )
            .divideBy(items.length);

          const radius = 52;
          items.forEach((item, k) => {
            const angle = (2 * Math.PI * k) / items.length - Math.PI / 2;
            const offsetPt = centerPt.add(
              L.point(radius * Math.cos(angle), radius * Math.sin(angle))
            );
            const visualLatLng = map.layerPointToLatLng(offsetPt);

            const connector = L.polyline([item.trueLatLng, visualLatLng], {
              color: "#94a3b8",
              weight: 1.5,
              dashArray: "3, 3",
              opacity: 0.8,
              interactive: false,
            }).addTo(map);
            linesRef.current.push(connector);

            createMarker(item.mine, visualLatLng);
          });
        }
      });

      // Compute coordinate signature to detect database coordinate updates
      const currentCoordsHash = validMines
        .map((vm) => `${vm.mine.mineId || vm.mine.id}:${vm.trueLat},${vm.trueLng}`)
        .join("|");
      const isCoordsChanged =
        lastCoordsHashRef.current !== "" &&
        lastCoordsHashRef.current !== currentCoordsHash;

      // Auto fit once initially, on filter change, or if a mine's coordinates changed in the database
      if (bounds.isValid() && filteredMines.length > 0) {
        if (!initialFitRef.current || isCoordsChanged) {
          map.fitBounds(bounds, { padding: [35, 35], maxZoom: 8 });
          initialFitRef.current = true;
        }
      }
      lastCoordsHashRef.current = currentCoordsHash;
    };

    const createMarker = (mine, displayLatLng) => {
      const level = mine.riskLevel || "LOW";
      const colors = RISK_COLOR_MAP[level] || RISK_COLOR_MAP.LOW;
      const isSelected =
        selectedMineId &&
        (mine.mineId === selectedMineId || mine.id === selectedMineId);
      const isCriticalOrHigh = level === "CRITICAL" || level === "HIGH";

      // Custom pulsing HTML badge marker
      const markerHtml = `
        <div class="relative flex items-center justify-center cursor-pointer group" style="transform: translate(-50%, -50%);">
          ${
            isCriticalOrHigh
              ? `<div class="absolute w-10 h-10 rounded-full animate-ping opacity-60" style="background-color: ${colors.bg};"></div>`
              : ""
          }
          <div class="relative flex items-center gap-1.5 px-2.5 py-1 rounded-full shadow-lg font-bold text-[11px] text-white transition-all transform hover:scale-110 border ${
            isSelected ? "ring-4 ring-offset-1 ring-blue-500 scale-110" : ""
          }" style="background-color: ${colors.bg}; border-color: ${colors.border};">
            <span class="w-2 h-2 rounded-full bg-white animate-pulse"></span>
            <span>${mine.mineCode.replace("MINE-", "")}</span>
            <span class="px-1.5 py-0.2 rounded bg-black/25 text-[10px]">${mine.riskScore}</span>
          </div>
        </div>
      `;

      const icon = L.divIcon({
        className: "custom-mine-risk-marker",
        html: markerHtml,
        iconSize: [0, 0],
      });

      const marker = L.marker(displayLatLng, { icon }).addTo(map);

      // Extract primary risk factor label
      const primaryFactor = mine.factors
        ? Object.values(mine.factors).sort(
            (a, b) => b.score / b.max - a.score / a.max
          )[0]?.label || "Operational Factor"
        : "Operational Factor";

      const popupContent = document.createElement("div");
      popupContent.className = "p-1 text-slate-800 text-xs font-sans min-w-[220px]";
      popupContent.innerHTML = `
        <div class="border-b border-[#D8E1ED] pb-2 mb-2">
          <div class="flex items-center justify-between gap-2">
            <span class="font-mono text-[10px] font-bold text-[#64748B]">${mine.mineCode}</span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase text-white" style="background-color: ${colors.bg};">
              ${level} RISK
            </span>
          </div>
          <h4 class="text-sm font-bold text-[#14213D] mt-0.5 leading-snug">${mine.mineName}</h4>
          <p class="text-[11px] text-[#64748B]">${mine.coalfield || "Coalfield"} • ${mine.state || "India"}</p>
        </div>

        <div class="grid grid-cols-2 gap-2 mb-2">
          <div class="rounded bg-[#EAF0F8] p-1.5 border border-[#D8E1ED]">
            <span class="text-[10px] text-[#64748B] block">Risk Score</span>
            <span class="text-sm font-bold" style="color: ${colors.border};">${mine.riskScore}/100</span>
          </div>
          <div class="rounded bg-[#EAF0F8] p-1.5 border border-[#D8E1ED]">
            <span class="text-[10px] text-[#64748B] block">Compliance</span>
            <span class="text-sm font-bold text-emerald-700">${Number(mine.complianceScore ?? 100).toFixed(1)}%</span>
          </div>
          <div class="rounded bg-[#EAF0F8] p-1.5 border border-[#D8E1ED]">
            <span class="text-[10px] text-[#64748B] block">Open Violations</span>
            <span class="text-sm font-bold text-[#14213D]">${mine.openViolationsCount ?? 0}</span>
          </div>
          <div class="rounded bg-[#EAF0F8] p-1.5 border border-[#D8E1ED]">
            <span class="text-[10px] text-[#64748B] block">Open CAPA</span>
            <span class="text-sm font-bold text-amber-700">${mine.openCapaCount ?? 0}</span>
          </div>
        </div>

        <div class="rounded bg-[#FFF2D6] p-1.5 border border-amber-200 text-[11px] text-amber-900 mb-2.5">
          <strong class="font-semibold block text-[#14213D]">Primary Risk Factor:</strong>
          <span>${primaryFactor}</span>
        </div>

        <button id="btn-inspect-${mine.mineId || mine.id}" class="w-full text-center py-1.5 px-3 rounded-md bg-[#F59E0B] hover:bg-[#F59E0B]/90 text-[#14213D] font-bold text-xs transition cursor-pointer flex items-center justify-center gap-1 shadow-xs">
          <span>Inspect Detailed Risk</span>
          &rarr;
        </button>
      `;

      // Attach button click event to open detailed risk panel for this specific mine
      const inspectBtn = popupContent.querySelector(
        `#btn-inspect-${mine.mineId || mine.id}`
      );
      if (inspectBtn) {
        inspectBtn.addEventListener("click", () => {
          if (onSelectMine) onSelectMine(mine);
        });
      }

      marker.bindPopup(popupContent, { minWidth: 220, maxWidth: 260 });

      // Double-click badge marker directly opens risk details panel
      marker.on("dblclick", (e) => {
        L.DomEvent.stopPropagation(e);
        if (onSelectMine) onSelectMine(mine);
      });

      markersRef.current.push(marker);
    };

    // Render initially
    renderMarkers();

    // Re-calculate visual offsets whenever zoom changes (e.g. at high zoom, markers separate naturally)
    map.on("zoomend", renderMarkers);

    return () => {
      map.off("zoomend", renderMarkers);
    };
  }, [filteredMines, onSelectMine, selectedMineId]);

  return (
    <div className="rounded-xl border border-[#D8E1ED] bg-white p-4 shadow-xs">
      {/* Map Header Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3 border-b border-[#D8E1ED] pb-3">
        <div>
          <div className="flex items-center space-x-2">
            <MapPin className="h-5 w-5 text-[#F59E0B]" />
            <h3 className="text-base font-bold text-[#14213D]">National Mine Risk Heatmap</h3>
            <span className="inline-flex items-center rounded-full bg-[#EAF0F8] border border-[#D8E1ED] px-2 py-0.5 text-[11px] font-semibold text-[#1E3A5F]">
              {filteredMines.length} Sites Monitored
            </span>
          </div>
          <p className="text-xs text-[#64748B] mt-0.5">
            Geospatial statutory risk visualization across major Indian coalfields (DGMS &amp; MoEFCC jurisdictions). Coordinates shown are statutory approximate site locations.
          </p>
        </div>

        {/* Level Filters */}
        <div className="flex items-center flex-wrap gap-1.5 text-xs">
          <span className="text-[#64748B] font-medium mr-1 text-[11px]">Filter:</span>
          {["ALL", "CRITICAL", "HIGH", "MEDIUM", "LOW"].map((level) => {
            const isActive = filterLevel === level;
            return (
              <button
                key={level}
                onClick={() => setFilterLevel(level)}
                className={`px-2.5 py-1 rounded-md font-semibold text-[11px] transition cursor-pointer ${
                  isActive
                    ? "bg-[#14213D] text-white shadow-xs"
                    : "bg-[#EAF0F8] text-[#1E3A5F] hover:bg-white border border-[#D8E1ED]"
                }`}
              >
                {level}
              </button>
            );
          })}
        </div>
      </div>

      {/* Leaflet Map Canvas */}
      <div
        ref={mapContainerRef}
        className="w-full h-80 sm:h-96 rounded-lg border border-[#D8E1ED] overflow-hidden shadow-inner relative z-0"
      />

      {/* Legend & Summary Footer */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#D8E1ED] text-xs text-[#64748B]">
        <div className="flex items-center flex-wrap gap-3">
          <span className="font-semibold text-[#14213D] text-[11px]">Risk Levels:</span>
          <div className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
            <span className="text-[11px] text-[#64748B]">Low (0–30)</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
            <span className="text-[11px] text-[#64748B]">Medium (31–60)</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-orange-500"></span>
            <span className="text-[11px] text-[#64748B]">High (61–80)</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse"></span>
            <span className="text-[11px] text-rose-700 font-semibold">Critical (81–100)</span>
          </div>
        </div>

        <div className="text-[11px] text-[#64748B]">
          Click any mine marker to view dynamic telemetry, inspection audit, and violation breakdown
        </div>
      </div>
    </div>
  );
}
