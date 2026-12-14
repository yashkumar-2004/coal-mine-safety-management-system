import { useState } from "react";
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronDown,
  FileSpreadsheet,
  FileText,
  Flame,
  Layers,
  LogOut,
  Radio,
  Users,
} from "./Icons.jsx";

export function Navbar({
  activeTab,
  setActiveTab,
  currentRole,
  alertCount,
  currentUser,
  onLogout,
}) {
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);

  const isAdmin = currentRole === "ADMIN" || currentRole === "admin";
  const isManager = currentRole === "MINE_MANAGER" || currentRole === "mine_manager";
  const isInspector = currentRole === "MINE_INSPECTOR" || currentRole === "mine_inspector" || currentRole === "inspector";

  const tabs = [
    { id: "dashboard", label: "Overview", icon: Layers },
    { id: "mines", label: isManager || isInspector ? "My Mine Site" : "Mines & Sites", icon: Building2 },
    { id: "regulations", label: "Rulebook & Norms", icon: FileText },
    { id: "inspections", label: "Audits & Inspections", icon: CheckCircle2 },
    { id: "violations", label: "Violations & CAPA", icon: AlertTriangle, badge: alertCount },
    { id: "telemetry", label: "Live Telemetry", icon: Radio, pulse: true },
    { id: "reports", label: "Reports", icon: FileSpreadsheet },
  ];

  // Admin-exclusive User Management tab
  if (isAdmin) {
    tabs.push({ id: "users", label: "User Management", icon: Users });
  }

  // System Health Diagnostics tab
  tabs.push({ id: "health", label: "System Health", icon: Activity });

  const roleDisplay = isAdmin
    ? "Admin"
    : isManager
    ? "Mine Manager"
    : "Mine Inspector";

  const userName = currentUser?.name || (isAdmin ? "Arjun Sharma" : isManager ? "Rohit Verma" : "Vikram Singh");
  const userEmail = currentUser?.email || "";
  const employeeId = currentUser?.employeeId || (isAdmin ? "ADM001" : isManager ? "MGR001" : "INS001");
  const userOrg = currentUser?.organization || "Coal India Ltd / DGMS";
  const assignedMine = currentUser?.assignedMine;

  const getInitials = (name) => {
    if (!name) return "CG";
    const parts = name.trim().split(" ");
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <header className="sticky top-0 z-30 shadow-xs">
      {/* Tier 1: White Brand & Profile Navbar */}
      <div className="border-b border-[#D8E1ED] bg-white text-[#17233B]">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          {/* Brand */}
          <div
            className="flex items-center space-x-3 cursor-pointer select-none"
            onClick={() => setActiveTab("dashboard")}
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F59E0B] text-[#14213D] shadow-xs font-bold transition hover:bg-amber-400">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-extrabold tracking-wider text-[#14213D] block leading-tight">
                COALGUARD
              </span>
              <p className="text-[11px] text-[#64748B] leading-tight mt-0.5 font-medium">
                Smart Compliance &amp; Governance Platform
              </p>
            </div>
          </div>

          {/* Right side: official credentials & profile menu */}
          <div className="flex items-center space-x-3">
            {/* Assigned Mine / Scope Badge */}
            <div className="hidden sm:flex items-center space-x-2 rounded-lg border border-[#D8E1ED] bg-white px-3 py-1.5 text-xs shadow-2xs">
              <Building2 className="h-3.5 w-3.5 text-[#F59E0B]" />
              <div className="text-left">
                {isAdmin ? (
                  <span className="text-[#14213D] font-semibold text-[11px]">National (All 5 Mines)</span>
                ) : assignedMine ? (
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-amber-800 font-mono text-[11px]">{assignedMine.code}</span>
                    <span className="text-[#14213D] text-[11px] truncate max-w-[140px] font-medium">{assignedMine.name}</span>
                  </div>
                ) : (
                  <span className="text-[#64748B] text-[11px]">Unassigned Site</span>
                )}
              </div>
            </div>

            {/* User Profile Menu */}
            <div className="relative">
              <button
                onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                className="flex items-center space-x-2 rounded-lg border border-[#D8E1ED] bg-white pl-1.5 pr-2.5 py-1 text-xs hover:border-[#1E3A5F]/40 hover:bg-[#EAF0F8] transition cursor-pointer shadow-2xs"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded bg-[#F59E0B] text-[#14213D] font-bold text-[11px] shadow-2xs">
                  {getInitials(userName)}
                </div>
                <div className="text-left hidden md:block">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-[#14213D] text-[11px] leading-tight truncate max-w-[120px]">
                      {userName}
                    </span>
                    <span className="font-mono text-[10px] text-amber-800 font-bold">[{employeeId}]</span>
                  </div>
                  <span className="block text-[10px] text-[#64748B] leading-tight">
                    {roleDisplay}
                  </span>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
              </button>

              {/* Profile Dropdown */}
              {isProfileMenuOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl border border-[#D8E1ED] bg-white p-3.5 shadow-xl z-50 text-xs">
                  <div className="border-b border-[#D8E1ED] pb-3">
                    <div className="flex items-center space-x-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F59E0B] text-[#14213D] font-bold text-xs shadow-2xs">
                        {getInitials(userName)}
                      </div>
                      <div className="overflow-hidden">
                        <div className="flex items-center gap-1.5">
                          <h4 className="font-semibold text-[#14213D] truncate text-xs">{userName}</h4>
                        </div>
                        <p className="text-[11px] text-[#64748B] truncate">{userEmail}</p>
                        <span className="font-mono text-[10px] text-amber-800 font-bold">ID: {employeeId}</span>
                      </div>
                    </div>

                    <div className="mt-2.5 rounded-lg bg-[#EAF0F8] p-2.5 text-[11px] text-[#17233B] border border-[#D8E1ED] space-y-1">
                      <div>
                        <span className="text-[#64748B] block text-[10px]">Statutory Organization</span>
                        <strong className="text-[#14213D] font-medium truncate block">{userOrg}</strong>
                      </div>
                      <div>
                        <span className="text-[#64748B] block text-[10px]">Assigned Coal Mine</span>
                        <strong className="text-amber-800 font-medium truncate block">
                          {isAdmin ? "Global Oversight (All Mines)" : assignedMine ? `${assignedMine.code} - ${assignedMine.name}` : "None Assigned"}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div className="py-2 space-y-1">
                    <div className="flex items-center justify-between px-2 py-1 text-[#17233B]">
                      <span className="text-[#64748B]">Role Access:</span>
                      <span className="rounded bg-[#FFF2D6] px-2 py-0.5 font-bold text-amber-800 text-[11px] border border-[#F59E0B]/40">
                        {roleDisplay}
                      </span>
                    </div>
                  </div>

                  <div className="border-t border-[#D8E1ED] pt-2">
                    <button
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        if (onLogout) onLogout();
                      }}
                      className="flex w-full items-center space-x-2 rounded-lg px-2 py-1.5 text-rose-600 hover:bg-rose-50 transition cursor-pointer font-medium"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Tier 2: Light Blue-Grey Navigation Row */}
      <div className="border-b border-[#D8E1ED] bg-[#EAF0F8]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <nav className="flex space-x-1.5 overflow-x-auto py-2 text-xs no-scrollbar">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center space-x-2 whitespace-nowrap rounded-lg px-3 py-2 text-xs transition cursor-pointer relative ${
                    isActive
                      ? "bg-[#14213D] text-white font-bold border border-[#14213D] shadow-xs after:absolute after:bottom-0 after:left-3 after:right-3 after:h-0.5 after:bg-[#F59E0B] after:rounded-full"
                      : "text-[#1E3A5F] hover:bg-white hover:text-[#14213D] hover:border-[#D8E1ED] border border-transparent font-medium"
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 ${
                      isActive ? "text-[#F59E0B]" : "text-[#1E3A5F]/70"
                    } ${tab.pulse && isActive ? "animate-pulse" : ""}`}
                  />
                  <span>{tab.label}</span>
                  {tab.badge ? (
                    <span className={`ml-1 rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                      isActive
                        ? "bg-rose-500 text-white"
                        : "bg-rose-100 text-rose-700 border border-rose-300"
                    }`}>
                      {tab.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </header>
  );
}
