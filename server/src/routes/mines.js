import { Router } from "express";
import { pool } from "../db/pool.js";
import { authenticateUser, authorizeMineAccess, authorizeRole } from "../middleware/auth.js";
import { logAuditEvent } from "../services/auditLogger.js";
import { calculateMineRisk } from "../services/riskEngine.js";

export const minesRouter = Router();

// GET all mines (scoped by user role & assigned mine)
minesRouter.get("/", authenticateUser, authorizeMineAccess(), async (req, res) => {
  try {
    const { search, type, status, state, active_only, activeOnly } = req.query;

    let query = `
      SELECT m.*,
        (SELECT COUNT(*) FROM violations v WHERE v.mine_id = m.id AND v.status IN ('OPEN', 'UNDER_INVESTIGATION', 'CAPA_PENDING'))::int AS open_violations_count,
        (SELECT COUNT(*) FROM violations v WHERE v.mine_id = m.id AND v.severity = 'Critical' AND v.status IN ('OPEN', 'UNDER_INVESTIGATION', 'CAPA_PENDING'))::int AS critical_violations_count,
        (SELECT json_build_object(
            'methane_ch4', st.methane_ch4,
            'carbon_monoxide_co', st.carbon_monoxide_co,
            'pm10', st.pm10,
            'pm25', st.pm25,
            'water_ph', st.water_ph,
            'status', st.status,
            'recorded_at', st.recorded_at
          )
         FROM sensor_telemetry st
         WHERE st.mine_id = m.id
         ORDER BY st.recorded_at DESC
         LIMIT 1
        ) AS latest_telemetry
      FROM mines m
      WHERE 1=1
    `;

    const params = [];

    // Enforce mine-level isolation if scoped
    if (req.scopedMineId) {
      params.push(req.scopedMineId);
      query += ` AND m.id = $${params.length}`;
    }

    if (active_only === "true" || activeOnly === "true") {
      query += ` AND m.status NOT IN ('Decommissioned', 'Inactive')`;
    }

    if (search) {
      params.push(`%${search}%`);
      query += ` AND (m.name ILIKE $${params.length} OR m.code ILIKE $${params.length} OR m.coalfield ILIKE $${params.length} OR m.operator ILIKE $${params.length})`;
    }

    if (type && type !== "ALL") {
      params.push(type);
      query += ` AND m.type = $${params.length}`;
    }

    if (status && status !== "ALL") {
      params.push(status);
      query += ` AND m.status = $${params.length}`;
    }

    if (state && state !== "ALL") {
      params.push(state);
      query += ` AND m.state = $${params.length}`;
    }

    query += ` ORDER BY m.id ASC`;

    const result = await pool.query(query, params);
    res.json({ mines: result.rows });
  } catch (err) {
    console.error("Fetch mines error:", err);
    res.status(500).json({ error: "Failed to fetch coal mines" });
  }
});

// GET single mine by ID with full details (strictly checked against assigned mine)
minesRouter.get("/:id", authenticateUser, authorizeMineAccess({ checkParamId: true }), async (req, res) => {
  try {
    const { id } = req.params;

    let targetId = Number(id);
    if (isNaN(targetId)) {
      const codeRes = await pool.query("SELECT id FROM mines WHERE code = $1", [String(id).trim().toUpperCase()]);
      if (codeRes.rows.length === 0) {
        return res.status(404).json({ error: "Mine not found" });
      }
      targetId = codeRes.rows[0].id;
    }

    const mineRes = await pool.query("SELECT * FROM mines WHERE id = $1", [targetId]);
    if (mineRes.rows.length === 0) {
      return res.status(404).json({ error: "Mine not found" });
    }

    const mine = mineRes.rows[0];

    // Fetch active violations
    const violationsRes = await pool.query(
      `SELECT v.*, r.title as regulation_title, r.code as regulation_code
       FROM violations v
       LEFT JOIN compliance_regulations r ON v.regulation_id = r.id
       WHERE v.mine_id = $1
       ORDER BY v.created_at DESC`,
      [targetId]
    );

    // Fetch recent inspections
    const inspectionsRes = await pool.query(
      `SELECT * FROM inspections WHERE mine_id = $1 ORDER BY inspection_date DESC LIMIT 10`,
      [targetId]
    );

    // Fetch recent telemetry readings
    const telemetryRes = await pool.query(
      `SELECT * FROM sensor_telemetry WHERE mine_id = $1 ORDER BY recorded_at DESC LIMIT 20`,
      [targetId]
    );

    // Fetch assigned users
    const usersRes = await pool.query(
      `SELECT id, employee_id, name, email, role, phone, status
       FROM users
       WHERE assigned_mine_id = $1
       ORDER BY role ASC, name ASC`,
      [targetId]
    );

    res.json({
      mine,
      violations: violationsRes.rows,
      inspections: inspectionsRes.rows,
      telemetry: telemetryRes.rows,
      assignedUsers: usersRes.rows,
    });
  } catch (err) {
    console.error("Fetch mine detail error:", err);
    res.status(500).json({ error: "Failed to fetch mine details" });
  }
});

// POST create a new mine (Admin only)
minesRouter.post("/", authenticateUser, authorizeRole("ADMIN"), async (req, res) => {
  try {
    const {
      code,
      name,
      type,
      coalfield,
      state,
      operator,
      capacity_mtpa = 0,
      area_sq_km = 0,
      status = "Active",
      safety_rating = "A",
      dgms_tier = "Tier-1",
      coordinates = { lat: 23.7, lng: 86.4 },
      manager_name,
      contact_phone,
    } = req.body;

    if (!code || !name || !type || !coalfield || !state || !operator) {
      return res.status(400).json({ error: "Code, name, type, coalfield, state, and operator are required" });
    }

    let targetCoords = coordinates || { lat: 23.7, lng: 86.4 };
    if (req.body.latitude !== undefined && req.body.longitude !== undefined) {
      const lat = Number(req.body.latitude);
      const lng = Number(req.body.longitude);
      if (!isNaN(lat) && !isNaN(lng)) {
        targetCoords = { lat, lng };
      }
    } else if (typeof targetCoords === "string") {
      try {
        targetCoords = JSON.parse(targetCoords);
      } catch {}
    }

    const result = await pool.query(
      `INSERT INTO mines (code, name, type, coalfield, state, operator, capacity_mtpa, area_sq_km, status, safety_rating, dgms_tier, coordinates, manager_name, contact_phone, compliance_score)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, 100.00)
       RETURNING *`,
      [
        code.trim().toUpperCase(),
        name.trim(),
        type,
        coalfield.trim(),
        state.trim(),
        operator.trim(),
        capacity_mtpa,
        area_sq_km,
        status,
        safety_rating,
        dgms_tier,
        JSON.stringify(targetCoords),
        manager_name,
        contact_phone,
      ]
    );

    try {
      await calculateMineRisk(result.rows[0].id, { saveSnapshot: true });
    } catch (riskErr) {
      console.warn("Failed to calculate risk for new mine:", riskErr.message);
    }

    await logAuditEvent({
      userId: req.user?.id,
      userName: req.user?.name,
      action: "CREATE_MINE",
      entityType: "MINE",
      entityId: result.rows[0].id,
      details: { code: result.rows[0].code, name: result.rows[0].name, state: result.rows[0].state },
      ipAddress: req.ip,
    });

    res.status(201).json({ mine: result.rows[0] });
  } catch (err) {
    console.error("Create mine error:", err);
    if (err.code === "23505") {
      return res.status(409).json({ error: "Mine code already exists" });
    }
    res.status(500).json({ error: "Failed to create mine" });
  }
});

// PUT update mine (Admin only)
minesRouter.put("/:id", authenticateUser, authorizeRole("ADMIN"), async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      type,
      coalfield,
      state,
      operator,
      capacity_mtpa,
      area_sq_km,
      status,
      safety_rating,
      dgms_tier,
      compliance_score,
      manager_name,
      contact_phone,
      coordinates,
      latitude,
      longitude,
      lat,
      lng,
    } = req.body;

    let coordsJson = null;
    let targetLat = null;
    let targetLng = null;

    if (coordinates !== undefined && coordinates !== null) {
      if (typeof coordinates === "string") {
        try {
          const parsed = JSON.parse(coordinates);
          targetLat = parsed.lat ?? parsed.latitude;
          targetLng = parsed.lng ?? parsed.longitude;
        } catch {
          // ignore parsing error
        }
      } else if (typeof coordinates === "object") {
        targetLat = coordinates.lat ?? coordinates.latitude;
        targetLng = coordinates.lng ?? coordinates.longitude;
      }
    } else {
      if (latitude !== undefined) targetLat = latitude;
      else if (lat !== undefined) targetLat = lat;

      if (longitude !== undefined) targetLng = longitude;
      else if (lng !== undefined) targetLng = lng;
    }

    if (targetLat !== null && targetLng !== null && targetLat !== "" && targetLng !== "") {
      const numLat = Number(targetLat);
      const numLng = Number(targetLng);
      if (isNaN(numLat) || isNaN(numLng) || numLat < -90 || numLat > 90 || numLng < -180 || numLng > 180) {
        return res.status(400).json({
          error: "Invalid coordinates: latitude must be between -90 and 90, longitude between -180 and 180",
        });
      }
      coordsJson = JSON.stringify({ lat: numLat, lng: numLng });
    }

    const result = await pool.query(
      `UPDATE mines
       SET name = COALESCE($1, name),
           type = COALESCE($2, type),
           coalfield = COALESCE($3, coalfield),
           state = COALESCE($4, state),
           operator = COALESCE($5, operator),
           capacity_mtpa = COALESCE($6, capacity_mtpa),
           area_sq_km = COALESCE($7, area_sq_km),
           status = COALESCE($8, status),
           safety_rating = COALESCE($9, safety_rating),
           dgms_tier = COALESCE($10, dgms_tier),
           compliance_score = COALESCE($11, compliance_score),
           manager_name = COALESCE($12, manager_name),
           contact_phone = COALESCE($13, contact_phone),
           coordinates = COALESCE($14::jsonb, coordinates),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $15
       RETURNING *`,
      [
        name,
        type,
        coalfield,
        state,
        operator,
        capacity_mtpa !== undefined ? Number(capacity_mtpa) : null,
        area_sq_km !== undefined ? Number(area_sq_km) : null,
        status,
        safety_rating,
        dgms_tier,
        compliance_score !== undefined ? Number(compliance_score) : null,
        manager_name,
        contact_phone,
        coordsJson,
        id,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Mine not found" });
    }

    try {
      await calculateMineRisk(result.rows[0].id, { saveSnapshot: true });
    } catch (riskErr) {
      console.warn("Failed to recalculate mine risk snapshot upon mine edit:", riskErr.message);
    }

    res.json({ message: "Mine updated successfully", mine: result.rows[0] });
  } catch (err) {
    console.error("Update mine error:", err);
    res.status(500).json({ error: "Failed to update mine" });
  }
});

// PATCH update mine status (Admin only)
minesRouter.patch("/:id/status", authenticateUser, authorizeRole("ADMIN"), async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!status || !status.trim()) {
      return res.status(400).json({ error: "Status is required" });
    }

    const validStatuses = ["Active", "High Risk", "Under Maintenance", "Decommissioned", "Inactive"];
    const matchedStatus = validStatuses.find((s) => s.toLowerCase() === status.trim().toLowerCase());
    if (!matchedStatus) {
      return res.status(400).json({
        error: `Invalid status. Must be one of: ${validStatuses.join(", ")}`,
      });
    }

    const result = await pool.query(
      `UPDATE mines
       SET status = $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING *`,
      [matchedStatus, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Mine not found" });
    }

    res.json({
      message: `Mine status updated to ${matchedStatus}`,
      mine: result.rows[0],
    });
  } catch (err) {
    console.error("Update mine status error:", err);
    res.status(500).json({ error: "Failed to update mine status" });
  }
});

// POST deactivate / decommission mine (Admin only)
minesRouter.post("/:id/deactivate", authenticateUser, authorizeRole("ADMIN"), async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `UPDATE mines
       SET status = 'Decommissioned',
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING *`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Mine not found" });
    }

    await logAuditEvent({
      userId: req.user?.id,
      userName: req.user?.name,
      action: "DECOMMISSION_MINE",
      entityType: "MINE",
      entityId: id,
      details: { code: result.rows[0].code, name: result.rows[0].name },
      ipAddress: req.ip,
    });

    res.json({
      message: "Mine successfully decommissioned. Operations suspended and historical data preserved.",
      mine: result.rows[0],
    });
  } catch (err) {
    console.error("Decommission mine error:", err);
    res.status(500).json({ error: "Failed to decommission mine" });
  }
});

// POST reactivate mine (Admin only)
minesRouter.post("/:id/reactivate", authenticateUser, authorizeRole("ADMIN"), async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `UPDATE mines
       SET status = 'Active',
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING *`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Mine not found" });
    }

    await logAuditEvent({
      userId: req.user?.id,
      userName: req.user?.name,
      action: "REACTIVATE_MINE",
      entityType: "MINE",
      entityId: id,
      details: { code: result.rows[0].code, name: result.rows[0].name },
      ipAddress: req.ip,
    });

    res.json({
      message: "Mine successfully reactivated.",
      mine: result.rows[0],
    });
  } catch (err) {
    console.error("Reactivate mine error:", err);
    res.status(500).json({ error: "Failed to reactivate mine" });
  }
});

// DELETE mine (Admin only: Safe decommission to preserve historical records)
minesRouter.delete("/:id", authenticateUser, authorizeRole("ADMIN"), async (req, res) => {
  try {
    const { id } = req.params;
    // Perform soft-decommission to preserve historical inspections, telemetry, and violations
    const result = await pool.query(
      `UPDATE mines
       SET status = 'Decommissioned',
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING *`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Mine not found" });
    }

    res.json({
      message: "Mine has been decommissioned and archived. Historical records preserved.",
      id: Number(id),
      mine: result.rows[0],
    });
  } catch (err) {
    console.error("Delete/decommission mine error:", err);
    res.status(500).json({ error: "Failed to decommission mine" });
  }
});
