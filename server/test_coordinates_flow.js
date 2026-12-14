import http from "node:http";
import { createApp } from "./src/app.js";
import { pool } from "./src/db/pool.js";

const app = createApp();
const PORT = 4096;
const BASE_URL = `http://localhost:${PORT}`;

let server;

async function startServer() {
  return new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(PORT, () => {
      console.log(`Mine coordinates test server running on ${BASE_URL}`);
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

async function runCoordinatesFlowTests() {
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
    console.log("RUNNING DYNAMIC MINE LOCATION & RISK HEATMAP TESTS");
    console.log("==================================================");

    // 1. Admin login
    const adminLogin = await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        emailOrId: "ADM001",
        password: "admin123",
      }),
    });
    assert(adminLogin.status === 200, "Admin logged in successfully (status 200)");
    const adminToken = adminLogin.data.token;

    // Manager login
    const mgrLogin = await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        emailOrId: "MGR001",
        password: "manager123",
      }),
    });
    assert(mgrLogin.status === 200, "Manager logged in successfully (status 200)");
    const mgrToken = mgrLogin.data.token;

    // Find Kusmunda mine (or ID 41)
    const allMinesRes = await request("/api/mines", {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const kusmunda = allMinesRes.data.mines.find(
      (m) => m.code === "MINE-MH-06" || m.code === "MINE-JH-6" || m.name.toLowerCase().includes("kusmunda")
    );
    assert(!!kusmunda, `Found Kusmunda mine: ID ${kusmunda?.id} (${kusmunda?.code})`);
    const kusmundaId = kusmunda.id;

    console.log(`\nTEST 1: Update coordinates using { coordinates: { lat, lng } }`);
    const update1 = await request(`/api/mines/${kusmundaId}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        coordinates: { lat: 22.3167, lng: 82.6833 },
      }),
    });
    assert(update1.status === 200, "PUT /api/mines/:id returned 200 OK");
    assert(
      Number(update1.data.mine?.coordinates?.lat) === 22.3167 &&
      Number(update1.data.mine?.coordinates?.lng) === 82.6833,
      `API response returned updated coordinates: ${JSON.stringify(update1.data.mine?.coordinates)}`
    );

    // Direct database query verification
    const dbCheck1 = await pool.query("SELECT coordinates FROM mines WHERE id = $1", [kusmundaId]);
    const dbCoords1 = dbCheck1.rows[0].coordinates;
    assert(
      Number(dbCoords1?.lat) === 22.3167 && Number(dbCoords1?.lng) === 82.6833,
      `PostgreSQL table verified directly: coordinates JSONB is ${JSON.stringify(dbCoords1)}`
    );

    console.log(`\nTEST 2: Risk Intelligence API reflects updated coordinates`);
    const riskRes1 = await request("/api/risk/all", {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert(riskRes1.status === 200, "GET /api/risk/all returned 200 OK");
    const riskKusmunda1 = riskRes1.data.mines.find((m) => m.mineId === kusmundaId || m.id === kusmundaId);
    assert(!!riskKusmunda1, "Kusmunda found in Risk Intelligence dataset");
    assert(
      Number(riskKusmunda1?.coordinates?.lat) === 22.3167 &&
      Number(riskKusmunda1?.coordinates?.lng) === 82.6833,
      `Risk dataset coordinates match DB: ${JSON.stringify(riskKusmunda1?.coordinates)}`
    );

    console.log(`\nTEST 3: Update coordinates using { latitude, longitude }`);
    const update2 = await request(`/api/mines/${kusmundaId}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        latitude: 22.3500,
        longitude: 82.6900,
      }),
    });
    assert(update2.status === 200, "PUT with { latitude, longitude } returned 200 OK");
    const dbCheck2 = await pool.query("SELECT coordinates FROM mines WHERE id = $1", [kusmundaId]);
    const dbCoords2 = dbCheck2.rows[0].coordinates;
    assert(
      Number(dbCoords2?.lat) === 22.35 && Number(dbCoords2?.lng) === 82.69,
      `PostgreSQL table updated to lat: 22.35, lng: 82.69`
    );

    console.log(`\nTEST 4: Validation against invalid coordinates`);
    const invalidUpdate = await request(`/api/mines/${kusmundaId}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        coordinates: { lat: 195.5, lng: 82.0 },
      }),
    });
    assert(invalidUpdate.status === 400, "Invalid latitude (>90) returned 400 Bad Request");

    console.log(`\nTEST 5: Authorization - Non-admin cannot edit mine coordinates`);
    const nonAdminUpdate = await request(`/api/mines/${kusmundaId}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${mgrToken}` },
      body: JSON.stringify({
        coordinates: { lat: 22.0, lng: 82.0 },
      }),
    });
    assert(nonAdminUpdate.status === 403, "Non-admin update returned 403 Forbidden");

    // Reset back to initial coordinates so DB remains consistent
    await pool.query(
      `UPDATE mines SET coordinates = '{"lat": 20.0500, "lng": 79.2500}'::jsonb, code = 'MINE-MH-06', state = 'Maharashtra' WHERE id = $1`,
      [kusmundaId]
    );
    console.log("\n  ✓ Reset Kusmunda coordinates back to Maharashtra (20.05°N, 79.25°E)");

    console.log("\n==================================================");
    console.log(`COORDINATES FLOW RESULTS: ${passed} PASSED, ${failed} FAILED`);
    console.log("==================================================");

    if (failed > 0) {
      process.exit(1);
    }
  } catch (err) {
    console.error("Test execution failed with error:", err);
    process.exit(1);
  } finally {
    await stopServer();
  }
}

runCoordinatesFlowTests();
