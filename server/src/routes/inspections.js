import { Router } from "express";
import { pool } from "../db/pool.js";
import { authenticateUser, authorizeMineAccess, authorizeRole } from "../middleware/auth.js";
import { recalculateMineCompliance } from "../services/complianceEngine.js";

export const inspectionsRouter = Router();

// GET all inspections with filters (scoped by role & assigned mine)
inspectionsRouter.get("/", authenticateUser, authorizeMineAccess(), async (req, res) => {
  try {
    const { status, category, search } = req.query;

    let query = `
      SELECT i.*, m.name as mine_name, m.code as mine_code, m.type as mine_type, m.coalfield
      FROM inspections i
      JOIN mines m ON i.mine_id = m.id
      WHERE 1=1
    `;
    const params = [];

    // Enforce mine-level isolation
    if (req.scopedMineId) {
      params.push(req.scopedMineId);
      query += ` AND i.mine_id = $${params.length}`;
    }

    if (status && status !== "ALL") {
      params.push(status);
      query += ` AND i.status = $${params.length}`;
    }

    if (category && category !== "ALL") {
      params.push(category);
      query += ` AND i.category = $${params.length}`;
    }

    if (search) {
      params.push(`%${search}%`);
      query += ` AND (i.inspection_number ILIKE $${params.length} OR i.inspector_name ILIKE $${params.length} OR i.summary ILIKE $${params.length} OR m.name ILIKE $${params.length})`;
    }

    query += ` ORDER BY i.inspection_date DESC, i.id DESC`;

    const result = await pool.query(query, params);
    res.json({ inspections: result.rows });
  } catch (err) {
    console.error("Fetch inspections error:", err);
    res.status(500).json({ error: "Failed to fetch inspections" });
  }
});

// GET single inspection by ID (checked against assigned mine)
inspectionsRouter.get("/:id", authenticateUser, async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `SELECT i.*, m.name as mine_name, m.code as mine_code, m.coalfield, m.state, m.operator
       FROM inspections i
       JOIN mines m ON i.mine_id = m.id
       WHERE i.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Inspection record not found" });
    }

    const inspection = result.rows[0];

    // Check mine authorization
    if (req.user.role !== "ADMIN" && inspection.mine_id !== req.user.assignedMineId) {
      return res.status(403).json({
        error: "Access denied. You are only authorized to view inspections for your assigned mine.",
      });
    }

    res.json({ inspection });
  } catch (err) {
    console.error("Fetch inspection error:", err);
    res.status(500).json({ error: "Failed to fetch inspection" });
  }
});

// POST submit new inspection (strictly enforces inspector's assigned mine)
inspectionsRouter.post("/", authenticateUser, authorizeRole("ADMIN", "MINE_INSPECTOR", "MINE_MANAGER"), authorizeMineAccess(), async (req, res) => {
  const client = await pool.connect();
  try {
    const {
      inspection_date = new Date().toISOString().split("T")[0],
      shift = "General",
      category,
      findings = [],
      checklistItems,
      summary,
      recommendations,
      auto_create_violations = true,
    } = req.body;

    const targetMineId = req.scopedMineId;
    if (!targetMineId) {
      return res.status(400).json({ error: "Mine ID is required" });
    }

    // Verify target mine exists and is active (not decommissioned)
    const mineCheck = await client.query("SELECT id, status, name, code FROM mines WHERE id = $1", [targetMineId]);
    if (mineCheck.rows.length === 0) {
      return res.status(404).json({ error: "Mine not found" });
    }
    const mineRecord = mineCheck.rows[0];
    if (mineRecord.status === "Decommissioned" || mineRecord.status === "Inactive") {
      return res.status(403).json({
        error: `Cannot conduct inspection. Mine ${mineRecord.code} (${mineRecord.name}) has been decommissioned / deactivated by Admin. Operations are suspended.`,
      });
    }

    if (!category) {
      return res.status(400).json({ error: "Inspection category is required" });
    }

    const inspectorId = req.user.id;
    const inspectorName = req.user.name;

    const items = Array.isArray(checklistItems) && checklistItems.length > 0 ? checklistItems : findings;

    await client.query("BEGIN");

    // Calculate score dynamically based on checklist items
    let calculatedScore = 100.0;
    if (Array.isArray(items) && items.length > 0) {
      let totalPoints = 0;
      let earnedPoints = 0;
      for (const item of items) {
        totalPoints += 100;
        if (item.status === "compliant") {
          earnedPoints += item.score !== undefined ? Number(item.score) : 100;
        } else if (item.status === "partial") {
          earnedPoints += item.score !== undefined ? Number(item.score) : 50;
        } else {
          earnedPoints += 0;
        }
      }
      calculatedScore = totalPoints > 0 ? Number(((earnedPoints / totalPoints) * 100).toFixed(1)) : 100.0;
    }

    const countRes = await client.query("SELECT COUNT(*) FROM inspections");
    const count = parseInt(countRes.rows[0].count, 10) + 1;
    const randSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
    const inspectionNumber = `INS-${new Date().getFullYear()}-${String(count).padStart(4, "0")}-${randSuffix}`;

    const insertInspRes = await client.query(
      `INSERT INTO inspections (
         inspection_number, mine_id, inspector_id, inspector_name,
         inspection_date, shift, category, score, status, summary,
         findings, recommendations
      )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'COMPLETED', $9, $10, $11)
       RETURNING *`,
      [
        inspectionNumber,
        targetMineId,
        inspectorId,
        inspectorName,
        inspection_date,
        shift,
        category,
        calculatedScore,
        summary || `Field audit conducted for ${category}`,
        JSON.stringify(items),
        recommendations || "Corrective measures must be enacted within statutory timelines.",
      ]
    );

    const createdInspection = insertInspRes.rows[0];

    // Automatically create violations for non_compliant items
    const generatedViolations = [];
    if (auto_create_violations && Array.isArray(items)) {
      for (const finding of items) {
        if (finding.status === "non_compliant") {
          const vCountRes = await client.query("SELECT COUNT(*) FROM violations");
          const vCount = parseInt(vCountRes.rows[0].count, 10) + 1;
          const vRand = Math.random().toString(36).substring(2, 6).toUpperCase();
          const violationCode = `VIO-${new Date().getFullYear()}-${String(vCount).padStart(4, "0")}-${vRand}`;

          // Find regulation if rule_code provided
          let regulationId = null;
          if (finding.rule_code) {
            const regRes = await client.query(
              "SELECT id FROM compliance_regulations WHERE code = $1",
              [finding.rule_code]
            );
            if (regRes.rows.length > 0) {
              regulationId = regRes.rows[0].id;
            }
          }

          const dueDate = new Date();
          dueDate.setDate(dueDate.getDate() + 7);

          const vRes = await client.query(
            `INSERT INTO violations (
               violation_code, mine_id, regulation_id, inspection_id,
               title, category, severity, status, reported_date, due_date,
               description, corrective_action, assigned_to
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, 'OPEN', $8, $9, $10, $11, $12)
             RETURNING *`,
            [
              violationCode,
              targetMineId,
              regulationId,
              createdInspection.id,
              finding.item || `Compliance Breach in ${category}`,
              category,
              finding.severity || "High",
              inspection_date,
              dueDate.toISOString().split("T")[0],
              finding.notes || `Non-compliance identified during inspection ${inspectionNumber}`,
              recommendations || "Corrective action plan required from mine manager",
              "Mine Safety Officer",
            ]
          );
          generatedViolations.push(vRes.rows[0]);
        }
      }
    }

    await client.query("COMMIT");

    // Recalculate mine compliance score
    const updatedComplianceScore = await recalculateMineCompliance(targetMineId);

    res.status(201).json({
      inspection: createdInspection,
      generatedViolations,
      updatedComplianceScore,
    });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Create inspection error:", err);
    res.status(500).json({ error: "Failed to submit inspection" });
  } finally {
    client.release();
  }
});

// DELETE inspection (Admin only)
inspectionsRouter.delete("/:id", authenticateUser, authorizeRole("ADMIN"), async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query("DELETE FROM inspections WHERE id = $1 RETURNING id, mine_id", [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Inspection not found" });
    }
    await recalculateMineCompliance(result.rows[0].mine_id);
    res.json({ message: "Inspection deleted successfully", id });
  } catch (err) {
    console.error("Delete inspection error:", err);
    res.status(500).json({ error: "Failed to delete inspection" });
  }
});
