import { useCallback, useEffect, useRef, useState } from "react";
import { AdminUserManagementView } from "./components/AdminUserManagementView.jsx";
import { AuthContainer } from "./components/Auth/AuthContainer.jsx";
import { DashboardView } from "./components/DashboardView.jsx";
import { HealthModal } from "./components/HealthModal.jsx";
import { InspectionsView } from "./components/InspectionsView.jsx";
import { MinesView } from "./components/MinesView.jsx";
import { Navbar } from "./components/Navbar.jsx";
import { RegulationsView } from "./components/RegulationsView.jsx";
import { ReportsView } from "./components/ReportsView.jsx";
import { TelemetryView } from "./components/TelemetryView.jsx";
import { ViolationsView } from "./components/ViolationsView.jsx";


import {
  getAllMinesRisk,
  getMyMineRisk,


  getCurrentUser,
  getDashboardAnalytics,
  getHealth,
  getInspections,
  getMines,
  getRegulations,
  getTelemetry,
  getViolations,
  logoutUser,
  simulateTelemetry,
} from "./lib/api.js";


// Standard statutory roles
function normalizeRole(role) {
  if (!role) return "MINE_INSPECTOR";
  const upper = String(role).toUpperCase();
  if (upper.includes("ADMIN")) return "ADMIN";
  if (upper.includes("MANAGER")) return "MINE_MANAGER";
  return "MINE_INSPECTOR";
}

function getInitialUser() {
  try {
    const token = localStorage.getItem("coal_token");
    const stored = localStorage.getItem("coal_auth_user");
    if (token && stored) {
      return JSON.parse(stored);
    }
    if (stored && !token) {
      localStorage.removeItem("coal_auth_user");
    }
  } catch (err) {
    console.error("Failed to parse stored auth user:", err);
  }
  return null;
}

function App() {
  // Auth state
  const [currentUser, setCurrentUser] = useState(getInitialUser);

  // Active tab & role states
  const [activeTab, setActiveTab] = useState("dashboard");
  const [currentRole, setCurrentRole] = useState(() =>
    normalizeRole(currentUser?.role)
  );

  // Admin drill-down state
  const [selectedDrillDownMineId, setSelectedDrillDownMineId] = useState("ALL");

  // Modal triggers for quick actions from Dashboard
  const [isConductInspectionModalOpen, setIsConductInspectionModalOpen] = useState(false);
  const [isManualIngestModalOpen, setIsManualIngestModalOpen] = useState(false);
  const [isRecordFindingModalOpen, setIsRecordFindingModalOpen] = useState(false);

  // Error state for API connectivity
  const [error, setError] = useState(null);
  const [analyticsError, setAnalyticsError] = useState(null);
  const [healthData, setHealthData] = useState(null);
  const [isCheckingHealth, setIsCheckingHealth] = useState(false);

  // Domain data states
  const [analytics, setAnalytics] = useState(null);
  const [mines, setMines] = useState([]);
  const [regulations, setRegulations] = useState([]);
  const [inspections, setInspections] = useState([]);
  const [violations, setViolations] = useState([]);
  const [telemetry, setTelemetry] = useState([]);
  const [allMinesRisk, setAllMinesRisk] = useState([]);
  const [myMineRisk, setMyMineRisk] = useState(null);
  const [isSimulating, setIsSimulating] = useState(false);

  // Scoped user access helpers
  const isAdmin = currentRole === "ADMIN";
  const isMineManager = currentRole === "MINE_MANAGER";
  const isMineInspector = currentRole === "MINE_INSPECTOR";
  const isScopedUser = isMineManager || isMineInspector;

  const assignedMineId = currentUser?.assignedMineId || currentUser?.assignedMine?.id || null;
  const assignedMine =
    currentUser?.assignedMine ||
    (assignedMineId ? mines.find((m) => m.id === assignedMineId) : null);

  // Check backend API connectivity
  const checkHealth = useCallback(async () => {
    setIsCheckingHealth(true);
    try {
      const data = await getHealth();
      setHealthData(data);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsCheckingHealth(false);
    }
  }, []);

  // Logout action handler (declared before loadAllData/useEffect to avoid TDZ ReferenceError)
  const handleLogout = useCallback(() => {
    logoutUser().catch(() => {});
    setCurrentUser(null);
    setAnalytics(null);
    setAnalyticsError(null);
    setMines([]);
    setRegulations([]);
    setInspections([]);
    setViolations([]);
    setTelemetry([]);
    setAllMinesRisk([]);
    setMyMineRisk(null);
    try {
      localStorage.removeItem("coal_auth_user");
      localStorage.removeItem("coal_token");
    } catch (err) {
      console.error("Error clearing auth state:", err);
    }
  }, []);

  // Fetch all domain data
  const loadAllData = useCallback(async (drillDownMineId = selectedDrillDownMineId) => {
    try {
      const analyticsParams = {};
      if (isScopedUser && assignedMineId) {
        analyticsParams.mine_id = assignedMineId;
      } else if (drillDownMineId && drillDownMineId !== "ALL") {
        analyticsParams.mine_id = drillDownMineId;
      }

      let analyticsFetchError = null;
      const promises = [
        getDashboardAnalytics(analyticsParams).catch((err) => {
          analyticsFetchError = err;
          return null;
        }),
        getMines().catch(() => ({ mines: [] })),
        getRegulations().catch(() => ({ regulations: [] })),
        getInspections().catch(() => ({ inspections: [] })),
        getViolations().catch(() => ({ violations: [] })),
        getTelemetry().catch(() => ({ telemetry: [] })),
      ];

      if (isAdmin) {
        promises.push(getAllMinesRisk().catch(() => null));
      } else if (isScopedUser && assignedMineId) {
        promises.push(getMyMineRisk().catch(() => null));
      }

      const [analyticsData, minesData, regsData, inspsData, violsData, teleData, riskRes] =
        await Promise.all(promises);

      if (analyticsFetchError) {
        if (analyticsFetchError.status === 401) {
          handleLogout();
          return;
        }
        setAnalyticsError(analyticsFetchError.message || "Failed to load governance analytics");
      } else if (analyticsData) {
        setAnalyticsError(null);
        setAnalytics(analyticsData);
      }
      if (minesData?.mines) setMines(minesData.mines);
      if (regsData?.regulations) setRegulations(regsData.regulations);
      if (inspsData?.inspections) setInspections(inspsData.inspections);
      if (violsData?.violations) setViolations(violsData.violations);
      if (teleData?.telemetry) setTelemetry(teleData.telemetry);

      // Set Risk Intelligence data based on statutory role
      if (riskRes) {
        if (isAdmin && riskRes.mines) {
          setAllMinesRisk(riskRes.mines);
        } else if (isScopedUser && riskRes.risk) {
          setMyMineRisk(riskRes.risk);
        }
      }
    } catch (err) {
      console.error("Error loading platform data:", err);
    }
  }, [assignedMineId, handleLogout, isAdmin, isScopedUser, selectedDrillDownMineId]);


  // Keep a stable ref to loadAllData for polling
  const loadAllDataRef = useRef(loadAllData);
  useEffect(() => {
    loadAllDataRef.current = loadAllData;
  }, [loadAllData]);

  // Login action handler
  const handleLogin = useCallback((userData) => {
    setAnalyticsError(null);
    setCurrentUser(userData);
    setCurrentRole(normalizeRole(userData.role));
    try {
      localStorage.setItem("coal_auth_user", JSON.stringify(userData));
      if (userData.token) {
        localStorage.setItem("coal_token", userData.token);
      }
    } catch (err) {
      console.error("Error saving auth state:", err);
    }
    loadAllData();
  }, [loadAllData]);

  // Verify and refresh current user profile on mount
  useEffect(() => {
    let cancelled = false;
    const token = localStorage.getItem("coal_token");

    if (token) {
      getCurrentUser()
        .then((res) => {
          if (!cancelled && res?.user) {
            setCurrentUser(res.user);
            setCurrentRole(normalizeRole(res.user.role));
            localStorage.setItem("coal_auth_user", JSON.stringify(res.user));
          }
        })
        .catch((err) => {
          console.warn("Session expired or invalid token:", err.message);
          // Log out when token is rejected (401/403) or account is deactivated
          if (
            err.status === 401 ||
            err.status === 403 ||
            err.message?.includes("401") ||
            err.message?.includes("403") ||
            err.message?.toLowerCase().includes("expired") ||
            err.message?.toLowerCase().includes("invalid") ||
            err.message?.toLowerCase().includes("deactivated")
          ) {
            handleLogout();
          }
        });
    }

    return () => {
      cancelled = true;
    };
  }, [handleLogout]);

  // Initial data load on mount or role/user change
  useEffect(() => {
    let cancelled = false;

    async function init() {
      await checkHealth();

      if (!cancelled && currentUser) {
        await loadAllData();
      }
    }

    init();

    return () => {
      cancelled = true;
    };
  }, [checkHealth, currentUser, loadAllData]);

  // Real-time polling to keep sensor feeds & violations updated
  useEffect(() => {
    if (!currentUser) return;

    const interval = setInterval(() => {
      if (loadAllDataRef.current) {
        loadAllDataRef.current();
      }
    }, 6000);

    return () => clearInterval(interval);
  }, [currentUser]);

  // Handler for Admin drill-down change
  const handleDrillDown = async (mineId) => {
    setSelectedDrillDownMineId(mineId);
    await loadAllData(mineId);
  };

  // Handler for simulating sensor readings
  const handleSimulate = async () => {
    setIsSimulating(true);
    try {
      await simulateTelemetry();
      await loadAllData();
    } catch (err) {
      alert("Telemetry simulation failed: " + err.message);
    } finally {
      setIsSimulating(false);
    }
  };

  // If user is not authenticated, display Authentication flow
  if (!currentUser) {
    return <AuthContainer onLogin={handleLogin} />;
  }

  // Strictly enforce mine-scoped display for Mine Manager and Mine Inspector
  const displayedMines =
    isScopedUser && assignedMineId
      ? mines.filter((m) => m.id === assignedMineId)
      : mines;

  const displayedInspections =
    isScopedUser && assignedMineId
      ? inspections.filter((i) => i.mine_id === assignedMineId)
      : inspections;

  const displayedViolations =
    isScopedUser && assignedMineId
      ? violations.filter((v) => v.mine_id === assignedMineId)
      : violations;

  const displayedTelemetry =
    isScopedUser && assignedMineId
      ? telemetry.filter((t) => t.mine_id === assignedMineId)
      : telemetry;

  const criticalViolationsCount = displayedViolations.filter(
    (v) =>
      v.severity === "Critical" &&
      (v.status === "OPEN" || v.status === "CAPA_PENDING" || v.status === "UNDER_INVESTIGATION")
  ).length;

  return (
    <div className="min-h-screen bg-[#F3F6FA] text-[#17233B] flex flex-col font-sans">
      {/* Top Navigation */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        currentRole={currentRole}
        setCurrentRole={setCurrentRole}
        alertCount={criticalViolationsCount}
        currentUser={currentUser}
        onLogout={handleLogout}
      />

      {/* Main Container */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {/* Error notification banner if API connection fails */}
        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800 flex items-center justify-between">
            <div>
              <strong>API Offline:</strong> Could not connect to backend server ({error}). Ensure the server is running on port 4000.
            </div>
            <button
              onClick={checkHealth}
              className="rounded bg-red-100 px-2 py-1 font-semibold text-red-900 hover:bg-red-200 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Tab View Router */}
        {activeTab === "dashboard" && (
          <DashboardView
            analytics={analytics}
            analyticsError={analyticsError}
            onNavigate={setActiveTab}
            onSimulateTelemetry={handleSimulate}
            isSimulating={isSimulating}
            onRefresh={() => loadAllData()}
            currentRole={currentRole}
            assignedMine={assignedMine}
            assignedMineId={assignedMineId}
            allMines={mines}
            allMinesRisk={allMinesRisk}
            myMineRisk={myMineRisk}
            selectedDrillDownMineId={selectedDrillDownMineId}

            onDrillDown={handleDrillDown}
            onOpenConductInspection={() => {
              setActiveTab("inspections");
              setIsConductInspectionModalOpen(true);
            }}
            onOpenManualIngest={() => {
              setActiveTab("telemetry");
              setIsManualIngestModalOpen(true);
            }}
            onOpenRecordFinding={() => {
              setActiveTab("violations");
              setIsRecordFindingModalOpen(true);
            }}
          />
        )}

        {activeTab === "mines" && (
          <MinesView
            mines={displayedMines}
            allMines={mines}
            onRefresh={() => loadAllData()}
            currentRole={currentRole}
            assignedMine={assignedMine}
            assignedMineId={assignedMineId}
          />
        )}

        {activeTab === "regulations" && (
          <RegulationsView
            regulations={regulations}
            onRefresh={() => loadAllData()}
            currentRole={currentRole}
          />
        )}

        {activeTab === "inspections" && (
          <InspectionsView
            inspections={displayedInspections}
            mines={displayedMines}
            allMines={mines}
            onRefresh={() => loadAllData()}
            currentRole={currentRole}
            currentUser={currentUser}
            assignedMine={assignedMine}
            assignedMineId={assignedMineId}
            isConductModalOpen={isConductInspectionModalOpen}
            onCloseConductModal={() => setIsConductInspectionModalOpen(false)}
          />
        )}

        {activeTab === "violations" && (
          <ViolationsView
            violations={displayedViolations}
            mines={displayedMines}
            allMines={mines}
            regulations={regulations}
            onRefresh={() => loadAllData()}
            currentRole={currentRole}
            currentUser={currentUser}
            assignedMine={assignedMine}
            assignedMineId={assignedMineId}
            isAddModalOpen={isRecordFindingModalOpen}
            onCloseAddModal={() => setIsRecordFindingModalOpen(false)}
          />
        )}

        {activeTab === "telemetry" && (
          <TelemetryView
            telemetry={displayedTelemetry}
            mines={displayedMines}
            allMines={mines}
            onRefresh={() => loadAllData()}
            currentRole={currentRole}
            assignedMine={assignedMine}
            assignedMineId={assignedMineId}
            isIngestModalOpen={isManualIngestModalOpen}
            onCloseIngestModal={() => setIsManualIngestModalOpen(false)}
          />
        )}

        {activeTab === "reports" && (
          <ReportsView
            analytics={analytics}
            mines={displayedMines}
            violations={displayedViolations}
            currentRole={currentRole}
            assignedMine={assignedMine}
            assignedMineId={assignedMineId}
          />
        )}

        {activeTab === "users" && isAdmin && (
          <AdminUserManagementView
            allMines={mines}
            onUserUpdated={() => loadAllData()}
          />
        )}

        {activeTab === "health" && (
          <HealthModal
            health={healthData}
            error={error}
            onRefresh={checkHealth}
            isChecking={isCheckingHealth}
          />
        )}
      </main>

      {/* Platform Footer */}
      <footer className="border-t border-[#D8E1ED] bg-white py-4 text-center text-xs text-[#64748B] print:hidden">
        <div className="mx-auto max-w-7xl px-4 flex flex-col sm:flex-row justify-between items-center gap-2">
          <span>
            Coal Mine Smart Governance &amp; Compliance Monitoring Platform
          </span>
          <span className="text-[#64748B] text-xs">
            Directorate General of Mines Safety (DGMS) &amp; MoEFCC
          </span>
        </div>
      </footer>
    </div>
  );
}

export default App;
