import { useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock,
  Info,
  Radio,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from "./Icons.jsx";

import MineRiskHeatmap from "./MineRiskHeatmap.jsx";
import RiskDetailsPanel from "./RiskDetailsPanel.jsx";
import { getRiskLevelBadge, getRiskTrendBadge } from "./riskBadges.jsx";


// Status badge helper for real-time telemetry
function getTelemetryStatusBadge(status) {
  if (status === "CRITICAL_ALERT") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-pulse" />
        Critical Alert
      </span>
    );
  }
  if (status === "WARNING") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
        Warning
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
      Normal
    </span>
  );
}

// Visual indicator for Methane (CH4)
function renderMethane(val) {
  const num = Number(val ?? 0);
  if (num > 1.25) {
    return (
      <span className="inline-flex items-center rounded border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono text-xs font-bold text-rose-700">
        {num.toFixed(2)}% vol
      </span>
    );
  }
  if (num > 0.75) {
    return (
      <span className="inline-flex items-center rounded border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono text-xs font-bold text-amber-700">
        {num.toFixed(2)}% vol
      </span>
    );
  }
  return <span className="font-mono text-xs font-medium text-slate-700">{num.toFixed(2)}% vol</span>;
}

// Visual indicator for Carbon Monoxide (CO)
function renderCO(val) {
  const num = Number(val ?? 0);
  if (num > 50) {
    return (
      <span className="inline-flex items-center rounded border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono text-xs font-bold text-rose-700">
        {num.toFixed(1)} ppm
      </span>
    );
  }
  if (num > 30) {
    return (
      <span className="inline-flex items-center rounded border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono text-xs font-bold text-amber-700">
        {num.toFixed(1)} ppm
      </span>
    );
  }
  return <span className="font-mono text-xs font-medium text-slate-700">{num.toFixed(1)} ppm</span>;
}

// Visual indicator for Particulate Dust (PM10)
function renderDust(val) {
  const num = Number(val ?? 0);
  if (num > 150) {
    return (
      <span className="inline-flex items-center rounded border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono text-xs font-bold text-rose-700">
        {num.toFixed(1)} µg/m³
      </span>
    );
  }
  if (num > 100) {
    return (
      <span className="inline-flex items-center rounded border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono text-xs font-bold text-amber-700">
        {num.toFixed(1)} µg/m³
      </span>
    );
  }
  return <span className="font-mono text-xs font-medium text-slate-700">{num.toFixed(1)} µg/m³</span>;
}

// Visual indicator for Water Discharge pH
function renderWaterPh(val) {
  if (val == null) {
    return <span className="font-mono text-xs font-medium text-slate-500">7.00 pH</span>;
  }
  const num = Number(val);
  if (num < 5.5 || num > 9.5) {
    return (
      <span className="inline-flex items-center rounded border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono text-xs font-bold text-rose-700">
        {num.toFixed(2)} pH
      </span>
    );
  }
  if (num < 6.5 || num > 8.5) {
    return (
      <span className="inline-flex items-center rounded border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono text-xs font-bold text-amber-700">
        {num.toFixed(2)} pH
      </span>
    );
  }
  return <span className="font-mono text-xs font-medium text-slate-700">{num.toFixed(2)} pH</span>;
}

// Severity badge helper
function getSeverityBadge(severity) {
  const s = String(severity || "Medium").toUpperCase();
  if (s === "CRITICAL") {
    return (
      <span className="inline-flex items-center rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700">
        CRITICAL
      </span>
    );
  }
  if (s === "HIGH") {
    return (
      <span className="inline-flex items-center rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700">
        HIGH
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
      {s}
    </span>
  );
}

// Violation status badge helper
function getViolationStatusBadge(status) {
  const norm = String(status || "OPEN").toUpperCase().replace(/_/g, " ");
  if (norm === "OPEN") {
    return (
      <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
        OPEN
      </span>
    );
  }
  if (norm === "UNDER INVESTIGATION") {
    return (
      <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
        UNDER INVESTIGATION
      </span>
    );
  }
  if (norm === "CAPA PENDING") {
    return (
      <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
        CAPA PENDING
      </span>
    );
  }
  if (norm === "RESOLVED" || norm === "VERIFIED") {
    return (
      <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
        RESOLVED
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
      {norm}
    </span>
  );
}

// Time formatter
function formatReadingTime(timestamp) {
  if (!timestamp) return "Just now";
  try {
    const d = new Date(timestamp);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  } catch {
    return "Recent";
  }
}

export function DashboardView({
  analytics,
  analyticsError,
  onNavigate,
  onSimulateTelemetry,
  isSimulating,
  onRefresh,
  currentRole,
  assignedMine,
  assignedMineId,
  allMines = [],
  allMinesRisk = [],
  myMineRisk = null,
  selectedDrillDownMineId,
  onDrillDown,
  onOpenConductInspection,
  onOpenManualIngest,
  onOpenRecordFinding,
}) {
  const [selectedRiskMineId, setSelectedRiskMineId] = useState(null);

  if (!analytics) {
    if (analyticsError) {
      return (
        <div className="flex h-96 flex-col items-center justify-center rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-xs">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600 mb-3">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h3 className="text-base font-semibold text-slate-800">Unable to Load Governance Analytics</h3>
          <p className="mt-1 text-xs text-slate-500 max-w-sm">{analyticsError}</p>
          <button
            onClick={onRefresh}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#14213D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E3A5F] cursor-pointer transition"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      );
    }

    return (
      <div className="flex h-96 flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500 mb-3">
          <RefreshCw className="h-6 w-6 animate-spin text-amber-600" />
        </div>
        <h3 className="text-base font-semibold text-slate-800">Loading Governance Analytics</h3>
        <p className="mt-1 text-xs text-slate-500 max-w-sm">
          Aggregating real-time sensor streams, statutory inspection audits, and DGMS compliance scores...
        </p>
      </div>
    );
  }

  const {
    mines,
    violations,
    inspections,
    categories,
    telemetrySummary,
    urgentActions,
    recentInspections,
  } = analytics;

  const isAdmin = currentRole === "ADMIN" || currentRole === "admin";
  const isMineManager = currentRole === "MINE_MANAGER" || currentRole === "mine_manager";
  const isMineInspector = currentRole === "MINE_INSPECTOR" || currentRole === "mine_inspector" || currentRole === "inspector";
  const isScopedUser = isMineManager || isMineInspector;

  // Role-scoped items for Mine Manager and Inspector
  const displayedSensors = isScopedUser && assignedMineId
    ? (telemetrySummary?.latestSensors || []).filter((s) => s.mine_id === assignedMineId)
    : (telemetrySummary?.latestSensors || []);

  const displayedUrgentActions = isScopedUser && assignedMineId
    ? (urgentActions || []).filter((item) => item.mine_id === assignedMineId)
    : (urgentActions || []);

  const displayedRecentInspections = isScopedUser && assignedMineId
    ? (recentInspections || []).filter((i) => i.mine_id === assignedMineId)
    : (recentInspections || []);

  const complianceScore = Number(
    isScopedUser && assignedMine?.compliance_score
      ? assignedMine.compliance_score
      : (mines?.avg_compliance_score ?? 100)
  );

  const criticalUrgentCount = isScopedUser
    ? displayedUrgentActions.filter((item) => item.severity === "Critical").length
    : (violations?.critical_violations ?? 0);
  const highUrgentCount = isScopedUser
    ? displayedUrgentActions.filter((item) => item.severity === "High").length
    : (violations?.high_violations ?? 0);
  const mediumUrgentCount = isScopedUser
    ? displayedUrgentActions.filter((item) => item.severity === "Medium").length
    : (violations?.medium_violations ?? 0);

  const sensorCriticalCount = isScopedUser
    ? displayedSensors.filter((s) => s.status === "CRITICAL_ALERT").length
    : (telemetrySummary?.criticalCount ?? 0);
  const sensorWarningCount = isScopedUser
    ? displayedSensors.filter((s) => s.status === "WARNING").length
    : (telemetrySummary?.warningCount ?? 0);
  const totalSensorsCount = isScopedUser
    ? displayedSensors.length
    : (telemetrySummary?.totalMonitored ?? 0);

  // Status configuration for National Compliance
  const isOptimal = complianceScore >= 90;
  const isModerate = complianceScore >= 75 && complianceScore < 90;

  return (
    <div className="space-y-8 pb-8">
      {/* 1. Header: Modern Executive Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center space-x-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#14213D]">
              {isScopedUser
                ? `${assignedMine?.name || "Assigned Coal Mine"} Compliance`
                : "Coal Mine Governance & Compliance"}
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live Monitoring
            </span>
          </div>
          <p className="mt-1 text-sm text-[#64748B]">
            {isScopedUser
              ? `Site Code: ${assignedMine?.code || "MINE-JH-01"} • Operator: ${assignedMine?.operator || "CIL"} • Statutory oversight under DGMS`
              : "Statutory oversight under Directorate General of Mines Safety (DGMS) & MoEFCC Standards"}
          </p>
        </div>

        {/* Action Controls & Admin Drill Down */}
        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          {/* Admin Drill-down Selector */}
          {isAdmin && allMines && allMines.length > 0 && (
            <div className="flex items-center space-x-2 rounded-lg border border-[#D8E1ED] bg-white px-3 py-1.5 text-xs shadow-xs">
              <span className="text-[#64748B] font-semibold">Drill-Down:</span>
              <select
                value={selectedDrillDownMineId || "ALL"}
                onChange={(e) => onDrillDown && onDrillDown(e.target.value)}
                className="bg-transparent font-medium text-[#17233B] outline-none cursor-pointer"
              >
                <option value="ALL">All Mines (Aggregated National)</option>
                {allMines.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.code} - {m.name} {m.status === "Decommissioned" || m.status === "Inactive" ? " (Decommissioned)" : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            onClick={onSimulateTelemetry}
            disabled={isSimulating}
            className="inline-flex items-center space-x-2 rounded-lg border border-[#F59E0B]/40 bg-[#FFF2D6] px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-[#FFF2D6]/80 disabled:opacity-50 transition shadow-xs cursor-pointer"
            title="Inject simulated sensor fluctuations across pits"
          >
            <Zap className={`h-4 w-4 text-[#F59E0B] ${isSimulating ? "animate-spin" : ""}`} />
            <span>{isSimulating ? "Simulating Feeds..." : "Simulate Live Sensor Feed"}</span>
          </button>
          <button
            onClick={onRefresh}
            className="inline-flex items-center space-x-1.5 rounded-lg border border-[#D8E1ED] bg-white px-3.5 py-2 text-xs font-medium text-[#17233B] hover:bg-[#EAF0F8] transition shadow-xs cursor-pointer"
            title="Refresh dashboard dataset"
          >
            <RefreshCw className="h-4 w-4 text-[#64748B]" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Role Banner for Mine Manager */}
      {isMineManager && (
        <div
          className={`rounded-xl border p-4 shadow-xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 ${
            assignedMine?.status === "Decommissioned" || assignedMine?.status === "Inactive"
              ? "border-rose-300 bg-rose-50/90 text-rose-950"
              : "border-amber-200 bg-amber-50/80 text-amber-950"
          }`}
        >
          <div className="flex items-center space-x-2.5">
            <span
              className={`flex h-2.5 w-2.5 rounded-full ${
                assignedMine?.status === "Decommissioned" || assignedMine?.status === "Inactive"
                  ? "bg-rose-500"
                  : "bg-amber-500 animate-pulse"
              }`}
            />
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wide">
                Mine Manager Workspace — {assignedMine?.name || "Assigned Mine"} ({assignedMine?.code || "MINE-JH-01"})
              </h3>
              <p className="text-[11px] mt-0.5 opacity-90">
                {assignedMine?.status === "Decommissioned" || assignedMine?.status === "Inactive"
                  ? "ATTENTION: This coal mine has been decommissioned by the Administrator. Active operations are suspended. Historical data is preserved for statutory audit."
                  : `Operator: ${assignedMine?.operator || "CIL"} • Coalfield: ${assignedMine?.coalfield || "Coalfield"} • Scoped strictly to your assigned mine`}
              </p>
            </div>
          </div>
          <span
            className={`rounded-md px-2.5 py-1 text-[11px] font-semibold border ${
              assignedMine?.status === "Decommissioned" || assignedMine?.status === "Inactive"
                ? "bg-rose-100 text-rose-800 border-rose-300"
                : "bg-amber-100 text-amber-800 border-amber-300"
            }`}
          >
            {assignedMine?.status === "Decommissioned" || assignedMine?.status === "Inactive"
              ? "Decommissioned Site"
              : "Assigned Site Only"}
          </span>
        </div>
      )}

      {/* Role Banner for Mine Inspector */}
      {isMineInspector && (
        <div
          className={`rounded-xl border p-4 shadow-xs flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3 ${
            assignedMine?.status === "Decommissioned" || assignedMine?.status === "Inactive"
              ? "border-rose-300 bg-rose-50/90 text-rose-950"
              : "border-emerald-300 bg-emerald-50/80 text-emerald-950"
          }`}
        >
          <div className="flex items-center space-x-2.5">
            <span
              className={`flex h-2.5 w-2.5 rounded-full ${
                assignedMine?.status === "Decommissioned" || assignedMine?.status === "Inactive"
                  ? "bg-rose-500"
                  : "bg-emerald-500 animate-pulse"
              }`}
            />
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wide">
                Mine Inspector Field Workspace — {assignedMine?.name || "Assigned Mine"} ({assignedMine?.code || "MINE-JH-01"})
              </h3>
              <p className="text-[11px] mt-0.5 opacity-90">
                {assignedMine?.status === "Decommissioned" || assignedMine?.status === "Inactive"
                  ? "ATTENTION: This coal mine has been decommissioned. New field inspections and sensor testing are disabled."
                  : "Conduct Field Audits • Ingest Gas/Environmental Telemetry • Issue Statutory Violations"}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {assignedMine?.status === "Decommissioned" || assignedMine?.status === "Inactive" ? (
              <span className="rounded-lg bg-rose-100 border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-800">
                Field Operations Suspended
              </span>
            ) : (
              <>
                <button
                  onClick={() => onOpenConductInspection ? onOpenConductInspection() : onNavigate("inspections")}
                  className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 shadow-xs transition cursor-pointer"
                >
                  + Conduct Inspection
                </button>
                <button
                  onClick={() => onOpenManualIngest ? onOpenManualIngest() : onNavigate("telemetry")}
                  className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700 shadow-xs transition cursor-pointer"
                >
                  + Manual Sensor Ingest
                </button>
                <button
                  onClick={() => onOpenRecordFinding ? onOpenRecordFinding() : onNavigate("violations")}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50 shadow-xs transition cursor-pointer"
                >
                  + Record Finding
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* 2. KPI Summary: 4 Focused, Scannable Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {/* KPI 1: National / Mine Compliance */}
        <div className="relative overflow-hidden rounded-xl border border-[#D8E1ED] bg-white p-5 shadow-xs transition-all duration-200 ease-out hover:-translate-y-1 hover:scale-[1.01] hover:shadow-md hover:border-[#1E3A5F]/40">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              {isScopedUser ? "Mine Compliance Score" : "National Compliance"}
            </span>
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-bold ${
                isOptimal
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : isModerate
                  ? "border-amber-200 bg-amber-50 text-amber-700"
                  : "border-rose-200 bg-rose-50 text-rose-700"
              }`}
            >
              {isOptimal ? "Optimal" : isModerate ? "Moderate Risk" : "Critical Alert"}
            </span>
          </div>
          <div className="mt-4 flex items-baseline space-x-2">
            <span className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#14213D]">
              {complianceScore}%
            </span>
          </div>
          <p className="mt-1 text-xs text-[#64748B]">
            {isScopedUser
              ? `${assignedMine?.name || "Assigned mine"} compliance rating`
              : `Across ${mines?.total_mines ?? 0} monitored mines`}
          </p>
          <div className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-[#EAF0F8]">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isOptimal ? "bg-emerald-500" : isModerate ? "bg-amber-500" : "bg-rose-500"
              }`}
              style={{ width: `${complianceScore}%` }}
            />
          </div>
        </div>

        {/* KPI 2: Monitored Mines / Assigned Mine Site */}
        <div
          onClick={() => onNavigate("mines")}
          className="group cursor-pointer rounded-xl border border-[#D8E1ED] bg-white p-5 shadow-xs transition-all duration-200 ease-out hover:-translate-y-1 hover:scale-[1.01] hover:shadow-md hover:border-[#1E3A5F]/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              {isScopedUser ? "Assigned Mine Site" : "Monitored Mines"}
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EAF0F8] text-[#1E3A5F] group-hover:bg-[#14213D] group-hover:text-white transition">
              <Building2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline space-x-2">
            <span className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#14213D]">
              {isScopedUser ? (assignedMine ? 1 : 0) : (mines?.total_mines ?? 0)}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#64748B]">
            {isScopedUser ? (
              <>
                <span className="font-semibold text-[#17233B]">{assignedMine?.code || "MINE-JH-01"}</span>
                {" · "}
                <span
                  className={
                    assignedMine?.status === "Decommissioned" || assignedMine?.status === "Inactive"
                      ? "font-bold text-rose-700"
                      : "text-[#64748B]"
                  }
                >
                  {assignedMine?.status === "Decommissioned" || assignedMine?.status === "Inactive"
                    ? "Decommissioned"
                    : assignedMine?.type || "Underground"}
                </span>
              </>
            ) : (
              <>
                <span className="font-semibold text-[#17233B]">{mines?.active_mines ?? 0} Active</span>
                {" · "}
                <span
                  className={
                    (mines?.high_risk_mines ?? 0) > 0
                      ? "font-semibold text-rose-600"
                      : "text-[#64748B]"
                  }
                >
                  {mines?.high_risk_mines ?? 0} High Risk
                </span>
                {(mines?.decommissioned_mines ?? 0) > 0 && (
                  <>
                    {" · "}
                    <span className="font-medium text-[#64748B]">
                      {mines.decommissioned_mines} Decommissioned
                    </span>
                  </>
                )}
              </>
            )}
          </p>
          <div className="mt-3.5 flex items-center justify-between text-[11px] text-[#64748B]">
            <span>
              {isScopedUser
                ? `${assignedMine?.capacity_mtpa || 2.8} MTPA capacity`
                : `${mines?.total_capacity_mtpa ?? 0} MTPA capacity`}
            </span>
            <span className="inline-flex items-center text-[#1E3A5F] group-hover:text-[#14213D] font-semibold">
              {isScopedUser ? "View mine details \u2192" : "View sites \u2192"}
            </span>
          </div>
        </div>

        {/* KPI 3: Active Violations */}
        <div
          onClick={() => onNavigate("violations")}
          className="group cursor-pointer rounded-xl border border-[#D8E1ED] bg-white p-5 shadow-xs transition-all duration-200 ease-out hover:-translate-y-1 hover:scale-[1.01] hover:shadow-md hover:border-[#1E3A5F]/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              {isScopedUser ? "Mine Violations" : "Active Violations"}
            </span>
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                criticalUrgentCount > 0
                  ? "bg-rose-100 text-rose-700"
                  : "bg-[#EAF0F8] text-[#1E3A5F] group-hover:bg-[#14213D] group-hover:text-white"
              }`}
            >
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline space-x-2">
            <span className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#14213D]">
              {isScopedUser ? displayedUrgentActions.length : (violations?.open_violations ?? 0)}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#64748B]">
            <span
              className={
                criticalUrgentCount > 0
                  ? "font-bold text-rose-600"
                  : "text-[#17233B]"
              }
            >
              {criticalUrgentCount} Critical
            </span>
            {" · "}
            <span
              className={
                highUrgentCount > 0
                  ? "font-semibold text-amber-700"
                  : "text-[#64748B]"
              }
            >
              {highUrgentCount} High
            </span>
            {" · "}
            <span className="text-[#64748B]">
              {mediumUrgentCount} Medium
            </span>
          </p>
          <div className="mt-3.5 flex items-center justify-between text-[11px] text-[#64748B]">
            <span>
              {isMineManager
                ? `${displayedUrgentActions.filter((v) => v.status === "RESOLVED" || v.status === "VERIFIED").length} resolved`
                : `${violations?.resolved_violations ?? 0} resolved`}
            </span>
            <span className="inline-flex items-center text-[#1E3A5F] group-hover:text-[#14213D] font-semibold">
              Manage CAPA &rarr;
            </span>
          </div>
        </div>

        {/* KPI 4: Sensor Status */}
        <div
          onClick={() => onNavigate("telemetry")}
          className="group cursor-pointer rounded-xl border border-[#D8E1ED] bg-white p-5 shadow-xs transition-all duration-200 ease-out hover:-translate-y-1 hover:scale-[1.01] hover:shadow-md hover:border-[#1E3A5F]/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Sensor Status
            </span>
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                sensorCriticalCount > 0
                  ? "bg-rose-100 text-rose-700"
                  : sensorWarningCount > 0
                  ? "bg-[#FFF2D6] text-amber-800"
                  : "bg-[#EAF0F8] text-[#1E3A5F] group-hover:bg-[#14213D] group-hover:text-white"
              }`}
            >
              <Radio className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline space-x-2">
            <span className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#14213D]">
              {totalSensorsCount}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#64748B]">
            {sensorCriticalCount > 0 ? (
              <span className="font-bold text-rose-600">
                {sensorCriticalCount} Critical Gas Alert
              </span>
            ) : sensorWarningCount > 0 ? (
              <span className="font-semibold text-amber-700">
                {sensorWarningCount} Warnings Active
              </span>
            ) : (
              <span className="font-medium text-emerald-700">
                All sensor streams normal
              </span>
            )}
          </p>
          <div className="mt-3.5 flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Continuous stream</span>
            <span className="inline-flex items-center text-[#1E3A5F] group-hover:text-[#14213D] font-semibold">
              View telemetry &rarr;
            </span>
          </div>
        </div>
      </div>

      {/* ================================================== */}
      {/* 2.5. MINE RISK INTELLIGENCE (ADMIN GLOBAL VIEW)    */}
      {/* ================================================== */}
      {isAdmin && (
        <div className="space-y-6">
          <div className="rounded-xl border border-[#D8E1ED] bg-white p-6 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#D8E1ED] pb-4">
              <div>
                <div className="flex items-center space-x-2.5">
                  <span className="flex h-3 w-3 rounded-full bg-[#F59E0B] animate-pulse" />
                  <div className="h-5 w-1 bg-[#F59E0B] rounded-full" />
                  <h2 className="text-lg font-bold tracking-tight text-[#14213D]">
                    Mine Risk Intelligence
                  </h2>
                  <span className="rounded-full bg-[#FFF2D6] border border-[#F59E0B]/40 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                    DGMS CMR-2017 &amp; MoEFCC Telemetry Powered
                  </span>
                </div>
                <p className="text-xs text-[#64748B] mt-1">
                  Dynamic data-driven risk evaluation synthesizing statutory compliance, inspection findings, active violations, open CAPAs, and atmospheric sensor telemetry from PostgreSQL.
                </p>
              </div>

              <div className="flex items-center space-x-2 text-xs">
                <span className="text-[#64748B]">Active Mines Monitored:</span>
                <span className="font-bold text-[#14213D] bg-[#EAF0F8] border border-[#D8E1ED] px-2.5 py-0.5 rounded-lg">
                  {allMinesRisk.length} Sites
                </span>
              </div>
            </div>

            {/* Geospatial Risk Heatmap */}
            <div className="mt-5">
              <MineRiskHeatmap
                minesRisk={allMinesRisk}
                onSelectMine={(m) => setSelectedRiskMineId(m.mineId || m.id)}
                selectedMineId={selectedRiskMineId}
              />
            </div>

            {/* Active Mines Risk Intelligence Table */}
            <div className="mt-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-[#14213D]">
                  Active Mines Statutory Risk Registry
                </h3>
                <span className="text-xs text-[#64748B]">
                  Click any mine row to open detailed risk breakdown &amp; evidentiary risk explanation
                </span>
              </div>

              <div className="overflow-x-auto rounded-lg border border-[#D8E1ED]">
                <table className="w-full text-left text-xs text-[#17233B]">
                  <thead className="bg-[#EAF0F8] text-[11px] font-bold uppercase tracking-wider text-[#14213D] border-b border-[#D8E1ED]">
                    <tr>
                      <th className="px-4 py-3">Mine Code &amp; Name</th>
                      <th className="px-3 py-3">Compliance</th>
                      <th className="px-4 py-3">Risk Score</th>
                      <th className="px-3 py-3">Risk Level</th>
                      <th className="px-3 py-3">Trend</th>
                      <th className="px-3 py-3 text-center">Open Violations</th>
                      <th className="px-3 py-3 text-center">Open CAPA</th>
                      <th className="px-4 py-3">Last Inspection</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D8E1ED] bg-white">
                    {allMinesRisk.length === 0 ? (
                      <tr>
                        <td colSpan="9" className="py-8 text-center text-slate-400">
                          Loading statutory risk intelligence across monitored coal mines...
                        </td>
                      </tr>
                    ) : (
                      allMinesRisk.map((m) => {
                        const level = m.riskLevel || "LOW";
                        const trend = m.riskTrend || "STABLE";
                        const score = Number(m.riskScore || 0);

                        return (
                          <tr
                            key={m.mineId}
                            onClick={() => setSelectedRiskMineId(m.mineId)}
                            className="hover:bg-slate-50/80 transition cursor-pointer group"
                          >
                            <td className="px-4 py-3">
                              <div className="font-mono text-xs font-bold text-slate-900 group-hover:text-amber-700 transition">
                                {m.mineCode}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate max-w-[180px]">
                                {m.mineName}
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <span className="font-mono font-bold text-emerald-700 text-xs">
                                {Number(m.complianceScore ?? 100).toFixed(1)}%
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center space-x-2">
                                <span className="font-mono font-extrabold text-slate-900 text-xs w-7">
                                  {score}
                                </span>
                                <div className="w-16 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      score > 80
                                        ? "bg-rose-500"
                                        : score > 60
                                        ? "bg-orange-500"
                                        : score > 30
                                        ? "bg-amber-500"
                                        : "bg-emerald-500"
                                    }`}
                                    style={{ width: `${Math.min(100, Math.max(5, score))}%` }}
                                  />
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap">
                              {getRiskLevelBadge(level)}
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap">
                              {getRiskTrendBadge(trend)}
                            </td>
                            <td className="px-3 py-3 text-center">
                              <span
                                className={`font-mono text-xs font-bold px-2 py-0.5 rounded ${
                                  (m.openViolationsCount ?? 0) > 0
                                    ? "bg-rose-50 text-rose-700 border border-rose-200"
                                    : "text-slate-500"
                                }`}
                              >
                                {m.openViolationsCount ?? 0}
                              </span>
                            </td>
                            <td className="px-3 py-3 text-center">
                              <span
                                className={`font-mono text-xs font-bold px-2 py-0.5 rounded ${
                                  (m.openCapaCount ?? 0) > 0
                                    ? "bg-amber-50 text-amber-800 border border-amber-200"
                                    : "text-slate-500"
                                }`}
                              >
                                {m.openCapaCount ?? 0}
                              </span>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-[11px] text-slate-600">
                              {m.lastInspection?.date ? (
                                <div>
                                  <span className="font-medium">
                                    {String(m.lastInspection.date).split("T")[0]}
                                  </span>
                                  <span className="text-slate-400 block text-[10px]">
                                    Audit: {m.lastInspection.score}% ({m.lastInspection.result})
                                  </span>
                                </div>
                              ) : (
                                <span className="text-slate-400 italic">No audits recorded</span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                              <div className="flex items-center justify-end space-x-1.5">
                                <button
                                  onClick={() => setSelectedRiskMineId(m.mineId)}
                                  className="px-2.5 py-1 rounded bg-[#14213D] hover:bg-[#1E3A5F] text-white font-semibold text-[11px] transition shadow-xs cursor-pointer"
                                >
                                  Risk Details
                                </button>
                                <button
                                  onClick={() => setSelectedRiskMineId(m.mineId)}
                                  className="px-2.5 py-1 rounded border border-[#F59E0B]/50 bg-[#FFF2D6] hover:bg-[#FFF2D6]/80 text-amber-900 font-semibold text-[11px] transition shadow-xs cursor-pointer"
                                >
                                  Explain Risk
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================== */}
      {/* 2.5. MINE RISK INTELLIGENCE (MINE MANAGER VIEW)    */}
      {/* Strictly scoped to manager's assigned coal mine    */}
      {/* ================================================== */}
      {isMineManager && (
        <div className="rounded-xl border border-[#D8E1ED] bg-white p-6 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#D8E1ED] pb-4">
            <div>
              <div className="flex items-center space-x-2.5">
                <span className="flex h-3 w-3 rounded-full bg-[#F59E0B] animate-pulse" />
                <div className="h-5 w-1 bg-[#F59E0B] rounded-full" />
                <h2 className="text-lg font-bold tracking-tight text-[#14213D]">
                  Mine Risk Intelligence — {assignedMine?.name || "Assigned Coal Mine"}
                </h2>
                <span className="rounded-full bg-[#FFF2D6] border border-[#F59E0B]/40 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  {assignedMine?.code || "MINE-JH-01"}
                </span>
              </div>
              <p className="text-xs text-[#64748B] mt-1">
                Statutory operational risk index synthesized from field inspections, gas telemetry sensors, and active CAPA remediation orders.
              </p>
            </div>

            <button
              onClick={() => setSelectedRiskMineId(assignedMineId)}
              className="inline-flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-[#14213D] hover:bg-[#1E3A5F] text-white font-bold text-xs transition shadow-xs cursor-pointer self-start sm:self-auto"
            >
              <Info className="h-4 w-4 text-[#F59E0B]" />
              <span>Explain Risk — Why is this mine at risk?</span>
            </button>
          </div>

          {/* Manager Risk KPI Overview */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-[#D8E1ED] bg-[#EAF0F8] p-4">
              <span className="text-xs text-[#64748B] font-semibold block">Current Risk Score</span>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-[#14213D]">
                  {myMineRisk?.riskScore ?? 66}
                </span>
                <span className="text-sm font-semibold text-[#64748B]">/100</span>
              </div>
              <div className="mt-2 flex items-center gap-1.5">
                {getRiskLevelBadge(myMineRisk?.riskLevel || "HIGH")}
                {getRiskTrendBadge(myMineRisk?.riskTrend || "WORSENING")}
              </div>
            </div>

            <div className="rounded-xl border border-[#D8E1ED] bg-[#EAF0F8] p-4">
              <span className="text-xs text-[#64748B] font-semibold block">Statutory Compliance</span>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-emerald-700">
                  {Number(myMineRisk?.complianceScore ?? assignedMine?.compliance_score ?? 100).toFixed(1)}%
                </span>
              </div>
              <span className="text-[11px] text-[#64748B] mt-2 block">
                DGMS Tier-1 Safety Classification
              </span>
            </div>

            <div className="rounded-xl border border-[#D8E1ED] bg-[#EAF0F8] p-4">
              <span className="text-xs text-[#64748B] font-semibold block">Open Violations &amp; CAPA</span>
              <div className="mt-1 flex items-baseline gap-3">
                <div>
                  <span className="text-2xl font-bold text-rose-700">
                    {myMineRisk?.openViolationsCount ?? 0}
                  </span>
                  <span className="text-[10px] text-[#64748B] block">Violations</span>
                </div>
                <div>
                  <span className="text-2xl font-bold text-amber-700">
                    {myMineRisk?.openCapaCount ?? 0}
                  </span>
                  <span className="text-[10px] text-[#64748B] block">Open CAPA</span>
                </div>
              </div>
              <span className="text-[11px] text-[#64748B] mt-2 block">
                Remediation actions mandatory
              </span>
            </div>

            <div className="rounded-xl border border-[#D8E1ED] bg-[#EAF0F8] p-4">
              <span className="text-xs text-[#64748B] font-semibold block">Sensor &amp; Environmental Warnings</span>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-[#14213D]">
                  {myMineRisk?.factors?.telemetryRisk?.warnings ?? sensorWarningCount}
                </span>
                <span className="text-xs text-[#64748B]">active alerts</span>
              </div>
              <span className="text-[11px] text-rose-600 font-semibold mt-2 block">
                {myMineRisk?.factors?.telemetryRisk?.criticalAlerts > 0
                  ? `${myMineRisk.factors.telemetryRisk.criticalAlerts} Critical gas threshold alerts!`
                  : "Atmospheric streams monitored"}
              </span>
            </div>
          </div>

          {/* Main Risk Factor Breakdown Bars */}
          {myMineRisk?.factors && (
            <div className="rounded-xl border border-[#D8E1ED] bg-[#EAF0F8]/50 p-4 space-y-3">
              <h4 className="text-xs font-bold text-[#14213D] uppercase tracking-wider">
                Main Risk Factors Contributing to Risk Score
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                {Object.entries(myMineRisk.factors).map(([k, f]) => (
                  <div key={k} className="bg-white p-3 rounded-lg border border-[#D8E1ED] shadow-xs">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-[#17233B]">{f.label}</span>
                      <span className="font-mono font-bold text-[#14213D]">{f.score} / {f.max} pts</span>
                    </div>
                    <div className="w-full bg-[#EAF0F8] rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-[#F59E0B] h-full rounded-full transition-all duration-500"
                        style={{ width: `${(f.score / f.max) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================== */}
      {/* 2.5. MINE RISK INTELLIGENCE (MINE INSPECTOR VIEW)  */}
      {/* Simplified risk summary strictly for assigned mine  */}
      {/* ================================================== */}
      {isMineInspector && (
        <div className="rounded-xl border border-[#D8E1ED] bg-white p-6 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#D8E1ED] pb-4">
            <div>
              <div className="flex items-center space-x-2.5">
                <ShieldAlert className="h-5 w-5 text-[#F59E0B]" />
                <div className="h-5 w-1 bg-[#F59E0B] rounded-full" />
                <h2 className="text-lg font-bold tracking-tight text-[#14213D]">
                  Mine Risk Summary — {assignedMine?.name || "Assigned Mine"}
                </h2>
                <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                  Field Oversight
                </span>
              </div>
              <p className="text-xs text-[#64748B] mt-1">
                Field risk posture for your assigned coal mine under statutory inspection protocol.
              </p>
            </div>

            <button
              onClick={() => setSelectedRiskMineId(assignedMineId)}
              className="inline-flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-[#14213D] hover:bg-[#1E3A5F] text-white font-bold text-xs transition shadow-xs cursor-pointer self-start sm:self-auto"
            >
              <Info className="h-4 w-4 text-[#F59E0B]" />
              <span>Explain Risk</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-[#D8E1ED] bg-[#EAF0F8] p-4">
              <span className="text-xs font-semibold text-[#64748B] block">Assigned Mine Risk</span>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-3xl font-extrabold text-[#14213D]">
                  {myMineRisk?.riskScore ?? 66}
                </span>
                <span className="text-sm font-semibold text-[#64748B]">/100</span>
              </div>
              <div className="mt-2">
                {getRiskLevelBadge(myMineRisk?.riskLevel || "HIGH")}
              </div>
            </div>

            <div className="rounded-xl border border-[#D8E1ED] bg-[#EAF0F8] p-4">
              <span className="text-xs font-semibold text-[#64748B] block">Critical Warnings &amp; Breaches</span>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-rose-700">
                  {(myMineRisk?.factors?.violationRisk?.critical ?? 0) + (myMineRisk?.factors?.telemetryRisk?.criticalAlerts ?? 0)}
                </span>
                <span className="text-xs text-[#64748B]">Critical items</span>
              </div>
              <p className="text-[11px] text-[#64748B] mt-2">
                {myMineRisk?.factors?.violationRisk?.critical ?? 0} Critical Violations · {myMineRisk?.factors?.telemetryRisk?.criticalAlerts ?? 0} Gas Alert Spikes
              </p>
            </div>

            <div className="rounded-xl border border-[#D8E1ED] bg-[#EAF0F8] p-4">
              <span className="text-xs font-semibold text-[#64748B] block">Recent Failed Inspections</span>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-amber-700">
                  {myMineRisk?.factors?.inspectionRisk?.failCount ?? 0}
                </span>
                <span className="text-xs text-slate-500">Failed / Partial</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-2">
                Latest audit: {myMineRisk?.lastInspection ? `${myMineRisk.lastInspection.score}% (${myMineRisk.lastInspection.result})` : "N/A"}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 3. Compliance & Risk Overview: Macro Statutory Health */}
      <div className="rounded-xl border border-[#D8E1ED] bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center space-x-2">
              <ShieldCheck className="h-5 w-5 text-[#14213D]" />
              <h2 className="text-base font-semibold text-[#14213D]">
                Compliance &amp; Statutory Risk Overview
              </h2>
            </div>
            <p className="text-xs text-[#64748B]">
              Statutory issue distribution and inspection performance across DGMS and MoEFCC standards
            </p>
          </div>
          <button
            onClick={() => onNavigate("regulations")}
            className="inline-flex items-center space-x-1 text-xs font-semibold text-[#1E3A5F] hover:text-[#14213D] cursor-pointer"
          >
            <span>Statutory Rulebook</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-2">
          {/* Left: Category Issue Distribution */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-3">
              Statutory Category Risk Status
            </h3>
            <div className="space-y-3.5">
              {(categories || []).map((cat) => {
                const total = Number(cat.total_issues || 0);
                const open = Number(cat.open_issues || 0);
                const critical = Number(cat.critical_count || 0);
                const isCatCritical = critical > 0;
                const isCatWarning = open > 0 && !isCatCritical;

                return (
                  <div key={cat.category} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#17233B]">{cat.category}</span>
                      <div className="flex items-center space-x-2">
                        <span className="text-[#64748B] font-mono text-[11px]">
                          {open} open · {total} total
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.2 text-[10px] font-bold ${
                            isCatCritical
                              ? "bg-rose-100 text-rose-700"
                              : isCatWarning
                              ? "bg-amber-100 text-amber-700"
                              : "bg-emerald-100 text-emerald-700"
                          }`}
                        >
                          {isCatCritical ? "Critical" : isCatWarning ? "Warning" : "Compliant"}
                        </span>
                      </div>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#EAF0F8]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isCatCritical
                            ? "bg-rose-500"
                            : isCatWarning
                            ? "bg-amber-500"
                            : "bg-emerald-500"
                        }`}
                        style={{
                          width: `${Math.max(8, total > 0 ? (open / total) * 100 : 0)}%`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Inspection Performance & Statutory Mandates */}
          <div className="flex flex-col justify-between space-y-4">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-3">
                Audit Velocity &amp; Inspection Performance
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#D8E1ED] bg-[#EAF0F8] p-3.5">
                  <span className="text-[11px] font-medium text-[#64748B] block">
                    Average Field Audit Score
                  </span>
                  <span className="text-xl font-bold text-[#14213D] mt-0.5 block">
                    {inspections?.avg_inspection_score ?? 100}%
                  </span>
                  <span className="text-[10px] text-[#64748B] mt-1 block">
                    Based on {inspections?.total_inspections ?? 0} total inspections
                  </span>
                </div>
                <div className="rounded-xl border border-[#D8E1ED] bg-[#EAF0F8] p-3.5">
                  <span className="text-[11px] font-medium text-[#64748B] block">
                    Audits Conducted (Last 30d)
                  </span>
                  <span className="text-xl font-bold text-[#14213D] mt-0.5 block">
                    {inspections?.inspections_last_30d ?? 0}
                  </span>
                  <span className="text-[10px] text-[#64748B] mt-1 block">
                    Active DGMS field rounds
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#D8E1ED] bg-[#EAF0F8] p-3.5 text-xs text-[#17233B]">
              <span className="font-semibold text-[#14213D] block mb-1">
                Statutory Governance Mandates:
              </span>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px] text-[#64748B]">
                <li className="flex items-center space-x-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#1E3A5F]" />
                  <span>Coal Mines Regulations (CMR) 2017</span>
                </li>
                <li className="flex items-center space-x-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#1E3A5F]" />
                  <span>DGMS Standing Technical Directives</span>
                </li>
                <li className="flex items-center space-x-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#1E3A5F]" />
                  <span>MoEFCC Ambient Air Quality Standards</span>
                </li>
                <li className="flex items-center space-x-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#1E3A5F]" />
                  <span>CPCB Mine Effluent Discharge Norms</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Real-Time Telemetry: Clean Responsive Table Format */}
      <div className="rounded-xl border border-[#D8E1ED] bg-white shadow-xs overflow-hidden">
        <div className="p-6 border-b border-[#D8E1ED] flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center space-x-2.5">
              <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
              <h2 className="text-base font-semibold text-[#14213D]">
                Real-Time Pit Environmental Telemetry
              </h2>
              <span className="hidden sm:inline-flex rounded-md bg-[#EAF0F8] border border-[#D8E1ED] px-2 py-0.5 text-[11px] font-medium text-[#1E3A5F]">
                {displayedSensors.length} Pit Arrays Active
              </span>
            </div>
            <p className="mt-1 text-xs text-[#64748B]">
              Continuous monitoring of Methane (CH₄), Carbon Monoxide (CO), Particulates (PM10), and Water Effluent pH
            </p>
          </div>

          <button
            onClick={() => onNavigate("telemetry")}
            className="inline-flex items-center space-x-1 text-xs font-semibold text-[#1E3A5F] hover:text-[#14213D] cursor-pointer self-start sm:self-auto"
          >
            <span>View Full Sensor Grid</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[#64748B]" />
          </button>
        </div>

        {/* Clean Responsive Telemetry Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#D8E1ED] bg-[#EAF0F8] text-[#14213D] font-bold">
              <tr>
                <th className="py-3 px-4 font-semibold">Mine Site</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Methane (CH₄)</th>
                <th className="py-3 px-4 font-semibold">CO Level</th>
                <th className="py-3 px-4 font-semibold">Dust (PM10)</th>
                <th className="py-3 px-4 font-semibold">Water pH</th>
                <th className="py-3 px-4 font-semibold text-right">Last Reading</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D8E1ED]">
              {displayedSensors.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-8 text-center text-[#64748B]">
                    No active sensor telemetry available for this workspace.
                  </td>
                </tr>
              ) : (
                displayedSensors.map((sensor) => {
                return (
                  <tr
                    key={sensor.id}
                    className="hover:bg-[#EAF0F8]/50 transition-colors"
                  >
                    {/* Mine Site & Type */}
                    <td className="py-3.5 px-4">
                      <div className="flex flex-col">
                        <span className="font-semibold text-[#14213D]">
                          {sensor.mine_name}
                        </span>
                        <div className="mt-0.5 flex items-center space-x-1.5 text-[11px] text-[#64748B]">
                          <span className="font-mono text-[#64748B]">{sensor.mine_code}</span>
                          <span>•</span>
                          <span>{sensor.mine_type}</span>
                        </div>
                      </div>
                    </td>

                    {/* Status Badge */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {getTelemetryStatusBadge(sensor.status)}
                    </td>

                    {/* Methane CH4 */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {renderMethane(sensor.methane_ch4)}
                    </td>

                    {/* Carbon Monoxide CO */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {renderCO(sensor.carbon_monoxide_co)}
                    </td>

                    {/* Dust PM10 */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {renderDust(sensor.pm10)}
                    </td>

                    {/* Water pH */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {renderWaterPh(sensor.water_ph)}
                    </td>

                    {/* Timestamp */}
                    <td className="py-3.5 px-4 text-right font-mono text-[11px] text-[#64748B] whitespace-nowrap">
                      {formatReadingTime(sensor.recorded_at)}
                    </td>
                  </tr>
                );
              }))}
            </tbody>
          </table>
        </div>

        {/* Statutory Threshold Reference Strip */}
        <div className="border-t border-[#D8E1ED] bg-[#EAF0F8]/60 px-4 py-2.5 text-[11px] text-[#64748B] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-4">
            <span className="font-medium text-[#14213D]">DGMS/MoEFCC Safe Limits:</span>
            <span>CH₄ &le; 0.75% vol</span>
            <span>CO &le; 50 ppm</span>
            <span>PM10 &le; 100 µg/m³</span>
            <span>pH 6.5 – 8.5</span>
          </div>
          <span className="text-[#64748B] italic">
            Abnormal values highlighted in amber (warning) or red (statutory breach)
          </span>
        </div>
      </div>

      {/* 5. Priority Alerts: High-Priority Action Items & Statutory Breaches */}
      <div className="rounded-xl border border-[#D8E1ED] bg-white shadow-xs overflow-hidden">
        <div className="p-6 border-b border-[#D8E1ED] flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div className="flex items-center space-x-2.5">
            <ShieldAlert className="h-5 w-5 text-rose-600" />
            <div>
              <h2 className="text-base font-semibold text-[#14213D]">
                High-Priority Action Items &amp; Statutory Breaches
              </h2>
              <p className="text-xs text-[#64748B]">
                Active enforcement notices requiring statutory investigation or Corrective &amp; Preventive Action (CAPA)
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate("violations")}
            className="text-xs font-semibold text-[#1E3A5F] hover:text-[#14213D] cursor-pointer self-start sm:self-auto"
          >
            View all violations ({displayedUrgentActions.length}) &rarr;
          </button>
        </div>

        {displayedUrgentActions.length === 0 ? (
          <div className="py-12 px-4 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" />
            <h4 className="mt-2 text-sm font-semibold text-[#14213D]">
              No Open High-Priority Breaches
            </h4>
            <p className="mt-1 text-xs text-[#64748B] max-w-md mx-auto">
              All active mines in this workspace are currently operating within statutory DGMS and environmental safety boundaries.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#D8E1ED] bg-[#EAF0F8] text-[#14213D] font-bold">
                <tr>
                  <th className="py-3 px-4 font-semibold">Severity</th>
                  <th className="py-3 px-4 font-semibold">Issue &amp; Description</th>
                  <th className="py-3 px-4 font-semibold">Mine Site</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Due Date &amp; Assignee</th>
                  <th className="py-3 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8E1ED]">
                {displayedUrgentActions.map((item) => (
                  <tr key={item.id} className="hover:bg-[#EAF0F8]/50 transition-colors">
                    {/* Severity */}
                    <td className="py-3.5 px-4 whitespace-nowrap align-top">
                      {getSeverityBadge(item.severity)}
                    </td>

                    {/* Issue & Description */}
                    <td className="py-3.5 px-4 align-top max-w-sm">
                      <div className="flex items-center space-x-2">
                        <span className="font-mono text-[11px] font-semibold text-[#64748B]">
                          {item.violation_code}
                        </span>
                        <span className="font-semibold text-[#14213D]">{item.title}</span>
                      </div>
                      <p className="mt-1 text-xs text-[#64748B] line-clamp-2 leading-relaxed">
                        {item.description}
                      </p>
                    </td>

                    {/* Mine */}
                    <td className="py-3.5 px-4 whitespace-nowrap align-top">
                      <span className="font-medium text-[#17233B] block">{item.mine_name}</span>
                      <span className="font-mono text-[11px] text-[#64748B] block">
                        {item.mine_code}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4 whitespace-nowrap align-top">
                      {getViolationStatusBadge(item.status)}
                    </td>

                    {/* Due Date & Assignee */}
                    <td className="py-3.5 px-4 whitespace-nowrap align-top">
                      {item.due_date ? (
                        <div className="flex items-center space-x-1.5 text-[#17233B]">
                          <Clock className="h-3.5 w-3.5 text-[#64748B]" />
                          <span className="font-medium">{item.due_date}</span>
                        </div>
                      ) : (
                        <span className="text-[#64748B] font-normal">Immediate</span>
                      )}
                      {item.assigned_to && (
                        <span className="text-[11px] text-[#64748B] block mt-0.5">
                          {item.assigned_to}
                        </span>
                      )}
                    </td>

                    {/* Action */}
                    <td className="py-3.5 px-4 text-right whitespace-nowrap align-top">
                      <button
                        onClick={() => onNavigate("violations")}
                        className="rounded border border-[#D8E1ED] bg-white px-2.5 py-1 text-xs font-semibold text-[#14213D] hover:bg-[#EAF0F8] hover:border-[#1E3A5F]/40 transition shadow-xs cursor-pointer"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 6. Recent Activity: Field Inspections & Audit Logs */}
      <div className="rounded-xl border border-[#D8E1ED] bg-white shadow-xs overflow-hidden">
        <div className="p-6 border-b border-[#D8E1ED] flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div className="flex items-center space-x-2.5">
            <CheckCircle2 className="h-5 w-5 text-[#14213D]" />
            <div>
              <h2 className="text-base font-semibold text-[#14213D]">
                Recent Field Inspections &amp; Audit Logs
              </h2>
              <p className="text-xs text-[#64748B]">
                Latest statutory safety inspections recorded across mining leases
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate("inspections")}
            className="text-xs font-semibold text-[#1E3A5F] hover:text-[#14213D] cursor-pointer self-start sm:self-auto"
          >
            View All Inspections ({displayedRecentInspections.length}) &rarr;
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#D8E1ED] bg-[#EAF0F8] text-[#14213D] font-bold">
              <tr>
                <th className="py-3 px-4 font-semibold">Report #</th>
                <th className="py-3 px-4 font-semibold">Mine Site</th>
                <th className="py-3 px-4 font-semibold">Audit Category</th>
                <th className="py-3 px-4 font-semibold">Inspector</th>
                <th className="py-3 px-4 font-semibold">Date &amp; Shift</th>
                <th className="py-3 px-4 font-semibold text-right">Audit Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D8E1ED]">
              {displayedRecentInspections.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-8 text-center text-[#64748B]">
                    No recent inspections recorded for this workspace.
                  </td>
                </tr>
              ) : (
                displayedRecentInspections.map((insp) => {
                const score = Number(insp.score || 0);
                const isHigh = score >= 90;
                const isMid = score >= 75 && score < 90;

                return (
                  <tr key={insp.id} className="hover:bg-[#EAF0F8]/50 transition-colors">
                    <td className="py-3 px-4 font-mono font-medium text-[#1E3A5F]">
                      {insp.inspection_number}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#14213D]">
                      {insp.mine_name}
                    </td>
                    <td className="py-3 px-4 text-[#17233B]">{insp.category}</td>
                    <td className="py-3 px-4 text-[#17233B]">{insp.inspector_name}</td>
                    <td className="py-3 px-4 text-[#64748B]">
                      {insp.inspection_date}{" "}
                      <span className="text-[#64748B]">({insp.shift})</span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <span
                        className={`inline-flex items-center rounded px-2 py-0.5 font-bold ${
                          isHigh
                            ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                            : isMid
                            ? "border border-amber-200 bg-amber-50 text-amber-700"
                            : "border border-rose-200 bg-rose-50 text-rose-700"
                        }`}
                      >
                        {score}%
                      </span>
                    </td>
                  </tr>
                );
              }))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dynamic Mine Risk Details & Evidentiary Explanation Panel */}
      {selectedRiskMineId && (
        <RiskDetailsPanel
          mineId={selectedRiskMineId}
          onClose={() => setSelectedRiskMineId(null)}
          currentRole={currentRole}
        />
      )}
    </div>
  );
}

