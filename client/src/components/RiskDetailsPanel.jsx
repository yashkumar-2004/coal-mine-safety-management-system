import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  Radio,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  X,
} from "./Icons.jsx";
import { getRiskLevelBadge, getRiskTrendBadge } from "./riskBadges.jsx";
import { getMineRiskDetail, getMineRiskExplanation } from "../lib/api.js";

export default function RiskDetailsPanel({
  mineId,
  initialData = null,
  onClose,
}) {
  const [loading, setLoading] = useState(!initialData);
  const [riskData, setRiskData] = useState(initialData);
  const [explanation, setExplanation] = useState(null);
  const [loadingExplanation, setLoadingExplanation] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);
  const [explanationError, setExplanationError] = useState(null);
  const [error, setError] = useState(null);

  // Fetch full risk details
  useEffect(() => {
    let cancelled = false;
    if (!mineId) return;

    async function fetchDetail() {
      setLoading(true);
      setError(null);
      setExplanation(null);
      setShowExplanation(false);
      setExplanationError(null);

      try {
        const res = await getMineRiskDetail(mineId);
        if (!cancelled && res?.risk) {
          setRiskData(res.risk);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to load mine risk detail:", err);
          setError(err.message || "Failed to load risk information");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchDetail();

    return () => {
      cancelled = true;
    };
  }, [mineId]);

  // Load "Explain Risk" data
  const handleExplainRisk = async () => {
    if (explanation && !explanationError) {
      setShowExplanation((prev) => !prev);
      return;
    }

    setLoadingExplanation(true);
    setExplanationError(null);

    try {
      const res = await getMineRiskExplanation(mineId);
      const raw = res?.explanation || res;

      // Extract reasons array
      let reasonsList = [];
      if (Array.isArray(raw?.explanation)) {
        reasonsList = raw.explanation;
      } else if (Array.isArray(raw?.reasons)) {
        reasonsList = raw.reasons;
      } else if (typeof raw?.explanation === "string") {
        reasonsList = [raw.explanation];
      } else if (Array.isArray(res?.reasons)) {
        reasonsList = res.reasons;
      }

      // Extract primary risk factors
      let factorsList = [];
      if (Array.isArray(raw?.primaryRiskFactors)) {
        factorsList = raw.primaryRiskFactors;
      } else if (Array.isArray(raw?.primaryFactors)) {
        factorsList = raw.primaryFactors;
      } else if (Array.isArray(res?.primaryRiskFactors)) {
        factorsList = res.primaryRiskFactors;
      }

      const normalized = {
        mineId: raw?.mineId || res?.mineId || mineId,
        mineCode: raw?.mineCode || res?.mineCode || data?.mineCode || `MINE-#${mineId}`,
        mineName: raw?.mineName || res?.mineName || data?.mineName || "Coal Mine",
        riskScore: raw?.riskScore ?? res?.riskScore ?? data?.riskScore ?? 0,
        riskLevel: raw?.riskLevel || res?.riskLevel || data?.riskLevel || "LOW",
        trend: raw?.trend || raw?.riskTrend || res?.trend || data?.riskTrend || "STABLE",
        headline: raw?.headline || res?.headline || `WHY IS THIS MINE AT ${raw?.riskLevel || data?.riskLevel || "HIGH"} RISK?`,
        summary: raw?.summary || res?.summary || "",
        reasons: reasonsList,
        primaryRiskFactors: factorsList,
        primaryFactors: raw?.primaryFactors || factorsList,
        recommendations: raw?.recommendations || res?.recommendations || [],
      };

      setExplanation(normalized);
      setShowExplanation(true);
    } catch (err) {
      console.error("Error fetching risk explanation for mine", mineId, ":", err);
      setExplanationError(
        err.message || "Unable to generate risk explanation. Please try again."
      );
      setShowExplanation(true);
    } finally {
      setLoadingExplanation(false);
    }
  };

  if (!mineId) return null;

  const data = riskData || initialData;
  const factors = data?.factors || {};

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#14213D]/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-[#D8E1ED] overflow-hidden my-8 animate-in fade-in duration-200">
        {/* Modal Header */}
        <div className="flex items-start justify-between border-b border-[#D8E1ED] bg-[#EAF0F8] px-6 py-4">
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-mono text-xs font-bold text-[#1E3A5F] bg-white px-2 py-0.5 rounded border border-[#D8E1ED]">
                {data?.mineCode || `MINE-#${mineId}`}
              </span>
              {data?.riskLevel && getRiskLevelBadge(data.riskLevel)}
              {data?.riskTrend && getRiskTrendBadge(data.riskTrend)}
            </div>
            <h2 className="text-xl font-bold text-[#14213D] mt-1">
              {data?.mineName || "Coal Mine Risk Intelligence"}
            </h2>
            <p className="text-xs text-[#64748B]">
              {data?.coalfield || "Coalfield"} • {data?.state || "State"} • Operator: {data?.operator || "CIL"}
            </p>
          </div>

          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-white hover:text-[#14213D] border border-transparent hover:border-[#D8E1ED] transition cursor-pointer"
            title="Close Panel"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
              <strong>Error:</strong> {error}
            </div>
          )}

          {loading && (
            <div className="flex items-center justify-center py-12">
              <RefreshCw className="h-6 w-6 animate-spin text-[#F59E0B] mr-2" />
              <span className="text-sm font-medium text-[#1E3A5F]">Calculating real-time risk scores...</span>
            </div>
          )}

          {!loading && data && (
            <>
              {/* Top Overview Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Risk Score */}
                <div className="rounded-xl border border-[#D8E1ED] bg-white p-4 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#64748B]">Overall Risk Score</span>
                    <ShieldAlert className="h-4 w-4 text-[#F59E0B]" />
                  </div>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="text-3xl font-extrabold text-[#14213D] tracking-tight">
                      {data.riskScore}
                    </span>
                    <span className="text-sm font-semibold text-[#64748B]">/100</span>
                  </div>
                  <div className="mt-2 w-full bg-[#EAF0F8] rounded-full h-2 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        data.riskScore > 80
                          ? "bg-rose-500"
                          : data.riskScore > 60
                          ? "bg-orange-500"
                          : data.riskScore > 30
                          ? "bg-amber-500"
                          : "bg-emerald-500"
                      }`}
                      style={{ width: `${Math.min(100, Math.max(5, data.riskScore))}%` }}
                    />
                  </div>
                </div>

                {/* Compliance Score */}
                <div className="rounded-xl border border-[#D8E1ED] bg-white p-4 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#64748B]">Statutory Compliance</span>
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  </div>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="text-3xl font-extrabold text-emerald-700 tracking-tight">
                      {Number(data.complianceScore || 100).toFixed(1)}%
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] text-[#64748B]">
                    DGMS {data.safetyRating || "A"} Tier Rating
                  </p>
                </div>

                {/* Active Action Items */}
                <div className="rounded-xl border border-[#D8E1ED] bg-white p-4 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#64748B]">Enforcement Items</span>
                    <AlertTriangle className="h-4 w-4 text-rose-600" />
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <div>
                      <span className="text-2xl font-bold text-[#14213D]">{data.openViolationsCount ?? 0}</span>
                      <span className="text-[10px] text-[#64748B] block">Open Violations</span>
                    </div>
                    <div className="text-right">
                      <span className="text-2xl font-bold text-amber-700">{data.openCapaCount ?? 0}</span>
                      <span className="text-[10px] text-[#64748B] block">Pending CAPA</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Risk Factor Breakdown Section */}
              <div className="rounded-xl border border-[#D8E1ED] bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-sm font-bold text-[#14213D]">Weighted Risk Factor Breakdown</h3>
                    <p className="text-xs text-[#64748B]">
                      Calculated centrally from real PostgreSQL sensor readings, statutory inspections, and CAPA logs.
                    </p>
                  </div>
                  <span className="text-xs font-mono font-bold text-[#1E3A5F] bg-[#EAF0F8] border border-[#D8E1ED] px-2 py-0.5 rounded">
                    Max: 100 pts
                  </span>
                </div>

                <div className="space-y-3.5">
                  {/* 1. Telemetry Risk */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <div className="flex items-center space-x-1.5">
                        <Radio className="h-3.5 w-3.5 text-blue-600" />
                        <span className="font-semibold text-slate-800">Telemetry & Hazardous Gas Risk</span>
                      </div>
                      <span className="font-mono font-bold text-slate-700">
                        {factors.telemetryRisk?.score ?? 0} / {factors.telemetryRisk?.max ?? 25} pts
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-blue-600 h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${((factors.telemetryRisk?.score ?? 0) / (factors.telemetryRisk?.max ?? 25)) * 100}%`,
                        }}
                      />
                    </div>
                    {factors.telemetryRisk?.maxMethane > 0 && (
                      <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500 font-mono">
                        <span>Max CH4: {factors.telemetryRisk.maxMethane.toFixed(2)}%</span>
                        <span>•</span>
                        <span>Max CO: {factors.telemetryRisk.maxCO.toFixed(1)} ppm</span>
                        <span>•</span>
                        <span>Max PM10: {factors.telemetryRisk.maxPM10.toFixed(1)} µg/m³</span>
                      </div>
                    )}
                  </div>

                  {/* 2. Inspection Risk */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <div className="flex items-center space-x-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        <span className="font-semibold text-slate-800">Inspection & Audit Performance Risk</span>
                      </div>
                      <span className="font-mono font-bold text-slate-700">
                        {factors.inspectionRisk?.score ?? 0} / {factors.inspectionRisk?.max ?? 20} pts
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-emerald-600 h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${((factors.inspectionRisk?.score ?? 0) / (factors.inspectionRisk?.max ?? 20)) * 100}%`,
                        }}
                      />
                    </div>
                    <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500">
                      <span>Pass: {factors.inspectionRisk?.passCount ?? 0}</span>
                      <span>•</span>
                      <span>Partial: {factors.inspectionRisk?.partialCount ?? 0}</span>
                      <span>•</span>
                      <span className="text-rose-600 font-medium">Fail: {factors.inspectionRisk?.failCount ?? 0}</span>
                    </div>
                  </div>

                  {/* 3. Violation Risk */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <div className="flex items-center space-x-1.5">
                        <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
                        <span className="font-semibold text-slate-800">Active Violations & Severity Risk</span>
                      </div>
                      <span className="font-mono font-bold text-slate-700">
                        {factors.violationRisk?.score ?? 0} / {factors.violationRisk?.max ?? 20} pts
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-rose-600 h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${((factors.violationRisk?.score ?? 0) / (factors.violationRisk?.max ?? 20)) * 100}%`,
                        }}
                      />
                    </div>
                    <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500">
                      <span className="text-rose-700 font-semibold">Critical: {factors.violationRisk?.critical ?? 0}</span>
                      <span>•</span>
                      <span className="text-amber-700 font-medium">High: {factors.violationRisk?.high ?? 0}</span>
                      <span>•</span>
                      <span>Medium: {factors.violationRisk?.medium ?? 0}</span>
                      <span>•</span>
                      <span>Low: {factors.violationRisk?.low ?? 0}</span>
                    </div>
                  </div>

                  {/* 4. CAPA Risk */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <div className="flex items-center space-x-1.5">
                        <Clock className="h-3.5 w-3.5 text-amber-600" />
                        <span className="font-semibold text-slate-800">CAPA Remediation & Overdue Risk</span>
                      </div>
                      <span className="font-mono font-bold text-slate-700">
                        {factors.capaRisk?.score ?? 0} / {factors.capaRisk?.max ?? 15} pts
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-amber-600 h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${((factors.capaRisk?.score ?? 0) / (factors.capaRisk?.max ?? 15)) * 100}%`,
                        }}
                      />
                    </div>
                    <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500">
                      <span>Pending: {factors.capaRisk?.openCapaCount ?? 0}</span>
                      <span>•</span>
                      <span className="text-rose-600 font-semibold">Overdue: {factors.capaRisk?.overdueCount ?? 0}</span>
                    </div>
                  </div>

                  {/* 5. Compliance Risk */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <div className="flex items-center space-x-1.5">
                        <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
                        <span className="font-semibold text-slate-800">Statutory Compliance Performance Risk</span>
                      </div>
                      <span className="font-mono font-bold text-slate-700">
                        {factors.complianceRisk?.score ?? 0} / {factors.complianceRisk?.max ?? 10} pts
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-indigo-600 h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${((factors.complianceRisk?.score ?? 0) / (factors.complianceRisk?.max ?? 10)) * 100}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* 6. Historical & Trend Risk */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <div className="flex items-center space-x-1.5">
                        <TrendingUp className="h-3.5 w-3.5 text-purple-600" />
                        <span className="font-semibold text-slate-800">Historical Trajectory & Repeat Violations</span>
                      </div>
                      <span className="font-mono font-bold text-slate-700">
                        {factors.historicalRisk?.score ?? 0} / {factors.historicalRisk?.max ?? 10} pts
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-purple-600 h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${((factors.historicalRisk?.score ?? 0) / (factors.historicalRisk?.max ?? 10)) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Explain Risk Action Button */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleExplainRisk}
                  disabled={loadingExplanation}
                  className="w-full flex items-center justify-center space-x-2 py-3 px-4 rounded-xl bg-[#F59E0B] hover:bg-amber-400 text-[#14213D] font-bold text-sm shadow-xs hover:shadow transition transform active:scale-98 cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed"
                >
                  {loadingExplanation ? (
                    <RefreshCw className="h-4 w-4 animate-spin text-[#14213D]" />
                  ) : (
                    <Info className="h-4 w-4 text-[#14213D]" />
                  )}
                  <span>
                    {loadingExplanation
                      ? "Analyzing mine compliance data..."
                      : showExplanation && explanation && !explanationError
                      ? "Hide Risk Explanation"
                      : "Explain Why This Mine Is At Risk"}
                  </span>
                </button>
              </div>

              {/* Error Banner if Explanation Fails */}
              {showExplanation && explanationError && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 shadow-sm animate-in fade-in duration-200">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start space-x-3">
                      <AlertTriangle className="h-5 w-5 text-rose-600 mt-0.5 shrink-0" />
                      <div>
                        <h4 className="text-xs font-bold text-rose-900 uppercase tracking-wide">
                          Unable to generate risk explanation. Please try again.
                        </h4>
                        <p className="text-xs text-rose-700 mt-1 font-mono">
                          {explanationError}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleExplainRisk}
                      className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer shrink-0"
                    >
                      Retry
                    </button>
                  </div>
                </div>
              )}

              {/* Explain Risk Interactive Card */}
              {showExplanation && explanation && !explanationError && (
                <div className="rounded-xl border border-[#F59E0B]/50 bg-[#FFF2D6]/40 p-5 shadow-sm space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#F59E0B]/30 pb-3 gap-2">
                    <div>
                      <span className="text-[11px] font-bold text-amber-900 uppercase tracking-wider block">
                        Statutory Intelligence Brief
                      </span>
                      <h4 className="text-base font-extrabold text-[#14213D] mt-0.5">
                        {explanation.headline || `WHY IS THIS MINE AT ${explanation.riskLevel || "HIGH"} RISK?`}
                      </h4>
                    </div>
                    <div className="flex items-center space-x-2 shrink-0">
                      <span className="font-mono text-xs font-bold text-[#14213D] bg-white px-2 py-1 rounded border border-[#D8E1ED]">
                        Score: {explanation.riskScore}/100
                      </span>
                      {getRiskLevelBadge(explanation.riskLevel)}
                      {getRiskTrendBadge(explanation.trend || explanation.riskTrend)}
                    </div>
                  </div>

                  {explanation.summary && (
                    <p className="text-xs text-[#17233B] leading-relaxed font-medium bg-white/80 p-3 rounded-lg border border-[#D8E1ED]">
                      {explanation.summary}
                    </p>
                  )}

                  {/* Fact-grounded Reasons */}
                  <div>
                    <h5 className="text-xs font-bold text-[#14213D] uppercase tracking-wide mb-2 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-600"></span>
                      Primary Reasons:
                    </h5>
                    <ul className="space-y-2">
                      {explanation.reasons && explanation.reasons.length > 0 ? (
                        explanation.reasons.map((reason, idx) => (
                          <li
                            key={idx}
                            className="flex items-start text-xs text-[#17233B] bg-white p-2.5 rounded-lg border border-[#D8E1ED] shadow-2xs"
                          >
                            <span className="font-bold text-[#F59E0B] mr-2 shrink-0">•</span>
                            <span className="leading-snug">{reason}</span>
                          </li>
                        ))
                      ) : (
                        <li className="text-xs text-[#64748B] italic">No specific risk triggers recorded.</li>
                      )}
                    </ul>
                  </div>

                  {/* Primary Risk Factors Structured Table */}
                  {explanation.primaryRiskFactors && explanation.primaryRiskFactors.length > 0 && (
                    <div>
                      <h5 className="text-xs font-bold text-[#14213D] uppercase tracking-wide mb-2 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#1E3A5F]"></span>
                        Primary Risk Factors:
                      </h5>
                      <div className="overflow-hidden rounded-lg border border-[#D8E1ED] bg-white shadow-xs">
                        <table className="min-w-full text-xs divide-y divide-[#D8E1ED]">
                          <thead className="bg-[#EAF0F8] font-semibold text-[#14213D]">
                            <tr>
                              <th className="px-3 py-2 text-left">Factor</th>
                              <th className="px-3 py-2 text-left font-mono">Value</th>
                              <th className="px-3 py-2 text-left">Detail</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#D8E1ED] font-medium">
                            {explanation.primaryRiskFactors.map((rf, idx) => (
                              <tr key={idx} className="hover:bg-[#EAF0F8]/50 transition-colors">
                                <td className="px-3 py-2 text-[#14213D] font-semibold">{rf.factor}</td>
                                <td className="px-3 py-2 font-mono font-bold text-[#14213D]">
                                  {rf.value !== undefined ? String(rf.value) : "—"}
                                </td>
                                <td className="px-3 py-2 text-[#64748B]">{rf.detail || "—"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Top Contributing Risk Drivers (Ranked) */}
                  {explanation.primaryFactors && explanation.primaryFactors.length > 0 && (
                    <div>
                      <h5 className="text-xs font-bold text-[#14213D] uppercase tracking-wide mb-2 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]"></span>
                        Primary Risk Drivers (Ranked):
                      </h5>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {explanation.primaryFactors.slice(0, 3).map((pf, idx) => (
                          <div
                            key={pf.factor || idx}
                            className="bg-white p-2.5 rounded-lg border border-[#D8E1ED] shadow-xs"
                          >
                            <span className="text-[10px] font-bold text-[#64748B] block">#{idx + 1} Contributor</span>
                            <span className="text-xs font-bold text-[#14213D] block truncate">{pf.label || pf.factor}</span>
                            <span className="text-xs font-mono font-bold text-amber-700">
                              {pf.score}/{pf.max} pts ({Math.round((pf.ratio || 0) * 100)}%)
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Statutory Recommendations */}
                  {explanation.recommendations && explanation.recommendations.length > 0 && (
                    <div className="rounded-lg bg-emerald-50/80 border border-emerald-200 p-3.5">
                      <h5 className="text-xs font-bold text-emerald-900 uppercase tracking-wide mb-1.5 flex items-center gap-1.5">
                        <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                        Statutory Mandate Recommendations:
                      </h5>
                      <ul className="space-y-1 text-xs text-emerald-900 font-medium">
                        {explanation.recommendations.map((rec, i) => (
                          <li key={i} className="flex items-start">
                            <span className="mr-1.5 text-emerald-600 font-bold">•</span>
                            <span>{rec}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="border-t border-[#D8E1ED] bg-[#EAF0F8] px-6 py-3 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[#D8E1ED] bg-white hover:bg-[#F3F6FA] text-[#14213D] text-xs font-semibold transition cursor-pointer"
          >
            Close Details
          </button>
        </div>
      </div>
    </div>
  );
}
