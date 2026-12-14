import { Router } from "express";
import { pool } from "../db/pool.js";
import { authenticateUser, authorizeMineAccess, authorizeRole } from "../middleware/auth.js";
import { logAuditEvent } from "../services/auditLogger.js";
import { recalculateMineCompliance } from "../services/complianceEngine.js";

export const violationsRouter = Router();

// GET all violations with search & filter (scoped by role & assigned mine)
violationsRouter.get("/", authenticateUser, authorizeMineAccess(), async (req, res) => {
  try {
    const { status, severity, category, search } = req.query;

    let query = `
      SELECT v.*, m.name as mine_name, m.code as mine_code, m.coalfield, m.state,
             r.title as regulation_title, r.code as regulation_code, r.governing_body
      FROM violations v
      JOIN mines m ON v.mine_id = m.id
      LEFT JOIN compliance_regulations r ON v.regulation_id = r.id
      WHERE 1=1
    `;
    const params = [];

    // Enforce mine-level isolation
    if (req.scopedMineId) {
      params.push(req.scopedMineId);
      query += ` AND v.mine_id = $${params.length}`;
    }

    if (status && status !== "ALL") {
      params.push(status);
      query += ` AND v.status = $${params.length}`;
    }

    if (severity && severity !== "ALL") {
      params.push(severity);
      query += ` AND v.severity = $${params.length}`;
    }

    if (category && category !== "ALL") {
      params.push(category);
      query += ` AND v.category = $${params.length}`;
    }

    if (search) {
      params.push(`%${search}%`);
      query += ` AND (v.title ILIKE $${params.length} OR v.violation_code ILIKE $${params.length} OR v.description ILIKE $${params.length} OR m.name ILIKE $${params.length})`;
    }

    query += ` ORDER BY CASE v.severity WHEN 'Critical' THEN 1 WHEN 'High' THEN 2 WHEN 'Medium' THEN 3 ELSE 4 END, v.reported_date DESC, v.id DESC`;

    const result = await pool.query(query, params);
    res.json({ violations: result.rows });
  } catch (err) {
    console.error("Fetch violations error:", err);
    res.status(500).json({ error: "Failed to fetch violations" });
  }
});

// GET single violation by ID (verified against assigned mine)
violationsRouter.get("/:id", authenticateUser, async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `SELECT v.*, m.name as mine_name, m.code as mine_code, m.coalfield, m.operator,
              r.title as regulation_title, r.code as regulation_code, r.governing_body, r.threshold_limit, r.penalty_clause,
              i.inspection_number, i.inspector_name
       FROM violations v
       JOIN mines m ON v.mine_id = m.id
       LEFT JOIN compliance_regulations r ON v.regulation_id = r.id
       LEFT JOIN inspections i ON v.inspection_id = i.id
       WHERE v.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Violation not found" });
    }

    const violation = result.rows[0];

    // Authorization check
    if (req.user.role !== "ADMIN" && violation.mine_id !== req.user.assignedMineId) {
      return res.status(403).json({
        error: "Access denied. You are only authorized to view violations for your assigned mine.",
      });
    }

    res.json({ violation });
  } catch (err) {
    console.error("Fetch violation detail error:", err);
    res.status(500).json({ error: "Failed to fetch violation" });
  }
});

// POST create violation
violationsRouter.post("/", authenticateUser, authorizeMineAccess(), async (req, res) => {
  try {
    const {
      regulation_id,
      inspection_id,
      telemetry_id,
      title,
      category,
      severity = "High",
      status = "OPEN",
      reported_date = new Date().toISOString().split("T")[0],
      due_date,
      description,
      corrective_action,
      preventive_action,
      assigned_to,
    } = req.body;

    const targetMineId = req.scopedMineId;
    if (!targetMineId) {
      return res.status(400).json({ error: "Mine ID is required" });
    }

    const mineCheck = await pool.query("SELECT status, code, name FROM mines WHERE id = $1", [targetMineId]);
    if (mineCheck.rows.length === 0) {
      return res.status(404).json({ error: "Target mine not found" });
    }
    if (mineCheck.rows[0].status === "Decommissioned" || mineCheck.rows[0].status === "Inactive") {
      return res.status(403).json({
        error: `Cannot create violations. Mine ${mineCheck.rows[0].code} (${mineCheck.rows[0].name}) is decommissioned / inactive.`,
      });
    }

    if (!title || !category || !description) {
      return res.status(400).json({ error: "Title, category, and description are required" });
    }

    const countRes = await pool.query("SELECT COUNT(*) FROM violations");
    const count = parseInt(countRes.rows[0].count, 10) + 1;
    const vRand = Math.random().toString(36).substring(2, 6).toUpperCase();
    const violation_code = `VIO-${new Date().getFullYear()}-${String(count).padStart(4, "0")}-${vRand}`;

    const result = await pool.query(
      `INSERT INTO violations (
         violation_code, mine_id, regulation_id, inspection_id, telemetry_id,
         title, category, severity, status, reported_date, due_date,
         description, corrective_action, preventive_action, assigned_to
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
       RETURNING *`,
      [
        violation_code,
        targetMineId,
        regulation_id || null,
        inspection_id || null,
        telemetry_id || null,
        title,
        category,
        severity,
        status,
        reported_date,
        due_date || null,
        description,
        corrective_action,
        preventive_action,
        assigned_to || (req.user.role === "MINE_MANAGER" ? req.user.name : "Mine Safety Officer"),
      ]
    );

    // Recalculate compliance score
    await recalculateMineCompliance(targetMineId);

    res.status(201).json({ violation: result.rows[0] });
  } catch (err) {
    console.error("Create violation error:", err);
    res.status(500).json({ error: "Failed to create violation" });
  }
});

// PUT update violation status / resolution / CAPA
violationsRouter.put("/:id", authenticateUser, async (req, res) => {
  try {
    const { id } = req.params;

    // Check existing violation mine
    const existing = await pool.query("SELECT id, mine_id FROM violations WHERE id = $1", [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: "Violation not found" });
    }

    if (req.user.role !== "ADMIN" && existing.rows[0].mine_id !== req.user.assignedMineId) {
      return res.status(403).json({
        error: "Access denied. You cannot modify violations outside your assigned mine.",
      });
    }

    const {
      status,
      severity,
      corrective_action,
      preventive_action,
      assigned_to,
      due_date,
      resolved_by,
      resolution_notes,
    } = req.body;

    let resolved_at_clause = "";
    const params = [
      status,
      severity,
      corrective_action,
      preventive_action,
      assigned_to,
      due_date,
      resolved_by || req.user.name,
      resolution_notes,
      id,
    ];

    if (status === "RESOLVED" || status === "VERIFIED") {
      resolved_at_clause = ", resolved_at = COALESCE(resolved_at, CURRENT_TIMESTAMP)";
    } else if (status === "OPEN" || status === "UNDER_INVESTIGATION") {
      resolved_at_clause = ", resolved_at = NULL, resolved_by = NULL";
    }

    const result = await pool.query(
      `UPDATE violations
       SET status = COALESCE($1, status),
           severity = COALESCE($2, severity),
           corrective_action = COALESCE($3, corrective_action),
           preventive_action = COALESCE($4, preventive_action),
           assigned_to = COALESCE($5, assigned_to),
           due_date = COALESCE($6, due_date),
           resolved_by = COALESCE($7, resolved_by),
           resolution_notes = COALESCE($8, resolution_notes),
           updated_at = CURRENT_TIMESTAMP
           ${resolved_at_clause}
       WHERE id = $9
       RETURNING *`,
      params
    );

    // Recalculate mine compliance
    await recalculateMineCompliance(existing.rows[0].mine_id);

    await logAuditEvent({
      userId: req.user?.id,
      userName: req.user?.name,
      action: "UPDATE_VIOLATION_STATUS",
      entityType: "VIOLATION",
      entityId: id,
      details: {
        violationCode: result.rows[0].violation_code,
        status: result.rows[0].status,
        severity: result.rows[0].severity,
        resolvedBy: result.rows[0].resolved_by,
      },
      ipAddress: req.ip,
    });

    res.json({ violation: result.rows[0] });
  } catch (err) {
    console.error("Update violation error:", err);
    res.status(500).json({ error: "Failed to update violation" });
  }
});

// DELETE violation (Admin only)
violationsRouter.delete("/:id", authenticateUser, authorizeRole("ADMIN"), async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query("DELETE FROM violations WHERE id = $1 RETURNING id, mine_id", [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Violation not found" });
    }
    await recalculateMineCompliance(result.rows[0].mine_id);
    res.json({ message: "Violation deleted successfully", id });
  } catch (err) {
    console.error("Delete violation error:", err);
    res.status(500).json({ error: "Failed to delete violation" });
  }
});
