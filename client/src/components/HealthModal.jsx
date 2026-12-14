import { Activity, CheckCircle2, RefreshCw, XCircle } from "./Icons.jsx";

export function HealthModal({ health, error, onRefresh, isChecking }) {
  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#14213D]">
          System &amp; Database Health Diagnostics
        </h1>
        <p className="text-sm text-[#64748B]">
          Infrastructure health verification, backend API status, and PostgreSQL connection pool status
        </p>
      </div>

      <div className="rounded-2xl border border-[#D8E1ED] bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between border-b border-[#D8E1ED] pb-4">
          <div className="flex items-center space-x-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F59E0B] text-[#14213D] font-bold shadow-xs">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#14213D]">API Health Status Check</h2>
              <p className="text-xs text-[#64748B]">Endpoint: GET /api/health</p>
            </div>
          </div>
          <button
            onClick={onRefresh}
            disabled={isChecking}
            className="inline-flex items-center space-x-1.5 rounded-lg border border-[#D8E1ED] bg-[#EAF0F8] px-3 py-2 text-xs font-semibold text-[#1E3A5F] hover:bg-white hover:text-[#14213D] disabled:opacity-50 transition cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isChecking ? "animate-spin" : ""}`} />
            <span>{isChecking ? "Checking..." : "Recheck Health"}</span>
          </button>
        </div>

        {error ? (
          <div className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-800">
            <div className="flex items-start space-x-3">
              <XCircle className="h-5 w-5 text-rose-600 mt-0.5" />
              <div>
                <h4 className="font-bold text-sm">Could not reach the backend API</h4>
                <p className="mt-1 text-xs">{error}</p>
                <p className="mt-2 text-xs text-rose-700 font-medium">
                  Ensure the Express API server is running on port 4000 (cd server &amp;&amp; npm run dev).
                </p>
              </div>
            </div>
          </div>
        ) : null}

        {health && !error ? (
          <div className="mt-6 space-y-6">
            {/* Health Matrix */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div className="rounded-xl border border-[#D8E1ED] bg-[#EAF0F8] p-4">
                <span className="text-xs text-[#64748B] block font-medium">Service Name</span>
                <strong className="mt-1 block text-sm font-bold text-[#14213D] font-mono">
                  {health.service}
                </strong>
                <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-emerald-600 font-semibold">
                  <CheckCircle2 className="h-3 w-3" /> Online
                </span>
              </div>

              <div className="rounded-xl border border-[#D8E1ED] bg-[#EAF0F8] p-4">
                <span className="text-xs text-[#64748B] block font-medium">PostgreSQL Database</span>
                <strong className="mt-1 block text-sm font-bold text-[#14213D] font-mono">
                  {health.database}
                </strong>
                <span
                  className={`mt-1 inline-flex items-center gap-1 text-[11px] font-semibold ${
                    health.database === "connected" ? "text-emerald-600" : "text-rose-600"
                  }`}
                >
                  {health.database === "connected" ? (
                    <>
                      <CheckCircle2 className="h-3 w-3" /> Connected &amp; Synced
                    </>
                  ) : (
                    <>
                      <XCircle className="h-3 w-3" /> Disconnected
                    </>
                  )}
                </span>
              </div>

              <div className="rounded-xl border border-[#D8E1ED] bg-[#EAF0F8] p-4">
                <span className="text-xs text-[#64748B] block font-medium">Database Latency</span>
                <strong className="mt-1 block text-sm font-bold text-[#14213D] font-mono">
                  {health.latencyMs !== null && health.latencyMs !== undefined ? `${health.latencyMs} ms` : "N/A"}
                </strong>
                <span className="mt-1 text-[11px] text-emerald-600 font-semibold">
                  Round-trip query
                </span>
              </div>

              <div className="rounded-xl border border-[#D8E1ED] bg-[#EAF0F8] p-4">
                <span className="text-xs text-[#64748B] block font-medium">API Process Uptime</span>
                <strong className="mt-1 block text-sm font-bold text-[#14213D] font-mono">
                  {health.uptimeSeconds ?? 0}s
                </strong>
                <span className="mt-1 text-[11px] text-[#64748B]">Node.js Express runtime</span>
              </div>

              <div className="rounded-xl border border-[#D8E1ED] bg-[#EAF0F8] p-4">
                <span className="text-xs text-[#64748B] block font-medium">Last Timestamp</span>
                <strong className="mt-1 block text-xs font-bold text-[#14213D] font-mono truncate" title={health.timestamp}>
                  {health.timestamp}
                </strong>
                <span className="mt-1 text-[11px] text-[#64748B]">ISO 8601 UTC</span>
              </div>
            </div>

            {/* Database Entity Row Counts */}
            {health.counts && (
              <div className="rounded-xl border border-[#D8E1ED] bg-white p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Database Table Row Counts
                </h3>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7 text-center">
                  <div className="rounded-lg bg-[#EAF0F8] border border-[#D8E1ED]/60 p-3">
                    <span className="text-xs text-[#64748B] block">Mines</span>
                    <strong className="text-lg font-bold text-[#14213D]">{health.counts.mines ?? 0}</strong>
                  </div>
                  <div className="rounded-lg bg-[#EAF0F8] border border-[#D8E1ED]/60 p-3">
                    <span className="text-xs text-[#64748B] block">Violations</span>
                    <strong className="text-lg font-bold text-[#14213D]">{health.counts.violations ?? 0}</strong>
                  </div>
                  <div className="rounded-lg bg-[#EAF0F8] border border-[#D8E1ED]/60 p-3">
                    <span className="text-xs text-[#64748B] block">Inspections</span>
                    <strong className="text-lg font-bold text-[#14213D]">{health.counts.inspections ?? 0}</strong>
                  </div>
                  <div className="rounded-lg bg-[#EAF0F8] border border-[#D8E1ED]/60 p-3">
                    <span className="text-xs text-[#64748B] block">Regulations</span>
                    <strong className="text-lg font-bold text-[#14213D]">{health.counts.regulations ?? 0}</strong>
                  </div>
                  <div className="rounded-lg bg-[#EAF0F8] border border-[#D8E1ED]/60 p-3">
                    <span className="text-xs text-[#64748B] block">Telemetry</span>
                    <strong className="text-lg font-bold text-[#14213D]">{health.counts.telemetry ?? 0}</strong>
                  </div>
                  <div className="rounded-lg bg-[#EAF0F8] border border-[#D8E1ED]/60 p-3">
                    <span className="text-xs text-[#64748B] block">Users</span>
                    <strong className="text-lg font-bold text-[#14213D]">{health.counts.users ?? 0}</strong>
                  </div>
                  <div className="rounded-lg bg-[#EAF0F8] border border-[#D8E1ED]/60 p-3">
                    <span className="text-xs text-[#64748B] block">Audit Logs</span>
                    <strong className="text-lg font-bold text-[#14213D]">{health.counts.auditLogs ?? 0}</strong>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
