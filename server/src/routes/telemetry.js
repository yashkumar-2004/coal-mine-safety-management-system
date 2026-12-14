import { Router } from "express";
import { pool } from "../db/pool.js";
import { authenticateUser, authorizeMineAccess } from "../middleware/auth.js";
import { evaluateTelemetryCompliance, recalculateMineCompliance } from "../services/complianceEngine.js";

export const telemetryRouter = Router();

// GET latest telemetry readings across active mines (scoped by role & assigned mine)
telemetryRouter.get("/", authenticateUser, authorizeMineAccess(), async (req, res) => {
  try {
    let query = `
      SELECT DISTINCT ON (st.mine_id)
        st.*, m.name as mine_name, m.code as mine_code, m.type as mine_type, m.coalfield
      FROM sensor_telemetry st
      JOIN mines m ON st.mine_id = m.id
    `;
    const params = [];

    if (req.scopedMineId) {
      params.push(req.scopedMineId);
      query += ` WHERE st.mine_id = $${params.length}`;
    }

    query += ` ORDER BY st.mine_id, st.recorded_at DESC`;

    const result = await pool.query(query, params);
    res.json({ telemetry: result.rows });
  } catch (err) {
    console.error("Fetch telemetry error:", err);
    res.status(500).json({ error: "Failed to fetch telemetry" });
  }
});

// GET historical telemetry logs (scoped by role & assigned mine)
telemetryRouter.get("/history", authenticateUser, authorizeMineAccess(), async (req, res) => {
  try {
    const { limit = 50 } = req.query;

    let query = `
      SELECT st.*, m.name as mine_name, m.code as mine_code
      FROM sensor_telemetry st
      JOIN mines m ON st.mine_id = m.id
    `;
    const params = [];

    if (req.scopedMineId) {
      params.push(req.scopedMineId);
      query += ` WHERE st.mine_id = $${params.length}`;
    }

    params.push(Number(limit) || 50);
    query += ` ORDER BY st.recorded_at DESC LIMIT $${params.length}`;

    const result = await pool.query(query, params);
    res.json({ history: result.rows });
  } catch (err) {
    console.error("Fetch telemetry history error:", err);
    res.status(500).json({ error: "Failed to fetch telemetry history" });
  }
});

// POST ingest single sensor / telemetry reading
telemetryRouter.post("/", authenticateUser, authorizeMineAccess(), async (req, res) => {
  const client = await pool.connect();
  try {
    const rawData = req.body;

    // Resolve mine_id: if user is Manager or Inspector, always enforced by authorizeMineAccess
    let targetMineId = req.scopedMineId;
    if (!targetMineId) {
      const rawMine = rawData.mineId || rawData.mine_id;
      if (!rawMine) {
        return res.status(400).json({ error: "mineId or mine_id is required" });
      }
      if (!isNaN(Number(rawMine))) {
        targetMineId = Number(rawMine);
      } else {
        const mRes = await client.query("SELECT id FROM mines WHERE code = $1", [String(rawMine).trim().toUpperCase()]);
        if (mRes.rows.length === 0) {
          return res.status(404).json({ error: "Mine not found" });
        }
        targetMineId = mRes.rows[0].id;
      }
    }

    // Fetch mine details for location label & check decommission status
    const mineInfoRes = await client.query("SELECT name, code, type, status FROM mines WHERE id = $1", [targetMineId]);
    if (mineInfoRes.rows.length === 0) {
      return res.status(404).json({ error: "Target mine not found" });
    }
    const mineInfo = mineInfoRes.rows[0];
    if (mineInfo.status === "Decommissioned" || mineInfo.status === "Inactive") {
      return res.status(403).json({
        error: `Cannot ingest telemetry. Mine ${mineInfo.code} (${mineInfo.name}) has been decommissioned / deactivated by Admin. Operations are suspended.`,
      });
    }

    const sensorCode = rawData.sensorId || rawData.sensor_code || `SNS-${mineInfo.code.replace("MINE-", "")}-01`;
    const locationName = rawData.location_name || rawData.location || (mineInfo.type === "Underground" ? `${mineInfo.name} - Underground Working Panel` : `${mineInfo.name} - Haul Road & Crusher Zone`);

    const methane = Number(rawData.methane ?? rawData.methane_ch4 ?? 0);
    const co = Number(rawData.carbonMonoxide ?? rawData.carbon_monoxide_co ?? 0);
    const pm10 = Number(rawData.particulatePM10 ?? rawData.pm10 ?? 0);
    const pm25 = Number(rawData.particulatePM25 ?? rawData.pm25 ?? Number((pm10 * 0.5).toFixed(1)));
    const noise = Number(rawData.noise ?? rawData.ambient_noise_db ?? 0);
    const effluentPH = rawData.effluentPH !== undefined && rawData.effluentPH !== null
      ? Number(rawData.effluentPH)
      : rawData.water_ph !== undefined && rawData.water_ph !== null
      ? Number(rawData.water_ph)
      : 7.0;
    const temp = Number(rawData.temperature ?? rawData.temperature_c ?? 26.5);
    const humidity = Number(rawData.humidity ?? rawData.humidity_pct ?? 70.0);

    // 1. Evaluate compliance via Compliance Engine against statutory regulations in DB
    const evalResult = await evaluateTelemetryCompliance({
      methane,
      carbonMonoxide: co,
      particulatePM10: pm10,
      particulatePM25: pm25,
      noise,
      effluentPH,
      temperature: temp,
      humidity,
      roofSag: rawData.roofSag ?? rawData.roof_sag_mm,
    });

    await client.query("BEGIN");

    // 2. Insert telemetry reading
    const insertRes = await client.query(
      `INSERT INTO sensor_telemetry (
         mine_id, sensor_code, location_name, methane_ch4, carbon_monoxide_co,
         pm25, pm10, ambient_noise_db, water_ph, temperature_c, humidity_pct,
         status, breach_details
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       RETURNING *`,
      [
        targetMineId,
        sensorCode,
        locationName,
        methane,
        co,
        pm25,
        pm10,
        noise,
        effluentPH,
        temp,
        humidity,
        evalResult.status,
        JSON.stringify(evalResult.breaches),
      ]
    );

    const savedReading = insertRes.rows[0];

    // 3. Create violations automatically if statutory thresholds are breached
    const createdViolations = [];
    if (evalResult.violations.length > 0) {
      for (const v of evalResult.violations) {
        const vCountRes = await client.query("SELECT COUNT(*) FROM violations");
        const count = parseInt(vCountRes.rows[0].count, 10) + 1;
        const vRand = Math.random().toString(36).substring(2, 6).toUpperCase();
        const violationCode = `VIO-${new Date().getFullYear()}-${String(count).padStart(4, "0")}-${vRand}`;

        const dueDate = new Date();
        dueDate.setDate(dueDate.getDate() + (v.severity === "Critical" ? 3 : 7));

        const vInsert = await client.query(
          `INSERT INTO violations (
             violation_code, mine_id, regulation_id, telemetry_id,
             title, category, severity, status, reported_date, due_date,
             description, corrective_action, assigned_to
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, 'OPEN', CURRENT_DATE, $8, $9, $10, $11)
           RETURNING *`,
          [
            violationCode,
            targetMineId,
            v.regulation_id || null,
            savedReading.id,
            v.title,
            v.category,
            v.severity,
            dueDate.toISOString().split("T")[0],
            v.description,
            v.corrective_action,
            mineInfo.manager_name || "Mine Safety Officer",
          ]
        );
        createdViolations.push(vInsert.rows[0]);
      }
    }

    await client.query("COMMIT");

    // 4. Update mine compliance score dynamically
    const updatedScore = await recalculateMineCompliance(targetMineId);

    res.status(201).json({
      reading: {
        ...savedReading,
        mine_name: mineInfo.name,
        mine_code: mineInfo.code,
      },
      evaluation: evalResult,
      status: evalResult.status,
      breaches: evalResult.breaches,
      createdViolations,
      updatedComplianceScore: updatedScore,
    });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Ingest telemetry error:", err);
    res.status(500).json({ error: "Failed to ingest telemetry reading" });
  } finally {
    client.release();
  }
});

// POST simulate telemetry tick (scoped if manager/inspector, all active if admin)
telemetryRouter.post("/simulate", authenticateUser, authorizeMineAccess(), async (req, res) => {
  try {
    let query = "SELECT id, code, name, type, manager_name FROM mines WHERE status NOT IN ('Inactive', 'Decommissioned')";
    const params = [];

    if (req.scopedMineId) {
      params.push(req.scopedMineId);
      query += ` AND id = $${params.length}`;
    }

    const minesRes = await pool.query(query, params);
    const inserted = [];

    for (const mine of minesRes.rows) {
      const isUnderground = mine.type === "Underground";

      const methane_ch4 = isUnderground
        ? Number((Math.random() * 0.85 + 0.1).toFixed(2))
        : Number((Math.random() * 0.05).toFixed(2));
      const carbon_monoxide_co = isUnderground
        ? Number((Math.random() * 25 + 5).toFixed(1))
        : Number((Math.random() * 8 + 1).toFixed(1));
      const pm10 = Number((Math.random() * 45 + 55).toFixed(1));
      const pm25 = Number((pm10 * 0.5 + Math.random() * 8).toFixed(1));
      const ambient_noise_db = Number((Math.random() * 20 + 60).toFixed(1));
      const water_ph = Number((Math.random() * 1.4 + 6.8).toFixed(1));
      const temperature_c = Number((Math.random() * 6 + 26).toFixed(1));
      const humidity_pct = Number((Math.random() * 20 + 65).toFixed(1));

      const evalResult = await evaluateTelemetryCompliance({
        methane: methane_ch4,
        carbonMonoxide: carbon_monoxide_co,
        particulatePM10: pm10,
        particulatePM25: pm25,
        noise: ambient_noise_db,
        effluentPH: water_ph,
        temperature: temperature_c,
        humidity: humidity_pct,
      });

      const sensor_code = `SNS-${mine.code.replace("MINE-", "")}-${isUnderground ? "UG" : "OC"}-01`;
      const location_name = isUnderground
        ? `${mine.name} - Underground Active Panel`
        : `${mine.name} - Haul Road & Crusher Zone`;

      const insertRes = await pool.query(
        `INSERT INTO sensor_telemetry (
           mine_id, sensor_code, location_name, methane_ch4, carbon_monoxide_co,
           pm25, pm10, ambient_noise_db, water_ph, temperature_c, humidity_pct,
           status, breach_details
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
         RETURNING *`,
        [
          mine.id,
          sensor_code,
          location_name,
          methane_ch4,
          carbon_monoxide_co,
          pm25,
          pm10,
          ambient_noise_db,
          water_ph,
          temperature_c,
          humidity_pct,
          evalResult.status,
          JSON.stringify(evalResult.breaches),
        ]
      );

      inserted.push({
        ...insertRes.rows[0],
        mine_name: mine.name,
        mine_code: mine.code,
      });

      // Recalculate mine compliance
      await recalculateMineCompliance(mine.id);
    }

    res.json({
      message: `Simulated fresh sensor telemetry for ${inserted.length} coal mine(s)`,
      telemetry: inserted,
    });
  } catch (err) {
    console.error("Simulation error:", err);
    res.status(500).json({ error: "Failed to simulate telemetry" });
  }
});
