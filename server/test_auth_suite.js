import http from "node:http";
import { createApp } from "./src/app.js";
import { pool } from "./src/db/pool.js";

const app = createApp();
const PORT = 4099;
const BASE_URL = `http://localhost:${PORT}`;

let server;

async function startServer() {
  return new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(PORT, () => {
      console.log(`Test server running on ${BASE_URL}`);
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

async function runTests() {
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
    console.log("RUNNING COALGUARD AUTH & RBAC VERIFICATION SUITE");
    console.log("==================================================\n");

    // Clean up any test artifacts if re-run
    await pool.query("DELETE FROM users WHERE employee_id IN ('INS088', 'INS089')");
    await pool.query("DELETE FROM employee_registry WHERE employee_id IN ('INS088', 'INS089')");

    // ----------------------------------------------------
    // TEST 1: Arjun Sharma / ADM001 -> Admin login -> Can see all mines
    // ----------------------------------------------------
    console.log("TEST 1: Arjun Sharma / ADM001 -> Admin login -> Can see all mines");
    const t1Login = await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier: "ADM001", password: "admin123" }),
    });
    assert(t1Login.status === 200, `Admin login status is 200 (got ${t1Login.status})`);
    assert(t1Login.data.user?.name === "Arjun Sharma", `Admin user is Arjun Sharma (got ${t1Login.data.user?.name})`);
    assert(t1Login.data.user?.role === "ADMIN", `Admin role is ADMIN (got ${t1Login.data.user?.role})`);
    assert(t1Login.data.user?.assignedMineId === null, `Admin has global access / null assigned mine`);

    const adminToken = t1Login.data.token;
    const t1Mines = await request("/api/mines", {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert(t1Mines.status === 200, `Admin can fetch mines (status 200)`);
    assert(t1Mines.data.mines?.length >= 5, `Admin can see all mines (got ${t1Mines.data.mines?.length})`);

    // ----------------------------------------------------
    // TEST 2: Rohit Verma / MGR001 -> Manager login -> Can see only MINE-JH-01
    // ----------------------------------------------------
    console.log("\nTEST 2: Rohit Verma / MGR001 -> Manager login -> Can see only MINE-JH-01");
    const t2Login = await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier: "MGR001", password: "manager123" }),
    });
    assert(t2Login.status === 200, `Manager login status is 200 (got ${t2Login.status})`);
    assert(t2Login.data.user?.name === "Rohit Verma", `Manager user is Rohit Verma (got ${t2Login.data.user?.name})`);
    assert(t2Login.data.user?.role === "MINE_MANAGER", `Manager role is MINE_MANAGER`);
    assert(t2Login.data.user?.assignedMine?.code === "MINE-JH-01", `Manager assigned to MINE-JH-01`);

    const managerToken = t2Login.data.token;
    const t2Mines = await request("/api/mines", {
      headers: { Authorization: `Bearer ${managerToken}` },
    });
    assert(t2Mines.status === 200, `Manager mines status is 200`);
    assert(t2Mines.data.mines?.length === 1, `Manager sees exactly 1 mine (got ${t2Mines.data.mines?.length})`);
    assert(t2Mines.data.mines?.[0]?.code === "MINE-JH-01", `Manager's visible mine is MINE-JH-01`);

    // ----------------------------------------------------
    // TEST 3: Vikram Singh / INS001 -> Inspector login -> Can see only MINE-JH-01
    // ----------------------------------------------------
    console.log("\nTEST 3: Vikram Singh / INS001 -> Inspector login -> Can see only MINE-JH-01");
    const t3Login = await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier: "INS001", password: "inspector123" }),
    });
    assert(t3Login.status === 200, `Inspector login status is 200 (got ${t3Login.status})`);
    assert(t3Login.data.user?.name === "Vikram Singh", `Inspector user is Vikram Singh (got ${t3Login.data.user?.name})`);
    assert(t3Login.data.user?.role === "MINE_INSPECTOR", `Inspector role is MINE_INSPECTOR`);
    assert(t3Login.data.user?.assignedMine?.code === "MINE-JH-01", `Inspector assigned to MINE-JH-01`);

    const inspectorToken = t3Login.data.token;
    const t3Mines = await request("/api/mines", {
      headers: { Authorization: `Bearer ${inspectorToken}` },
    });
    assert(t3Mines.status === 200, `Inspector mines status is 200`);
    assert(t3Mines.data.mines?.length === 1, `Inspector sees exactly 1 mine (got ${t3Mines.data.mines?.length})`);
    assert(t3Mines.data.mines?.[0]?.code === "MINE-JH-01", `Inspector's visible mine is MINE-JH-01`);

    // ----------------------------------------------------
    // TEST 4: Random Employee ID XYZ999 -> Signup rejected
    // ----------------------------------------------------
    console.log("\nTEST 4: Random Employee ID XYZ999 -> Signup rejected");
    const t4Signup = await request("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify({
        employeeId: "XYZ999",
        name: "Unknown Person",
        email: "xyz999@random.com",
        password: "password123",
      }),
    });
    assert(t4Signup.status === 400, `Signup with XYZ999 returned 400 Bad Request (got ${t4Signup.status})`);
    assert(
      t4Signup.data.error?.includes("Invalid Employee ID. You are not registered as an authorized COALGUARD employee."),
      `Error contains 'Invalid Employee ID. You are not registered as an authorized COALGUARD employee.'`
    );

    // ----------------------------------------------------
    // TEST 5: Existing Employee ID INS001 -> Second signup rejected
    // ----------------------------------------------------
    console.log("\nTEST 5: Existing Employee ID INS001 -> Second signup rejected");
    const t5Signup = await request("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify({
        employeeId: "INS001",
        name: "Vikram Singh",
        email: "vikram.second@coalguard.com",
        password: "password123",
      }),
    });
    assert(t5Signup.status === 409, `Duplicate signup returned 409 Conflict (got ${t5Signup.status})`);
    assert(
      t5Signup.data.error?.includes("This Employee ID is already registered. Please login using your existing account."),
      `Error contains 'This Employee ID is already registered. Please login using your existing account.'`
    );

    // ----------------------------------------------------
    // TEST 6: INS002 + wrong name -> Signup rejected
    // ----------------------------------------------------
    console.log("\nTEST 6: INS002 + wrong name -> Signup rejected");
    // INS002 is authorized in registry as 'Amit Sinha'
    const t6Signup = await request("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify({
        employeeId: "INS002",
        name: "Wrong Name Person",
        email: "amit.wrong@coalguard.com",
        password: "password123",
      }),
    });
    assert(t6Signup.status === 400, `Signup with wrong name returned 400 Bad Request (got ${t6Signup.status})`);
    assert(
      t6Signup.data.error?.includes("The entered name does not match the authorized employee record for this Employee ID."),
      `Error contains name mismatch notice`
    );

    // ----------------------------------------------------
    // TEST 7: Correct employee + wrong password -> Login rejected
    // ----------------------------------------------------
    console.log("\nTEST 7: Correct employee + wrong password -> Login rejected");
    const t7Login = await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier: "INS001", password: "wrong_password_xyz" }),
    });
    assert(t7Login.status === 401, `Wrong password returned 401 Unauthorized (got ${t7Login.status})`);
    assert(
      t7Login.data.error === "Invalid Employee ID/email or password.",
      `Generic error message: 'Invalid Employee ID/email or password.'`
    );

    // ----------------------------------------------------
    // TEST 8: Random email + random password -> Login rejected
    // ----------------------------------------------------
    console.log("\nTEST 8: Random email + random password -> Login rejected");
    const t8Login = await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier: "doesnotexist@nowhere.com", password: "arbitrarypass" }),
    });
    assert(t8Login.status === 401, `Nonexistent user returned 401 Unauthorized (got ${t8Login.status})`);
    assert(
      t8Login.data.error === "Invalid Employee ID/email or password.",
      `Generic error message: 'Invalid Employee ID/email or password.'`
    );

    // ----------------------------------------------------
    // TEST 9: Inspector tries API request for another mine -> 403 Forbidden
    // ----------------------------------------------------
    console.log("\nTEST 9: Inspector tries API request for another mine -> 403 Forbidden");
    const t9MineDetail = await request("/api/mines/2", {
      headers: { Authorization: `Bearer ${inspectorToken}` },
    });
    assert(t9MineDetail.status === 403, `Inspector accessing mine /api/mines/2 returned 403 Forbidden (got ${t9MineDetail.status})`);

    const t9Telemetry = await request("/api/telemetry?mineId=MINE-CG-02", {
      headers: { Authorization: `Bearer ${inspectorToken}` },
    });
    assert(t9Telemetry.status === 403, `Inspector accessing another mine telemetry returned 403 Forbidden (got ${t9Telemetry.status})`);

    // ----------------------------------------------------
    // TEST 10: Manager tries API request for another mine -> 403 Forbidden
    // ----------------------------------------------------
    console.log("\nTEST 10: Manager tries API request for another mine -> 403 Forbidden");
    const t10MineDetail = await request("/api/mines/2", {
      headers: { Authorization: `Bearer ${managerToken}` },
    });
    assert(t10MineDetail.status === 403, `Manager accessing mine /api/mines/2 returned 403 Forbidden (got ${t10MineDetail.status})`);

    const t10Violations = await request("/api/violations?mine_id=2", {
      headers: { Authorization: `Bearer ${managerToken}` },
    });
    assert(t10Violations.status === 403, `Manager querying violations for another mine returned 403 Forbidden (got ${t10Violations.status})`);

    // ----------------------------------------------------
    // TEST 11: Inspector changes mineId in request body -> Backend ignores it -> Uses req.user.assignedMineId
    // ----------------------------------------------------
    console.log("\nTEST 11: Inspector changes mineId in request body -> Backend ignores it -> Uses req.user.assignedMineId");
    const t11Post = await request("/api/telemetry", {
      method: "POST",
      headers: { Authorization: `Bearer ${inspectorToken}` },
      body: JSON.stringify({
        mine_id: 2, // Inspector attempts to spoof mineId to 2
        sensor_code: "SNS-TEST-SPOOF",
        location_name: "Spoofed Incline Sector",
        methane_ch4: 0.35,
        carbon_monoxide_co: 12.0,
        pm10: 70.0,
      }),
    });
    assert(t11Post.status === 201, `Reading accepted (status 201)`);
    assert(t11Post.data.reading?.mine_id === 1, `Backend bound reading to inspector's assigned mine (mine_id: 1, not 2)`);
    assert(t11Post.data.reading?.mine_code === "MINE-JH-01", `Mine code is MINE-JH-01`);

    // ----------------------------------------------------
    // TEST 12: User logs out -> Protected APIs inaccessible
    // ----------------------------------------------------
    console.log("\nTEST 12: User logs out / unauthenticated -> Protected APIs inaccessible");
    const t12Logout = await request("/api/auth/logout", { method: "POST" });
    assert(t12Logout.status === 200, `Logout endpoint returned 200 OK`);

    const t12Protected1 = await request("/api/dashboard");
    assert(t12Protected1.status === 401, `/api/dashboard rejected without token (401 Unauthorized)`);

    const t12Protected2 = await request("/api/telemetry");
    assert(t12Protected2.status === 401, `/api/telemetry rejected without token (401 Unauthorized)`);

    const t12Protected3 = await request("/api/inspections");
    assert(t12Protected3.status === 401, `/api/inspections rejected without token (401 Unauthorized)`);

    const t12Protected4 = await request("/api/violations");
    assert(t12Protected4.status === 401, `/api/violations rejected without token (401 Unauthorized)`);

    // ----------------------------------------------------
    // TEST 13: Browser refresh after login -> Session remains valid via GET /api/auth/me
    // ----------------------------------------------------
    console.log("\nTEST 13: Browser refresh after login -> Session remains valid via GET /api/auth/me");
    const t13Me = await request("/api/auth/me", {
      headers: { Authorization: `Bearer ${inspectorToken}` },
    });
    assert(t13Me.status === 200, `GET /api/auth/me returned 200 OK`);
    assert(t13Me.data.user?.name === "Vikram Singh", `Session restored user name is Vikram Singh`);
    assert(t13Me.data.user?.employeeId === "INS001", `Session restored employeeId is INS001`);
    assert(t13Me.data.user?.role === "MINE_INSPECTOR", `Session restored role is MINE_INSPECTOR`);
    assert(t13Me.data.user?.assignedMine?.code === "MINE-JH-01", `Session restored assigned mine is MINE-JH-01`);

    // ----------------------------------------------------
    // TEST 14: Admin creates new employee -> Employee appears in Employee Registry -> Employee can signup
    // ----------------------------------------------------
    console.log("\nTEST 14: Admin creates new employee -> Employee in Registry -> Employee can signup");
    // 1. Admin adds INS088 (Suresh Kumar) to Employee Registry assigned to MINE-CG-02 (id: 2)
    const t14CreateEmp = await request("/api/employees", {
      method: "POST",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        employeeId: "INS088",
        name: "Suresh Kumar",
        role: "MINE_INSPECTOR",
        assignedMineId: 2,
        employmentStatus: "ACTIVE",
      }),
    });
    assert(t14CreateEmp.status === 201, `Admin successfully added INS088 to Employee Registry (status 201)`);
    assert(t14CreateEmp.data.employee?.employeeId === "INS088", `Employee ID is INS088`);
    assert(t14CreateEmp.data.employee?.role === "MINE_INSPECTOR", `Employee role is MINE_INSPECTOR`);

    // 2. Suresh Kumar signs up using INS088
    const t14Signup = await request("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify({
        employeeId: "INS088",
        name: "Suresh Kumar",
        email: "suresh.kumar@coalguard.com",
        password: "sureshpassword123",
        confirmPassword: "sureshpassword123",
      }),
    });
    assert(t14Signup.status === 201, `Suresh Kumar signup returned 201 Created`);
    assert(t14Signup.data.user?.role === "MINE_INSPECTOR", `Role assigned from Registry is MINE_INSPECTOR`);
    assert(t14Signup.data.user?.assignedMineId === 2, `Assigned mine assigned from Registry is 2 (MINE-CG-02)`);

    // 3. Suresh Kumar logs in
    const t14Login = await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier: "INS088", password: "sureshpassword123" }),
    });
    assert(t14Login.status === 200, `Suresh Kumar login successful (status 200)`);
    assert(t14Login.data.user?.name === "Suresh Kumar", `Logged in user is Suresh Kumar`);
    assert(t14Login.data.user?.assignedMine?.code === "MINE-CG-02", `Suresh Kumar assigned to MINE-CG-02`);

    // Clean up test employee
    await pool.query("DELETE FROM users WHERE employee_id = 'INS088'");
    await pool.query("DELETE FROM employee_registry WHERE employee_id = 'INS088'");

    console.log("\n==================================================");
    console.log(`TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
    console.log("==================================================\n");
  } catch (err) {
    console.error("Test execution error:", err);
  } finally {
    await stopServer();
  }
}

runTests();
