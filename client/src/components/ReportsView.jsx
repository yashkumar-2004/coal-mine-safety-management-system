import { useState } from "react";
import { Download, Printer } from "./Icons.jsx";

export function ReportsView({
  analytics,
  mines,
  violations,
  currentRole,
  assignedMine,
  _assignedMineId,
}) {
  const isMineManager = currentRole === "MINE_MANAGER" || currentRole === "mine_manager";
  const isMineInspector = currentRole === "MINE_INSPECTOR" || currentRole === "mine_inspector" || currentRole === "inspector";
  const isScopedUser = isMineManager || isMineInspector;

  const [reportDate] = useState(
    new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
  );

  const handlePrint = () => {
    window.print();
  };

  const handleExportJSON = () => {
    const reportData = {
      title: isScopedUser
        ? `Statutory Compliance Report - ${assignedMine?.name || "Mine"}`
        : "Statutory Coal Mine Compliance & Governance Audit Report",
      generatedAt: new Date().toISOString(),
      governingBodies: ["DGMS", "MoEFCC", "CMR 2017", "CPCB"],
      analytics,
      mines,
      violations,
    };
    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `coal-mine-compliance-report-${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const complianceScore = isScopedUser
    ? (assignedMine?.compliance_score ?? 100)
    : (analytics?.mines?.avg_compliance_score ?? 100);

  const criticalBreachesCount = isScopedUser
    ? violations.filter(
        (v) => v.severity === "Critical" && v.status !== "RESOLVED" && v.status !== "VERIFIED"
      ).length
    : (analytics?.violations?.critical_violations ?? 0);

  return (
    <div className="space-y-6">
      {/* Action Bar */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#14213D]">
            {isScopedUser
              ? "Mine Statutory Compliance Audit Report"
              : "Statutory Compliance & Governance Audit Report"}
          </h1>
          <p className="text-sm text-[#64748B]">
            {isScopedUser
              ? `Compliance evaluation and audit trail for ${assignedMine?.name || "Assigned Mine"}`
              : "Executive regulatory compliance summary for DGMS, MoEFCC, and Ministry of Coal"}
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={handleExportJSON}
            className="inline-flex items-center space-x-1.5 rounded-lg border border-[#D8E1ED] bg-white px-3.5 py-2 text-xs font-semibold text-[#1E3A5F] hover:bg-[#EAF0F8] transition shadow-xs cursor-pointer"
          >
            <Download className="h-4 w-4 text-[#1E3A5F]" />
            <span>Export JSON</span>
          </button>
          <button
            onClick={handlePrint}
            className="inline-flex items-center space-x-1.5 rounded-lg bg-[#F59E0B] px-3.5 py-2 text-xs font-bold text-[#14213D] hover:bg-[#F59E0B]/90 transition shadow-xs cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Role Banner for Scoped Users */}
      {isScopedUser && (
        <div className="rounded-xl border border-[#D8E1ED] bg-[#EAF0F8] p-3.5 shadow-xs flex items-center justify-between text-xs text-[#17233B] print:hidden">
          <span>
            <strong className="text-[#14213D]">{isMineManager ? "Mine Manager" : "Mine Inspector"} Report Scope:</strong> Showing compliance indices and audit logs for <strong className="text-[#14213D]">{assignedMine?.name || "Assigned Mine"} ({assignedMine?.code || "MINE-JH-01"})</strong>.
          </span>
          <span className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-[#14213D] border border-[#D8E1ED]">
            Assigned Site Only
          </span>
        </div>
      )}

      {/* Printable Report Document Card */}
      <div className="rounded-2xl border border-[#D8E1ED] bg-white p-8 shadow-sm">
        {/* Letterhead */}
        <div className="border-b-2 border-[#14213D] pb-6">
          <div className="flex justify-between items-start">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-[#F59E0B]">
                STATUTORY GOVERNANCE REPORT
              </span>
              <h2 className="mt-1 text-2xl font-black text-[#14213D]">
                {isScopedUser
                  ? `MINE COMPLIANCE AUDIT — ${assignedMine?.name?.toUpperCase() || "ASSIGNED MINE"}`
                  : "COAL MINE COMPLIANCE & SAFETY AUDIT SUMMARY"}
              </h2>
              <p className="text-xs text-[#64748B]">
                Directorate General of Mines Safety (DGMS) • Ministry of Environment, Forest &amp; Climate Change
              </p>
            </div>
            <div className="text-right text-xs text-[#64748B]">
              <p>Generated: <strong className="text-[#14213D]">{reportDate}</strong></p>
              <p>Status: <strong className="text-emerald-600">OFFICIALLY COMPILED</strong></p>
              <p>Cycle: <strong className="text-[#14213D]">Q3 - 2026 Audit</strong></p>
            </div>
          </div>
        </div>

        {/* Executive Summary Metrics */}
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-[#D8E1ED] bg-[#EAF0F8] p-4">
            <span className="text-xs text-[#64748B] block">
              {isScopedUser ? "Mine Compliance Rating" : "National Compliance Index"}
            </span>
            <span className="mt-1 text-2xl font-black text-emerald-700">
              {complianceScore}%
            </span>
          </div>
          <div className="rounded-xl border border-[#D8E1ED] bg-[#EAF0F8] p-4">
            <span className="text-xs text-[#64748B] block">
              {isScopedUser ? "Leasehold Capacity" : "Total Monitored Capacity"}
            </span>
            <span className="mt-1 text-2xl font-black text-[#14213D]">
              {isScopedUser ? (assignedMine?.capacity_mtpa ?? 15) : (analytics?.mines?.total_capacity_mtpa ?? 0)} MTPA
            </span>
          </div>
          <div className="rounded-xl border border-[#D8E1ED] bg-[#EAF0F8] p-4">
            <span className="text-xs text-[#64748B] block">
              {isScopedUser ? "Assigned Mines" : "Total Active Mines"}
            </span>
            <span className="mt-1 text-2xl font-black text-[#14213D]">
              {isScopedUser ? 1 : (analytics?.mines?.total_mines ?? 0)}
            </span>
          </div>
          <div className="rounded-xl border border-[#D8E1ED] bg-[#EAF0F8] p-4">
            <span className="text-xs text-[#64748B] block">Active Critical Breaches</span>
            <span className="mt-1 text-2xl font-black text-rose-600">
              {criticalBreachesCount}
            </span>
          </div>
        </div>

        {/* Mines Breakdown Table */}
        <div className="mt-8">
          <h3 className="text-sm font-bold text-[#14213D] uppercase tracking-wider">
            1. Mine Site Compliance &amp; Risk Performance
          </h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs border border-[#D8E1ED]">
              <thead className="bg-[#EAF0F8] text-[#14213D] font-bold border-b border-[#D8E1ED]">
                <tr>
                  <th className="py-2.5 px-3">Mine Code</th>
                  <th className="py-2.5 px-3">Mine Name</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Coalfield / State</th>
                  <th className="py-2.5 px-3">Operator</th>
                  <th className="py-2.5 px-3">DGMS Tier</th>
                  <th className="py-2.5 px-3 text-right">Compliance %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8E1ED]">
                {mines.map((m) => (
                  <tr key={m.id} className="hover:bg-[#EAF0F8]/40 transition">
                    <td className="py-2.5 px-3 font-mono font-semibold text-[#1E3A5F]">{m.code}</td>
                    <td className="py-2.5 px-3 font-bold text-[#14213D]">{m.name}</td>
                    <td className="py-2.5 px-3 text-[#17233B]">{m.type}</td>
                    <td className="py-2.5 px-3 text-[#64748B]">{m.coalfield}, {m.state}</td>
                    <td className="py-2.5 px-3 text-[#64748B]">{m.operator}</td>
                    <td className="py-2.5 px-3 font-semibold text-[#17233B]">Tier-{m.safety_rating}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-[#14213D]">{m.compliance_score}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Active Statutory Action Items (CAPA) */}
        <div className="mt-8">
          <h3 className="text-sm font-bold text-[#14213D] uppercase tracking-wider">
            2. Pending Corrective &amp; Preventive Actions (CAPA)
          </h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs border border-[#D8E1ED]">
              <thead className="bg-[#EAF0F8] text-[#14213D] font-bold border-b border-[#D8E1ED]">
                <tr>
                  <th className="py-2.5 px-3">Code</th>
                  <th className="py-2.5 px-3">Mine</th>
                  <th className="py-2.5 px-3">Non-Compliance Issue</th>
                  <th className="py-2.5 px-3">Severity</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Due Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8E1ED]">
                {violations
                  .filter((v) => v.status !== "RESOLVED" && v.status !== "VERIFIED")
                  .map((v) => (
                    <tr key={v.id} className="hover:bg-[#EAF0F8]/40 transition">
                      <td className="py-2.5 px-3 font-mono text-[#1E3A5F] font-bold">{v.violation_code}</td>
                      <td className="py-2.5 px-3 font-medium text-[#14213D]">{v.mine_name}</td>
                      <td className="py-2.5 px-3 text-[#17233B]">{v.title}</td>
                      <td className="py-2.5 px-3 font-bold text-rose-700">{v.severity}</td>
                      <td className="py-2.5 px-3 text-[#17233B]">{v.status}</td>
                      <td className="py-2.5 px-3 text-[#64748B]">{v.due_date || "Immediate"}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Regulatory Declaration */}
        <div className="mt-10 border-t border-[#D8E1ED] pt-6 text-xs text-[#64748B]">
          <p className="leading-relaxed">
            This digital report is automatically consolidated from field inspection records, digital mine checklists,
            and CAAQMS sensor telemetry under Section 22 of the Mines Act 1952 and Coal Mines Regulations (CMR) 2017.
          </p>
          <div className="mt-6 flex justify-between items-end">
            <div>
              <p className="font-bold text-[#14213D]">DGMS Regional Controller / Nodal Officer</p>
              <p className="text-[11px] text-[#64748B]">Electronic Compliance Verification Seal</p>
            </div>
            <div className="text-right">
              <span className="inline-block rounded border border-emerald-300 bg-emerald-50 px-3 py-1 font-mono font-bold text-emerald-800 text-[11px]">
                AUTHENTICATED • GOVERNANCE AUDIT ACTIVE
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
