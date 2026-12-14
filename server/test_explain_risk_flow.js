import { pool } from "./src/db/pool.js";
import { createApp } from "./src/app.js";

const PORT = 4093;
const BASE_URL = `http://localhost:${PORT}`;

let server;

async function startServer() {
  const app = createApp();
  return new Promise((resolve) => {
    server = app.listen(PORT, () => {
      console.log(`Explain Risk Verification Server running on ${BASE_URL}\n`);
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

async function fetchExplanation(mineId, token) {
  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${BASE_URL}/api/risk/mine/${mineId}/explanation`, {
    headers,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function runExplainRiskTests() {
  console.log("==================================================");
  console.log("RUNNING 'EXPLAIN WHY THIS MINE IS AT RISK' VERIFICATION SUITE");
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
    // 1. Auth Setup
    const adminRes = await login("ADM001", "admin123");
    record("Admin login succeeds", adminRes.status === 200 && !!adminRes.data.token);
    const adminToken = adminRes.data.token;

    const mgrRes = await login("MGR001", "manager123");
    record("Manager login succeeds (assigned to Mine 1)", mgrRes.status === 200 && !!mgrRes.data.token);
    const mgrToken = mgrRes.data.token;

    const inspRes = await login("INS001", "inspector123");
    record("Inspector login succeeds (assigned to Mine 1)", inspRes.status === 200 && !!inspRes.data.token);
    const inspToken = inspRes.data.token;

    console.log("\n--- TEST 1: Mine 1 (Jharia Deep Seam Colliery) ---");
    const jhariaRes = await fetchExplanation(1, adminToken);
    record("Jharia explanation returns HTTP 200", jhariaRes.status === 200);
    const jharia = jhariaRes.data;
    record("Mine ID matches 1", jharia.mineId === 1);
    record("Mine code matches MINE-JH-01", jharia.mineCode === "MINE-JH-01");
    record("Mine name contains Jharia", jharia.mineName.includes("Jharia"));
    record("Risk score is present (0-100)", typeof jharia.riskScore === "number" && jharia.riskScore >= 0 && jharia.riskScore <= 100);
    record("Risk level is valid string", ["LOW", "MEDIUM", "HIGH", "CRITICAL"].includes(jharia.riskLevel));
    record("Headline is formatted properly", jharia.headline.includes("MINE-JH-01") || jharia.headline.includes("Jharia"));
    record("Summary is non-empty string", typeof jharia.summary === "string" && jharia.summary.length > 10);
    record("Reasons array is non-empty", Array.isArray(jharia.reasons) && jharia.reasons.length > 0);
    record("Primary risk factors array is present", Array.isArray(jharia.primaryRiskFactors) && jharia.primaryRiskFactors.length >= 3);
    record("Primary factors ranked drivers present", Array.isArray(jharia.primaryFactors) && jharia.primaryFactors.length > 0);
    record("Statutory recommendations present", Array.isArray(jharia.recommendations) && jharia.recommendations.length > 0);

    // Verify Jharia real DB facts
    const violationsInDb = await pool.query(
      "SELECT count(*) FROM violations WHERE mine_id = 1 AND UPPER(status) NOT IN ('RESOLVED', 'CLOSED')"
    );
    const expectedViolations = parseInt(violationsInDb.rows[0].count, 10);
    const openViolationsFactor = jharia.primaryRiskFactors.find((f) => f.factor === "Open Violations");
    record(
      `Open Violations factor (${openViolationsFactor?.value}) matches DB count (${expectedViolations})`,
      openViolationsFactor && openViolationsFactor.value === expectedViolations
    );

    console.log("\n--- TEST 2: Mine 41 (Kusmunda Mega Opencast Project) ---");
    const kusmundaRes = await fetchExplanation(41, adminToken);
    record("Kusmunda explanation returns HTTP 200", kusmundaRes.status === 200);
    const kusmunda = kusmundaRes.data;
    record("Mine ID matches 41", kusmunda.mineId === 41);
    record("Mine code matches MINE-MH-06", kusmunda.mineCode === "MINE-MH-06");
    record("Mine name contains Kusmunda", kusmunda.mineName.includes("Kusmunda"));
    record("Kusmunda data is distinct from Jharia", kusmunda.mineId !== jharia.mineId && kusmunda.mineCode !== jharia.mineCode);
    record("Kusmunda reasons array is populated", Array.isArray(kusmunda.reasons) && kusmunda.reasons.length > 0);
    record("Kusmunda primaryRiskFactors is populated", Array.isArray(kusmunda.primaryRiskFactors) && kusmunda.primaryRiskFactors.length > 0);

    console.log("\n--- TEST 3: Mine 2 (Gevra Mega Opencast Project) ---");
    const gevraRes = await fetchExplanation(2, adminToken);
    record("Gevra explanation returns HTTP 200", gevraRes.status === 200);
    const gevra = gevraRes.data;
    record("Mine ID matches 2", gevra.mineId === 2);
    record("Mine code matches MINE-CG-02", gevra.mineCode === "MINE-CG-02");
    record("Mine name contains Gevra", gevra.mineName.includes("Gevra"));
    record("Gevra data is distinct from Jharia and Kusmunda", gevra.mineId !== jharia.mineId && gevra.mineId !== kusmunda.mineId);

    console.log("\n--- TEST 4: Role-Based Access Control (RBAC) Isolation ---");
    // Manager assigned to Mine 1:
    const mgrOwn = await fetchExplanation(1, mgrToken);
    record("Mine Manager can access assigned Mine 1 (HTTP 200)", mgrOwn.status === 200);
    const mgrCross41 = await fetchExplanation(41, mgrToken);
    record("Mine Manager access to Mine 41 is BLOCKED (HTTP 403 Forbidden)", mgrCross41.status === 403);
    const mgrCross2 = await fetchExplanation(2, mgrToken);
    record("Mine Manager access to Mine 2 is BLOCKED (HTTP 403 Forbidden)", mgrCross2.status === 403);

    // Inspector assigned to Mine 1:
    const inspOwn = await fetchExplanation(1, inspToken);
    record("Mine Inspector can access assigned Mine 1 (HTTP 200)", inspOwn.status === 200);
    const inspCross41 = await fetchExplanation(41, inspToken);
    record("Mine Inspector access to Mine 41 is BLOCKED (HTTP 403 Forbidden)", inspCross41.status === 403);
    const inspCross2 = await fetchExplanation(2, inspToken);
    record("Mine Inspector access to Mine 2 is BLOCKED (HTTP 403 Forbidden)", inspCross2.status === 403);

    console.log("\n--- TEST 5: Error Handling (Authentication & Missing Mine) ---");
    const unauth = await fetchExplanation(1, null);
    record("Unauthenticated request returns HTTP 401 Unauthorized", unauth.status === 401);

    const nonExistent = await fetchExplanation(999999, adminToken);
    record("Non-existent mine returns HTTP 404 Not Found", nonExistent.status === 404);

  } catch (err) {
    console.error("Test execution threw error:", err);
    failed++;
  } finally {
    console.log("\n==================================================");
    console.log(`TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
    console.log("==================================================");
    await stopServer();
    process.exit(failed > 0 ? 1 : 0);
  }
}

startServer().then(runExplainRiskTests);
