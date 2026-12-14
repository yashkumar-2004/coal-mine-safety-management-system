import { useEffect, useRef, useState } from "react";
import { Activity, Droplets, Flame, Pause, Play, Plus, Radio, RefreshCw, Wind, X, Zap } from "./Icons.jsx";
import { getTelemetryHistory, ingestTelemetry, simulateTelemetry } from "../lib/api.js";

export function TelemetryView({
  telemetry,
  mines,
  _allMines,
  onRefresh,
  currentRole,
  assignedMine,
  assignedMineId,
  isIngestModalOpen: externalModalOpen,
  onCloseIngestModal,
}) {
  const [isAutoStreaming, setIsAutoStreaming] = useState(false);
  const [history, setHistory] = useState([]);
  const [internalModalOpen, setInternalModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const isMineManager = currentRole === "MINE_MANAGER" || currentRole === "mine_manager";
  const isMineInspector = currentRole === "MINE_INSPECTOR" || currentRole === "mine_inspector" || currentRole === "inspector";
  const isScopedUser = isMineManager || isMineInspector;

  const isIngestModalOpen = externalModalOpen !== undefined ? externalModalOpen : internalModalOpen;
  const setIsIngestModalOpen = (open) => {
    if (externalModalOpen !== undefined && onCloseIngestModal && !open) {
      onCloseIngestModal();
    }
    setInternalModalOpen(open);
  };

  const onRefreshRef = useRef(onRefresh);
  useEffect(() => {
    onRefreshRef.current = onRefresh;
  });

  const [formData, setFormData] = useState({
    mine_id: isScopedUser && assignedMineId ? assignedMineId : mines[0]?.id || "",
    sensor_code: isScopedUser && assignedMine ? `SNS-${assignedMine.code.replace("MINE-", "")}-01` : "SNS-PIT-01",
    location_name: isScopedUser && assignedMine
      ? `${assignedMine.name} - Active Working Panel`
      : "Active Working Face Heading 4",
    methane_ch4: 0.45,
    carbon_monoxide_co: 15.0,
    pm25: 42.0,
    pm10: 85.0,
    ambient_noise_db: 68.0,
    water_ph: 7.2,
    temperature_c: 28.5,
    humidity_pct: 75.0,
  });



  const loadHistory = async () => {
    try {
      const data = await getTelemetryHistory({
        limit: 30,
        mine_id: isScopedUser ? assignedMineId : undefined,
      });
      setHistory(data.history || []);
    } catch (err) {
      console.error("Load telemetry history error:", err);
    }
  };

  // Fetch telemetry history on mount
  useEffect(() => {
    let cancelled = false;
    async function fetchHistory() {
      try {
        const data = await getTelemetryHistory({
          limit: 30,
          mine_id: isScopedUser ? assignedMineId : undefined,
        });
        if (!cancelled) setHistory(data.history || []);
      } catch (err) {
        console.error("Load telemetry history error:", err);
      }
    }
    fetchHistory();
    return () => {
      cancelled = true;
    };
  }, [isScopedUser, assignedMineId]);

  // Auto-stream interval effect
  useEffect(() => {
    let interval = null;
    if (isAutoStreaming) {
      interval = setInterval(async () => {
        try {
          await simulateTelemetry();
          if (onRefreshRef.current) onRefreshRef.current();
          const data = await getTelemetryHistory({
            limit: 30,
            mine_id: isScopedUser ? assignedMineId : undefined,
          });
          setHistory(data.history || []);
        } catch (err) {
          console.error("Auto stream error:", err);
        }
      }, 4000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isAutoStreaming, isScopedUser, assignedMineId]);

  const handleManualIngest = async (e) => {
    e.preventDefault();
    setFormError("");
    setIsSubmitting(true);

    try {
      await ingestTelemetry({
        mineId: isScopedUser ? assignedMineId : Number(formData.mine_id),
        mine_id: isScopedUser ? assignedMineId : Number(formData.mine_id),
        sensorId: formData.sensor_code,
        sensor_code: formData.sensor_code,
        location_name: formData.location_name,
        methane: Number(formData.methane_ch4),
        methane_ch4: Number(formData.methane_ch4),
        carbonMonoxide: Number(formData.carbon_monoxide_co),
        carbon_monoxide_co: Number(formData.carbon_monoxide_co),
        particulatePM10: Number(formData.pm10),
        pm10: Number(formData.pm10),
        particulatePM25: Number(formData.pm25),
        pm25: Number(formData.pm25),
        noise: Number(formData.ambient_noise_db),
        ambient_noise_db: Number(formData.ambient_noise_db),
        effluentPH: Number(formData.water_ph),
        water_ph: Number(formData.water_ph),
        temperature: Number(formData.temperature_c),
        temperature_c: Number(formData.temperature_c),
        humidity: Number(formData.humidity_pct),
        humidity_pct: Number(formData.humidity_pct),
      });

      setIsIngestModalOpen(false);
      if (onRefreshRef.current) onRefreshRef.current();
      loadHistory();
    } catch (err) {
      setFormError(err.message || "Failed to ingest telemetry reading");
    } finally {
      setIsSubmitting(false);
    }
  };

  const triggerSingleSimulation = async () => {
    try {
      await simulateTelemetry();
      if (onRefreshRef.current) onRefreshRef.current();
      loadHistory();
    } catch (err) {
      alert("Simulation failed: " + err.message);
    }
  };

  const displayedHistory = isScopedUser && assignedMineId
    ? history.filter((h) => h.mine_id === assignedMineId)
    : history;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center space-x-2">
            <Radio className="h-6 w-6 text-[#F59E0B] animate-pulse" />
            <h1 className="text-2xl font-bold tracking-tight text-[#14213D]">
              {isScopedUser
                ? `${assignedMine?.name || "Assigned Coal Mine"} Pit Telemetry`
                : "Live Pit Environmental & Gas Telemetry"}
            </h1>
          </div>
          <p className="text-sm text-[#64748B]">
            {isScopedUser
              ? `Real-time sensory telemetry tracking Methane (CH4), CO, particulate dust, noise, and pit effluent water pH for ${assignedMine?.code || "MINE-JH-01"}`
              : "Real-time sensory telemetry tracking Methane (CH4), CO, particulate dust, noise, and pit effluent water pH across mines"}
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {isScopedUser && (assignedMine?.status === "Decommissioned" || assignedMine?.status === "Inactive") ? (
            <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-bold text-rose-800">
              Telemetry Sampling Suspended (Decommissioned Site)
            </div>
          ) : (
            <>
              <button
                onClick={() => setIsAutoStreaming(!isAutoStreaming)}
                className={`inline-flex items-center space-x-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold shadow-xs transition cursor-pointer ${
                  isAutoStreaming
                    ? "bg-rose-600 text-white hover:bg-rose-700 animate-pulse"
                    : "bg-emerald-600 text-white hover:bg-emerald-700"
                }`}
              >
                {isAutoStreaming ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isAutoStreaming ? "Pause Live Stream" : "Start Live Stream"}</span>
              </button>

              <button
                onClick={triggerSingleSimulation}
                className="inline-flex items-center space-x-1.5 rounded-lg border border-[#D8E1ED] bg-white px-3 py-2 text-xs font-semibold text-[#1E3A5F] hover:bg-[#EAF0F8] transition cursor-pointer"
              >
                <Zap className="h-3.5 w-3.5 text-[#F59E0B]" />
                <span>Trigger Pulse</span>
              </button>

              <button
                onClick={() => setIsIngestModalOpen(true)}
                className="inline-flex items-center space-x-1.5 rounded-lg bg-[#F59E0B] px-3.5 py-2 text-xs font-bold text-[#14213D] shadow-xs hover:bg-[#F59E0B]/90 transition cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Manual Sensor Ingest</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Role Banner for Scoped Users (Manager & Inspector) */}
      {isScopedUser && (
        <div className="rounded-xl border border-[#D8E1ED] bg-[#EAF0F8] p-3.5 shadow-xs flex items-center justify-between text-xs text-[#17233B]">
          <span>
            <strong className="text-[#14213D]">{isMineManager ? "Mine Manager" : "Mine Inspector"} Telemetry Feed:</strong> Environmental arrays strictly scoped to{" "}
            <strong className="text-[#14213D]">{assignedMine?.name || "Assigned Mine"} ({assignedMine?.code || "MINE-JH-01"})</strong>.
          </span>
          <span className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-[#14213D] border border-[#D8E1ED]">
            Assigned Site Only
          </span>
        </div>
      )}

      {/* Sensor Cards Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {telemetry.length === 0 ? (
          <div className="col-span-full py-12 text-center text-sm text-[#64748B]">
            No sensor telemetry records available. Click &quot;Trigger Pulse&quot; to generate telemetry.
          </div>
        ) : (
          telemetry.map((sensor) => {
            const isCritical = sensor.status === "CRITICAL_ALERT";
            const isWarning = sensor.status === "WARNING";

            return (
              <div
                key={sensor.id}
                className={`rounded-xl border p-5 shadow-xs transition ${
                  isCritical
                    ? "border-rose-300 bg-rose-50/40 shadow-rose-100"
                    : isWarning
                    ? "border-amber-300 bg-[#FFF2D6]/40"
                    : "border-[#D8E1ED] bg-white"
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-mono text-xs font-bold text-[#64748B]">{sensor.sensor_code}</span>
                    <h3 className="mt-0.5 text-base font-bold text-[#14213D]">{sensor.mine_name}</h3>
                    <p className="text-xs text-[#64748B]">{sensor.location_name}</p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      isCritical
                        ? "bg-rose-200 text-rose-900 animate-pulse"
                        : isWarning
                        ? "bg-amber-200 text-amber-900"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {sensor.status}
                  </span>
                </div>

                {/* Sensor Readings Matrix */}
                <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                  {/* Methane */}
                  <div className="rounded-lg bg-[#EAF0F8] p-2.5 border border-[#D8E1ED]">
                    <div className="flex items-center justify-between text-[#64748B]">
                      <span className="flex items-center gap-1 font-medium text-[#17233B]">
                        <Flame className="h-3 w-3 text-[#F59E0B]" /> Methane (CH4)
                      </span>
                      <span className="text-[10px] text-[#64748B]">&lt;0.75%</span>
                    </div>
                    <div className="mt-1 flex items-baseline justify-between">
                      <span
                        className={`text-base font-bold ${
                          sensor.methane_ch4 > 0.75 ? "text-rose-600" : "text-[#14213D]"
                        }`}
                      >
                        {sensor.methane_ch4}% vol
                      </span>
                    </div>
                  </div>

                  {/* Carbon Monoxide */}
                  <div className="rounded-lg bg-[#EAF0F8] p-2.5 border border-[#D8E1ED]">
                    <div className="flex items-center justify-between text-[#64748B]">
                      <span className="flex items-center gap-1 font-medium text-[#17233B]">
                        <Wind className="h-3 w-3 text-blue-600" /> Carbon Monoxide
                      </span>
                      <span className="text-[10px] text-[#64748B]">&lt;50 ppm</span>
                    </div>
                    <div className="mt-1 flex items-baseline justify-between">
                      <span
                        className={`text-base font-bold ${
                          sensor.carbon_monoxide_co > 30 ? "text-amber-600" : "text-[#14213D]"
                        }`}
                      >
                        {sensor.carbon_monoxide_co} ppm
                      </span>
                    </div>
                  </div>

                  {/* PM10 Dust */}
                  <div className="rounded-lg bg-[#EAF0F8] p-2.5 border border-[#D8E1ED]">
                    <div className="flex items-center justify-between text-[#64748B]">
                      <span className="font-medium text-[#17233B]">Particulates (PM10)</span>
                      <span className="text-[10px] text-[#64748B]">&lt;100</span>
                    </div>
                    <div className="mt-1 flex items-baseline justify-between">
                      <span
                        className={`text-base font-bold ${
                          sensor.pm10 > 100 ? "text-amber-600" : "text-[#14213D]"
                        }`}
                      >
                        {sensor.pm10} µg/m³
                      </span>
                    </div>
                  </div>

                  {/* Water pH */}
                  <div className="rounded-lg bg-[#EAF0F8] p-2.5 border border-[#D8E1ED]">
                    <div className="flex items-center justify-between text-[#64748B]">
                      <span className="flex items-center gap-1 font-medium text-[#17233B]">
                        <Droplets className="h-3 w-3 text-cyan-600" /> Effluent pH
                      </span>
                      <span className="text-[10px] text-[#64748B]">6.5 - 8.5</span>
                    </div>
                    <div className="mt-1 flex items-baseline justify-between">
                      <span className="text-base font-bold text-[#14213D]">{sensor.water_ph} pH</span>
                    </div>
                  </div>
                </div>

                {/* Breach Details if any */}
                {Array.isArray(sensor.breach_details) && sensor.breach_details.length > 0 && (
                  <div className="mt-3 rounded-lg bg-rose-50 p-2.5 text-[11px] text-rose-900 border border-rose-200">
                    <strong className="block font-bold">Statutory Threshold Alarm:</strong>
                    <ul className="mt-1 list-inside list-disc space-y-0.5">
                      {sensor.breach_details.map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="mt-3 flex justify-between border-t border-[#D8E1ED] pt-2 text-[10px] text-[#64748B]">
                  <span>Temp: {sensor.temperature_c}°C • Humidity: {sensor.humidity_pct}%</span>
                  <span>Recorded: {new Date(sensor.recorded_at).toLocaleTimeString()}</span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Historical Telemetry Stream Table */}
      <div className="rounded-xl border border-[#D8E1ED] bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Activity className="h-5 w-5 text-[#F59E0B]" />
            <h3 className="text-base font-bold text-[#14213D]">Recent Telemetry Ingest Stream</h3>
          </div>
          <button
            onClick={loadHistory}
            className="flex items-center space-x-1 text-xs text-[#1E3A5F] hover:text-[#14213D] font-semibold cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" />
            <span>Reload Stream</span>
          </button>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#D8E1ED] bg-[#EAF0F8] text-[#14213D]">
              <tr>
                <th className="py-2.5 px-3 font-semibold">Timestamp</th>
                <th className="py-2.5 px-3 font-semibold">Mine Site</th>
                <th className="py-2.5 px-3 font-semibold">Location</th>
                <th className="py-2.5 px-3 font-semibold">CH4 (%)</th>
                <th className="py-2.5 px-3 font-semibold">CO (ppm)</th>
                <th className="py-2.5 px-3 font-semibold">PM10</th>
                <th className="py-2.5 px-3 font-semibold">pH</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D8E1ED]">
              {displayedHistory.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[#64748B]">
                    No historical readings logged yet.
                  </td>
                </tr>
              ) : (
                displayedHistory.map((row) => (
                  <tr key={row.id} className="hover:bg-[#EAF0F8]/50 transition">
                    <td className="py-2 px-3 text-[#64748B] font-mono text-[11px]">
                      {new Date(row.recorded_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                    </td>
                    <td className="py-2 px-3 font-semibold text-[#14213D]">{row.mine_name}</td>
                    <td className="py-2 px-3 text-[#64748B] max-w-[200px] truncate">{row.location_name}</td>
                    <td className={`py-2 px-3 font-mono font-bold ${row.methane_ch4 > 0.75 ? "text-rose-600" : "text-[#14213D]"}`}>
                      {row.methane_ch4}%
                    </td>
                    <td className="py-2 px-3 font-mono text-[#17233B]">{row.carbon_monoxide_co}</td>
                    <td className="py-2 px-3 font-mono text-[#17233B]">{row.pm10}</td>
                    <td className="py-2 px-3 font-mono text-[#17233B]">{row.water_ph}</td>
                    <td className="py-2 px-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          row.status === "CRITICAL_ALERT"
                            ? "bg-rose-100 text-rose-800"
                            : row.status === "WARNING"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual Sensor Ingest Modal */}
      {isIngestModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#14213D]/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-[#D8E1ED] p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#D8E1ED] pb-3">
              <div>
                <h3 className="text-base font-bold text-[#14213D]">Manual Sensor Reading Ingest</h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Real-time environmental submission checked against statutory DGMS &amp; MoEFCC limits
                </p>
              </div>
              <button onClick={() => setIsIngestModalOpen(false)} className="text-[#64748B] hover:text-[#14213D] cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="mt-3 rounded-lg bg-rose-50 p-3 text-xs text-rose-700 border border-rose-200">
                {formError}
              </div>
            )}

            <form onSubmit={handleManualIngest} className="mt-4 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#17233B]">Coal Mine Site</label>
                  {isScopedUser ? (
                    <input
                      type="text"
                      readOnly
                      disabled
                      value={`${assignedMine?.name || "Assigned Mine"} (${assignedMine?.code || "MINE-JH-01"})`}
                      className="mt-1 w-full rounded-lg border border-[#D8E1ED] bg-[#EAF0F8] px-3 py-2 outline-none text-[#17233B] font-semibold cursor-not-allowed"
                    />
                  ) : (
                    <select
                      value={formData.mine_id}
                      onChange={(e) => setFormData({ ...formData, mine_id: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-[#D8E1ED] bg-white text-[#17233B] px-3 py-2 outline-none focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] cursor-pointer"
                    >
                      {mines
                        .filter((m) => m.status !== "Decommissioned" && m.status !== "Inactive")
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.code} - {m.name}
                          </option>
                        ))}
                    </select>
                  )}
                </div>
                <div>
                  <label className="block font-semibold text-[#17233B]">Sensor Identifier *</label>
                  <input
                    type="text"
                    required
                    value={formData.sensor_code}
                    onChange={(e) => setFormData({ ...formData, sensor_code: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#D8E1ED] bg-white text-[#17233B] px-3 py-2 outline-none focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#17233B]">Sensor Location Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Underground Return Airway Deep Pit #4"
                  value={formData.location_name}
                  onChange={(e) => setFormData({ ...formData, location_name: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#D8E1ED] bg-white text-[#17233B] px-3 py-2 outline-none focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#17233B]">
                    Methane CH4 (% vol) <span className="text-[10px] text-[#64748B] font-normal">Norm &lt; 0.75%</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={formData.methane_ch4}
                    onChange={(e) => setFormData({ ...formData, methane_ch4: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#D8E1ED] bg-white text-[#17233B] px-3 py-2 outline-none focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#17233B]">
                    Carbon Monoxide (CO ppm) <span className="text-[10px] text-[#64748B] font-normal">Norm &lt; 50 ppm</span>
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={formData.carbon_monoxide_co}
                    onChange={(e) => setFormData({ ...formData, carbon_monoxide_co: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#D8E1ED] bg-white text-[#17233B] px-3 py-2 outline-none focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#17233B]">
                    Particulates PM10 (µg/m³) <span className="text-[10px] text-[#64748B] font-normal">Norm &lt; 100</span>
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={formData.pm10}
                    onChange={(e) => setFormData({ ...formData, pm10: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#D8E1ED] bg-white text-[#17233B] px-3 py-2 outline-none focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#17233B]">
                    Water Discharge pH <span className="text-[10px] text-[#64748B] font-normal">Norm 6.5 - 8.5</span>
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={formData.water_ph}
                    onChange={(e) => setFormData({ ...formData, water_ph: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#D8E1ED] bg-white text-[#17233B] px-3 py-2 outline-none focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#17233B]">
                    Noise Level (dB) <span className="text-[10px] text-[#64748B] font-normal">Norm &lt; 75 dB</span>
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={formData.ambient_noise_db}
                    onChange={(e) => setFormData({ ...formData, ambient_noise_db: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#D8E1ED] bg-white text-[#17233B] px-3 py-2 outline-none focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#17233B]">Temperature (°C)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={formData.temperature_c}
                    onChange={(e) => setFormData({ ...formData, temperature_c: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#D8E1ED] bg-white text-[#17233B] px-3 py-2 outline-none focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B]"
                  />
                </div>
              </div>

              <div className="mt-5 flex justify-end space-x-2 border-t border-[#D8E1ED] pt-4">
                <button
                  type="button"
                  onClick={() => setIsIngestModalOpen(false)}
                  className="rounded-lg border border-[#D8E1ED] bg-white px-4 py-2 text-xs font-semibold text-[#1E3A5F] hover:bg-[#EAF0F8] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-lg bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#14213D] hover:bg-[#F59E0B]/90 shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? "Ingesting & Evaluating..." : "Submit Reading"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
