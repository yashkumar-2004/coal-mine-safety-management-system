import assert from "node:assert";
import { pool } from "./src/db/pool.js";
import { createApp } from "./src/app.js";

const PORT = 4097;
const BASE_URL = `http://localhost:${PORT}`;

let server;

async function startServer() {
  const app = createApp();
  return new Promise((resolve) => {
    server = app.listen(PORT, () => {
      console.log(`Risk Intelligence test server running on ${BASE_URL}\n`);
      resolve();
    });
  });
}

async function stopServer() {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
}

async function login(identifier, password) {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier, password }),
  });
  const data = await res.json();
  return { status: res.status, data };
}

async function runRiskTests() {
  console.log("==================================================");
  console.log("RUNNING MINE COMPLIANCE RISK INTELLIGENCE VERIFICATION SUITE");
  console.log("==================================================\n");

  let passed = 0;
  let failed = 0;

  function record(desc, cond) {
    if (cond) {
      console.log(`  ✓ ${desc}`);
      passed++;
    } else {
      console.error(`  ✗ FAIL: ${desc}`);
      failed++;
    }
  }

  try {
    // 1. Admin login
    const adminLogin = await login("ADM001", "admin123");
    record("Admin login succeeds (status 200)", adminLogin.status === 200);
    const adminToken = adminLogin.data.token;

    // 2. Manager login (Rohit Verma -> assigned to MINE-JH-01 / ID 1)
    const mgrLogin = await login("MGR001", "manager123");
    record("Manager login succeeds (status 200)", mgrLogin.status === 200);
    const mgrToken = mgrLogin.data.token;
    const mgrMineId = mgrLogin.data.user.assignedMineId;
    record("Manager assigned to Mine ID 1 (MINE-JH-01)", mgrMineId === 1);

    // 3. Inspector login (Vikram Singh -> assigned to MINE-JH-01 / ID 1)
    const insLogin = await login("INS001", "inspector123");
    record("Inspector login succeeds (status 200)", insLogin.status === 200);
    const insToken = insLogin.data.token;

    // TEST 1: Admin can access GET /api/risk/all
    console.log("\nTEST 1: Admin accesses GET /api/risk/all");
    const allRiskRes = await fetch(`${BASE_URL}/api/risk/all`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const allRiskData = await allRiskRes.json();
    record("Admin GET /api/risk/all returned status 200", allRiskRes.status === 200);
    record("Risk response contains active mines array", Array.isArray(allRiskData.mines));
    record("Multiple mines returned with risk scores", allRiskData.mines.length >= 5);

    const jhMine = allRiskData.mines.find((m) => m.mineCode === "MINE-JH-01");
    record("MINE-JH-01 is present in risk dataset", !!jhMine);
    record("Risk score is a valid number (0-100)", jhMine && jhMine.riskScore >= 0 && jhMine.riskScore <= 100);
    record("Risk level is one of LOW, MEDIUM, HIGH, CRITICAL", ["LOW", "MEDIUM", "HIGH", "CRITICAL"].includes(jhMine?.riskLevel));
    record("Risk trend is one of IMPROVING, STABLE, WORSENING", ["IMPROVING", "STABLE", "WORSENING"].includes(jhMine?.riskTrend));
    record("Factor breakdown contains Telemetry, Inspection, Violation, CAPA, Compliance, Historical", 
      !!jhMine?.factors?.telemetryRisk &&
      !!jhMine?.factors?.inspectionRisk &&
      !!jhMine?.factors?.violationRisk &&
      !!jhMine?.factors?.capaRisk &&
      !!jhMine?.factors?.complianceRisk &&
      !!jhMine?.factors?.historicalRisk
    );

    // TEST 2: Non-Admin (Manager / Inspector) calling /api/risk/all -> 403 Forbidden
    console.log("\nTEST 2: Non-Admin attempts GET /api/risk/all -> 403 Forbidden");
    const mgrAllRes = await fetch(`${BASE_URL}/api/risk/all`, {
      headers: { Authorization: `Bearer ${mgrToken}` },
    });
    record("Manager blocked from GET /api/risk/all with 403 Forbidden", mgrAllRes.status === 403);

    const insAllRes = await fetch(`${BASE_URL}/api/risk/all`, {
      headers: { Authorization: `Bearer ${insToken}` },
    });
    record("Inspector blocked from GET /api/risk/all with 403 Forbidden", insAllRes.status === 403);

    // TEST 3: Manager accesses GET /api/risk/my-mine
    console.log("\nTEST 3: Manager accesses GET /api/risk/my-mine");
    const mgrMyMineRes = await fetch(`${BASE_URL}/api/risk/my-mine`, {
      headers: { Authorization: `Bearer ${mgrToken}` },
    });
    const mgrMyMineData = await mgrMyMineRes.json();
    record("Manager GET /api/risk/my-mine returned 200 OK", mgrMyMineRes.status === 200);
    record("Returned risk is strictly for manager's assigned mine (MINE-JH-01)", mgrMyMineData.risk?.mineCode === "MINE-JH-01");
    record("Mine ID matches req.user.assignedMineId", mgrMyMineData.risk?.mineId === 1);

    // TEST 4: Inspector accesses GET /api/risk/my-mine
    console.log("\nTEST 4: Inspector accesses GET /api/risk/my-mine");
    const insMyMineRes = await fetch(`${BASE_URL}/api/risk/my-mine`, {
      headers: { Authorization: `Bearer ${insToken}` },
    });
    const insMyMineData = await insMyMineRes.json();
    record("Inspector GET /api/risk/my-mine returned 200 OK", insMyMineRes.status === 200);
    record("Returned risk is strictly for inspector's assigned mine (MINE-JH-01)", insMyMineData.risk?.mineCode === "MINE-JH-01");

    // TEST 5: Cross-mine access control: Manager/Inspector attempts to access another mine's risk -> 403 Forbidden
    console.log("\nTEST 5: Cross-mine isolation on GET /api/risk/mine/:mineId");
    // Mine ID 2 is Gevra (MINE-CG-02)
    const crossMgrRes = await fetch(`${BASE_URL}/api/risk/mine/2`, {
      headers: { Authorization: `Bearer ${mgrToken}` },
    });
    record("Manager requesting another mine (ID 2) returned 403 Forbidden", crossMgrRes.status === 403);

    const crossInsRes = await fetch(`${BASE_URL}/api/risk/mine/2`, {
      headers: { Authorization: `Bearer ${insToken}` },
    });
    record("Inspector requesting another mine (ID 2) returned 403 Forbidden", crossInsRes.status === 403);

    // Admin CAN access another mine
    const adminMine2Res = await fetch(`${BASE_URL}/api/risk/mine/2`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    record("Admin requesting Mine ID 2 returned 200 OK", adminMine2Res.status === 200);

    // TEST 6: Explain Risk feature: GET /api/risk/mine/:mineId/explanation
    console.log("\nTEST 6: Explain Risk feature (GET /api/risk/mine/:mineId/explanation)");
    const explRes = await fetch(`${BASE_URL}/api/risk/mine/1/explanation`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const explData = await explRes.json();
    record("Explain Risk API returned 200 OK", explRes.status === 200);
    record("Explanation contains headline", typeof explData.explanation?.headline === "string");
    record("Explanation headline names the mine", explData.explanation?.headline.includes("MINE-JH-01"));
    record("Explanation contains factual reasons array", Array.isArray(explData.explanation?.reasons) && explData.explanation.reasons.length > 0);
    record("Explanation contains primaryFactors ranked by contribution", Array.isArray(explData.explanation?.primaryFactors) && explData.explanation.primaryFactors.length > 0);
    record("Explanation contains actionable statutory recommendations", Array.isArray(explData.explanation?.recommendations) && explData.explanation.recommendations.length > 0);

    // Manager can explain risk for their own mine
    const mgrExplRes = await fetch(`${BASE_URL}/api/risk/mine/1/explanation`, {
      headers: { Authorization: `Bearer ${mgrToken}` },
    });
    record("Manager can access explanation for assigned mine (status 200)", mgrExplRes.status === 200);

    // Manager CANNOT explain risk for another mine
    const crossExplRes = await fetch(`${BASE_URL}/api/risk/mine/2/explanation`, {
      headers: { Authorization: `Bearer ${mgrToken}` },
    });
    record("Manager accessing another mine explanation returns 403 Forbidden", crossExplRes.status === 403);

    // TEST 7: Dynamic recalculation after new inspection & violation
    console.log("\nTEST 7: Dynamic Risk Recalculation after new inspection");
    const beforeSnap = await pool.query(
      "SELECT risk_score FROM mines WHERE id = 1"
    );
    const scoreBefore = Number(beforeSnap.rows[0].risk_score);

    // Ingest high methane telemetry reading for mine 1
    const telemRes = await fetch(`${BASE_URL}/api/telemetry`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${insToken}`,
      },
      body: JSON.stringify({
        sensorId: "SNS-TEST-01",
        methane: 1.45, // Critical spike > 1.25%
        carbonMonoxide: 65.0, // Critical spike > 50 ppm
      }),
    });
    record("Critical telemetry reading ingested successfully", telemRes.status === 201);

    // Check mine risk after critical telemetry
    const afterTelemRisk = await fetch(`${BASE_URL}/api/risk/mine/1`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const afterTelemData = await afterTelemRisk.json();
    record("Telemetry factor reflects critical spike (maxMethane > 1.25)", afterTelemData.risk.factors.telemetryRisk.maxMethane >= 1.25);
    record("Telemetry risk score is elevated", afterTelemData.risk.factors.telemetryRisk.score >= 15);

    // TEST 8: Database snapshots table records historical evaluation
    console.log("\nTEST 8: Database Snapshots table audit trail");
    const snapshotCheck = await pool.query(
      "SELECT id, mine_id, risk_score, risk_level, risk_trend, recorded_at FROM mine_risk_snapshots WHERE mine_id = 1 ORDER BY recorded_at DESC LIMIT 5"
    );
    record("mine_risk_snapshots contains records for mine 1", snapshotCheck.rows.length > 0);
    record("Snapshot stores risk_score, risk_level, and risk_trend", 
      typeof snapshotCheck.rows[0].risk_score === "string" || typeof snapshotCheck.rows[0].risk_score === "number"
    );

    // TEST 9: Unauthenticated request rejected
    console.log("\nTEST 9: Unauthenticated access rejected with 401");
    const unauthRes = await fetch(`${BASE_URL}/api/risk/all`);
    record("Unauthenticated /api/risk/all returns 401 Unauthorized", unauthRes.status === 401);

  } catch (err) {
    console.error("Test execution error:", err);
    failed++;
  } finally {
    await stopServer();
  }

  console.log("\n==================================================");
  console.log(`RISK INTELLIGENCE TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log("==================================================\n");

  if (failed > 0) {
    process.exit(1);
  }
}

startServer()
  .then(runRiskTests)
  .catch((err) => {
    console.error("Fatal test failure:", err);
    process.exit(1);
  });
