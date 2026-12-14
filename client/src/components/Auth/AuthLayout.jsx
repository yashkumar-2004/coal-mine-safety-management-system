import { Activity, CheckCircle2, Flame, ShieldCheck } from "../Icons.jsx";

export function AuthLayout({ children }) {
  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F3F6FA] text-[#17233B] font-sans selection:bg-[#F59E0B] selection:text-white">
      {/* Left Branding Area (Desktop) - Premium Navy Hero Section */}
      <div className="relative hidden lg:flex lg:w-1/2 flex-col justify-between p-12 bg-gradient-to-br from-[#14213D] via-[#1E3A5F] to-[#14213D] text-white border-r border-[#1E3A5F]/50 overflow-hidden shadow-2xl">
        {/* Subtle atmospheric glow */}
        <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] rounded-full bg-[#F59E0B]/10 blur-[130px] pointer-events-none" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[450px] h-[450px] rounded-full bg-[#1E3A5F]/40 blur-[120px] pointer-events-none" />

        {/* Top Brand Logo */}
        <div className="relative z-10 flex items-center space-x-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F59E0B] text-[#14213D] shadow-lg shadow-[#F59E0B]/25 font-black">
            <Flame className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xl font-extrabold tracking-tight text-white">COALGUARD</span>
              <span className="rounded bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-[#F59E0B] border border-[#F59E0B]/30 backdrop-blur-xs">
                AI Smart Governance
              </span>
            </div>
            <p className="text-xs text-slate-300 font-medium">DGMS &amp; MoEFCC Compliance Monitoring Platform</p>
          </div>
        </div>

        {/* Center Content / Value Proposition */}
        <div className="relative z-10 my-auto py-12 max-w-lg">
          <div className="inline-flex items-center space-x-2 rounded-full border border-white/20 bg-white/10 backdrop-blur-xs px-3.5 py-1 text-xs text-white shadow-xs mb-6">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-medium text-slate-100">National Coal Governance Network Active</span>
          </div>

          <h1 className="text-4xl font-black tracking-tight text-white sm:text-5xl leading-tight">
            Smart Compliance. <br />
            <span className="text-[#F59E0B]">
              Safer Mines.
            </span>
          </h1>

          <p className="mt-4 text-sm text-slate-200 leading-relaxed font-normal">
            Centralized digital statutory oversight for Indian coalfields. Streamline shift safety audits,
            track hazardous gas telemetry in real time, and automate Corrective &amp; Preventive Actions (CAPA) under CMR 2017 &amp; MoEFCC norms.
          </p>

          {/* Key Feature Badges */}
          <div className="mt-8 space-y-3">
            <div className="flex items-center space-x-3 rounded-xl border border-white/15 bg-white/10 backdrop-blur-xs p-3.5 shadow-xs transition hover:bg-white/15">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div className="text-xs">
                <span className="font-bold text-white block">DGMS Statutory Compliance</span>
                <span className="text-slate-300">Digital field checklists, strata monitoring &amp; penalty reduction</span>
              </div>
            </div>

            <div className="flex items-center space-x-3 rounded-xl border border-white/15 bg-white/10 backdrop-blur-xs p-3.5 shadow-xs transition hover:bg-white/15">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F59E0B]/20 text-[#F59E0B] border border-[#F59E0B]/30">
                <Activity className="h-4 w-4" />
              </div>
              <div className="text-xs">
                <span className="font-bold text-white block">Continuous Sensor Telemetry</span>
                <span className="text-slate-300">Live Methane (CH4), Carbon Monoxide, particulate dust &amp; pH monitoring</span>
              </div>
            </div>

            <div className="flex items-center space-x-3 rounded-xl border border-white/15 bg-white/10 backdrop-blur-xs p-3.5 shadow-xs transition hover:bg-white/15">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-500/20 text-blue-300 border border-blue-400/30">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <div className="text-xs">
                <span className="font-bold text-white block">Unified CAPA Lifecycle</span>
                <span className="text-slate-300">Automated violation logging, root-cause assignment &amp; resolution audits</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Footer */}
        <div className="relative z-10 border-t border-white/15 pt-4 text-xs text-slate-300 flex justify-between items-center">
          <span>&copy; {new Date().getFullYear()} Ministry of Coal • DGMS Approved</span>
          <span className="font-mono text-[11px] text-slate-400">v1.0.0 Enterprise</span>
        </div>
      </div>

      {/* Right Form Container (Mobile & Desktop) */}
      <div className="flex-1 flex flex-col justify-center items-center p-6 sm:p-12 lg:p-16 bg-[#F3F6FA] relative overflow-y-auto">
        {/* Mobile Header Logo */}
        <div className="lg:hidden flex items-center space-x-3 mb-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F59E0B] text-[#14213D] font-black shadow-xs">
            <Flame className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-lg font-bold text-[#14213D]">COALGUARD</span>
              <span className="rounded bg-[#FFF2D6] px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 border border-[#F59E0B]/40">
                AI Smart Governance
              </span>
            </div>
            <p className="text-[11px] text-[#64748B]">DGMS &amp; MoEFCC Compliance Platform</p>
          </div>
        </div>

        {/* Auth Form Card */}
        <div className="w-full max-w-md">
          {children}
        </div>
      </div>
    </div>
  );
}
