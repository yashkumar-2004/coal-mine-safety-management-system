import { TrendingDown, TrendingUp } from "./Icons.jsx";

// Helper for Level badge
export function getRiskLevelBadge(level) {
  const l = String(level || "LOW").toUpperCase();
  if (l === "CRITICAL") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-50 px-2.5 py-0.5 text-xs font-bold text-rose-700">
        <span className="h-2 w-2 rounded-full bg-rose-600 animate-pulse" />
        CRITICAL RISK
      </span>
    );
  }
  if (l === "HIGH") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-orange-300 bg-orange-50 px-2.5 py-0.5 text-xs font-bold text-orange-700">
        <span className="h-2 w-2 rounded-full bg-orange-600" />
        HIGH RISK
      </span>
    );
  }
  if (l === "MEDIUM") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-[#FFF2D6] px-2.5 py-0.5 text-xs font-bold text-amber-900">
        <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
        MEDIUM RISK
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
      <span className="h-2 w-2 rounded-full bg-emerald-500" />
      LOW RISK
    </span>
  );
}

// Helper for Trend badge
export function getRiskTrendBadge(trend) {
  const t = String(trend || "STABLE").toUpperCase();
  if (t === "WORSENING") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700">
        <TrendingUp className="h-3.5 w-3.5 text-rose-600" />
        WORSENING
      </span>
    );
  }
  if (t === "IMPROVING") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
        <TrendingDown className="h-3.5 w-3.5 text-emerald-600" />
        IMPROVING
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[#D8E1ED] bg-[#EAF0F8] px-2 py-0.5 text-[11px] font-semibold text-[#1E3A5F]">
      <span className="h-1.5 w-1.5 rounded-full bg-[#64748B]" />
      STABLE
    </span>
  );
}
