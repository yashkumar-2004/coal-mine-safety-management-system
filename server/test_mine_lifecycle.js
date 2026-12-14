import http from "node:http";
import { createApp } from "./src/app.js";
import { pool } from "./src/db/pool.js";

const app = createApp();
const PORT = 4098;
const BASE_URL = `http://localhost:${PORT}`;

let server;

async function startServer() {
  return new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(PORT, () => {
      console.log(`Mine lifecycle test server running on ${BASE_URL}`);
      resolve();
    });
  });
}

async function stopServer() {
  return new Promise((resolve) => {
    server.close(() => {
      pool.end();
      resolve();
    });
  });
}

async function request(path, options = {}) {
  const url = `${BASE_URL}${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function runLifecycleTests() {
  await startServer();
  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✓ ${message}`);
      passed++;
    } else {
      console.error(`  ✗ FAIL: ${message}`);
      failed++;
    }
  }

  try {
    console.log("\n==================================================");
    console.log("RUNNING COALGUARD ADMIN MINE LIFECYCLE VERIFICATION");
    console.log("==================================================\n");

    // Clean up any test artifacts from prior runs
    await pool.query("DELETE FROM users WHERE UPPER(employee_id) IN ('MGR099', 'INS099')");
    await pool.query("DELETE FROM employee_registry WHERE UPPER(employee_id) IN ('MGR099', 'INS099')");
    await pool.query("DELETE FROM sensor_telemetry WHERE sensor_code = 'SNS-LC99-01'");
    await pool.query("DELETE FROM inspections WHERE inspection_number LIKE 'INS-LC99-%'");
    await pool.query("DELETE FROM violations WHERE title LIKE '%Lifecycle Test%'");
    await pool.query("DELETE FROM mines WHERE code = 'MINE-LC-99'");

    // 1. Admin login
    console.log("STEP 1: Admin logs in");
    const adminLogin = await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        emailOrId: "ADM001",
        password: "admin123",
      }),
    });
    assert(adminLogin.status === 200, `Admin logged in (status ${adminLogin.status})`);
    const adminToken = adminLogin.data.token;

    // 2. Admin creates new mine
    console.log("\nSTEP 2: Admin adds new mine: MINE-LC-99");
    const createMineRes = await request("/api/mines", {
      method: "POST",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        code: "MINE-LC-99",
        name: "Singareni Lifecycle Expansion Colliery",
        type: "Underground",
        coalfield: "Godavari Valley Coalfield",
        state: "Telangana",
        operator: "Singareni Collieries Company Limited (SCCL)",
        capacity_mtpa: 4.5,
        area_sq_km: 18.2,
        status: "Active",
        safety_rating: "A",
        dgms_tier: "Tier-1",
        manager_name: "T. R. Rao",
        contact_phone: "+91 94401 22334",
      }),
    });
    assert(createMineRes.status === 201, `Mine created with status 201 (got ${createMineRes.status})`);
    const newMine = createMineRes.data.mine;
    assert(newMine && newMine.code === "MINE-LC-99", "Created mine has code MINE-LC-99");
    assert(newMine.status === "Active", "Created mine initial status is Active");
    const testMineId = newMine.id;

    // 3. Admin edits mine parameters
    console.log("\nSTEP 3: Admin edits mine profile (capacity & manager)");
    const editMineRes = await request(`/api/mines/${testMineId}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        capacity_mtpa: 6.0,
        manager_name: "T. R. Rao (Senior Director)",
      }),
    });
    assert(editMineRes.status === 200, `Mine edited successfully (status ${editMineRes.status})`);
    assert(Number(editMineRes.data.mine.capacity_mtpa) === 6.0, "Updated capacity is 6.0 MTPA");
    assert(editMineRes.data.mine.manager_name.includes("Senior Director"), "Updated manager name confirmed");

    // 4. Admin registers manager for MINE-LC-99 in Employee Registry
    console.log("\nSTEP 4: Admin authorizes new Manager in Employee Registry");
    const addEmpRes = await request("/api/employees", {
      method: "POST",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        employeeId: "MGR099",
        name: "Devendra Naidu",
        role: "MINE_MANAGER",
        assignedMineId: testMineId,
        employmentStatus: "ACTIVE",
      }),
    });
    assert(addEmpRes.status === 201, `Employee added to registry (status ${addEmpRes.status})`);

    // 5. Manager signs up and logs in
    console.log("\nSTEP 5: Manager MGR099 signs up and logs in");
    const signupRes = await request("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify({
        name: "Devendra Naidu",
        email: "devendra.naidu@coalguard.com",
        employeeId: "MGR099",
        password: "managerpass123",
        confirmPassword: "managerpass123",
      }),
    });
    assert(signupRes.status === 201, `Manager signed up (status ${signupRes.status})`);
    assert(signupRes.data.user.assignedMineId === testMineId, "Manager assigned strictly to MINE-LC-99");

    const managerLogin = await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        emailOrId: "MGR099",
        password: "managerpass123",
      }),
    });
    assert(managerLogin.status === 200, `Manager logged in (status ${managerLogin.status})`);
    const managerToken = managerLogin.data.token;

    // 6. Non-admin attempts to edit/deactivate mine -> Rejected
    console.log("\nSTEP 6: Non-Admin manager attempts to edit or deactivate mine -> 403 Forbidden");
    const unauthorizedEdit = await request(`/api/mines/${testMineId}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${managerToken}` },
      body: JSON.stringify({ name: "Hacked Mine" }),
    });
    assert(unauthorizedEdit.status === 403, `Manager forbidden from editing mine (status ${unauthorizedEdit.status})`);

    const unauthorizedDeactivate = await request(`/api/mines/${testMineId}/deactivate`, {
      method: "POST",
      headers: { Authorization: `Bearer ${managerToken}` },
    });
    assert(unauthorizedDeactivate.status === 403, `Manager forbidden from deactivating mine (status ${unauthorizedDeactivate.status})`);

    // 7. Perform operations on ACTIVE mine -> Succeeds
    console.log("\nSTEP 7: Conduct inspection & telemetry ingest on ACTIVE mine -> Succeeds");
    const inspRes = await request("/api/inspections", {
      method: "POST",
      headers: { Authorization: `Bearer ${managerToken}` },
      body: JSON.stringify({
        category: "Mine Safety & Ventilation",
        shift: "Morning",
        findings: [
          { rule_code: "DGMS-VENT-01", item: "Lifecycle Test Ventilation Check", status: "compliant", score: 100 },
        ],
        summary: "Baseline inspection for MINE-LC-99",
      }),
    });
    assert(inspRes.status === 201, `Inspection created for active mine (status ${inspRes.status})`);
    const createdInspId = inspRes.data.inspection.id;

    const teleRes = await request("/api/telemetry", {
      method: "POST",
      headers: { Authorization: `Bearer ${managerToken}` },
      body: JSON.stringify({
        sensorId: "SNS-LC99-01",
        methane: 0.45,
        carbonMonoxide: 12.0,
        particulatePM10: 65.0,
      }),
    });
    assert(teleRes.status === 201, `Telemetry reading ingested for active mine (status ${teleRes.status})`);
    const createdTeleId = teleRes.data.reading.id;

    // 8. Admin deactivates / decommissions the mine
    console.log("\nSTEP 8: Admin deactivates / decommissions MINE-LC-99");
    const deactivateRes = await request(`/api/mines/${testMineId}/deactivate`, {
      method: "POST",
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert(deactivateRes.status === 200, `Mine decommissioned (status ${deactivateRes.status})`);
    assert(deactivateRes.data.mine.status === "Decommissioned", "Mine status is now Decommissioned");

    // 9. Verify active_only filter excludes decommissioned mine
    console.log("\nSTEP 9: Verify active_only filter excludes decommissioned mine");
    const activeMinesRes = await request("/api/mines?active_only=true", {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const foundInActive = activeMinesRes.data.mines.some((m) => m.id === testMineId);
    assert(!foundInActive, "Decommissioned mine is NOT in active_only list");

    // 10. Operations on decommissioned mine are BLOCKED
    console.log("\nSTEP 10: Manager attempts operations on decommissioned mine -> Rejected with 403");
    const blockedInsp = await request("/api/inspections", {
      method: "POST",
      headers: { Authorization: `Bearer ${managerToken}` },
      body: JSON.stringify({
        category: "Mine Safety & Ventilation",
        shift: "Morning",
        findings: [{ item: "Test after decommission", status: "compliant" }],
      }),
    });
    assert(blockedInsp.status === 403, `Inspection blocked on decommissioned mine (status ${blockedInsp.status})`);
    assert(blockedInsp.data.error.includes("decommissioned"), "Error explains mine has been decommissioned");

    const blockedTele = await request("/api/telemetry", {
      method: "POST",
      headers: { Authorization: `Bearer ${managerToken}` },
      body: JSON.stringify({
        sensorId: "SNS-LC99-01",
        methane: 0.5,
      }),
    });
    assert(blockedTele.status === 403, `Telemetry ingest blocked on decommissioned mine (status ${blockedTele.status})`);
    assert(blockedTele.data.error.includes("decommissioned"), "Error explains mine has been decommissioned");

    const blockedViol = await request("/api/violations", {
      method: "POST",
      headers: { Authorization: `Bearer ${managerToken}` },
      body: JSON.stringify({
        title: "Lifecycle Test Violation",
        category: "Mine Safety & Ventilation",
        description: "Attempted violation on decommissioned site",
      }),
    });
    assert(blockedViol.status === 403, `Violation report blocked on decommissioned mine (status ${blockedViol.status})`);

    // 11. Historical records remain viewable by Admin
    console.log("\nSTEP 11: Admin can still view historical data for decommissioned mine");
    const historyMine = await request(`/api/mines/${testMineId}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert(historyMine.status === 200, `Admin can access decommissioned mine detail (status ${historyMine.status})`);
    assert(historyMine.data.inspections.length >= 1, "Historical inspections preserved");
    assert(historyMine.data.telemetry.length >= 1, "Historical telemetry preserved");
    assert(historyMine.data.mine.status === "Decommissioned", "Mine status remains Decommissioned");

    // 12. Admin reactivates the mine
    console.log("\nSTEP 12: Admin reactivates MINE-LC-99");
    const reactivateRes = await request(`/api/mines/${testMineId}/reactivate`, {
      method: "POST",
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert(reactivateRes.status === 200, `Mine reactivated (status ${reactivateRes.status})`);
    assert(reactivateRes.data.mine.status === "Active", "Mine status is restored to Active");

    // 13. Manager can now conduct inspections again
    console.log("\nSTEP 13: Manager can now conduct inspections on reactivated mine");
    const postReactivateInsp = await request("/api/inspections", {
      method: "POST",
      headers: { Authorization: `Bearer ${managerToken}` },
      body: JSON.stringify({
        category: "Air Quality & Environment",
        shift: "Morning",
        findings: [{ item: "Reactivated mine check", status: "compliant", score: 100 }],
        summary: "First inspection after reactivation",
      }),
    });
    assert(postReactivateInsp.status === 201, `Inspection succeeded after reactivation (status ${postReactivateInsp.status})`);

    console.log("\n==================================================");
    console.log(`LIFECYCLE RESULTS: ${passed} PASSED, ${failed} FAILED`);
    console.log("==================================================\n");

    // Cleanup test records
    await pool.query("DELETE FROM sensor_telemetry WHERE mine_id = $1", [testMineId]);
    await pool.query("DELETE FROM violations WHERE mine_id = $1", [testMineId]);
    await pool.query("DELETE FROM inspections WHERE mine_id = $1", [testMineId]);
    await pool.query("DELETE FROM users WHERE UPPER(employee_id) = 'MGR099'");
    await pool.query("DELETE FROM employee_registry WHERE UPPER(employee_id) = 'MGR099'");
    await pool.query("DELETE FROM mines WHERE id = $1", [testMineId]);

  } catch (err) {
    console.error("Test error:", err);
    failed++;
  } finally {
    await stopServer();
    process.exit(failed > 0 ? 1 : 0);
  }
}

runLifecycleTests();
