import { Router } from "express";
import { pool } from "../db/pool.js";
import { authenticateUser, authorizeMineAccess, authorizeRole } from "../middleware/auth.js";

export const analyticsRouter = Router();

const getDashboardHandler = async (req, res) => {
  try {
    const scopedMineId = req.scopedMineId; // Enforced by authorizeMineAccess for Manager and Inspector

    let mineWhereClause = "";
    const params = [];

    if (scopedMineId) {
      params.push(scopedMineId);
      mineWhereClause = ` WHERE id = $${params.length}`;
    }

    // 1. Mines Summary
    let minesRes;
    if (scopedMineId) {
      minesRes = await pool.query(
        `SELECT
           1::int AS total_mines,
           CASE WHEN status = 'Active' THEN 1 ELSE 0 END::int AS active_mines,
           CASE WHEN status = 'High Risk' THEN 1 ELSE 0 END::int AS high_risk_mines,
           CASE WHEN status = 'Under Maintenance' THEN 1 ELSE 0 END::int AS maintenance_mines,
           CASE WHEN status IN ('Decommissioned', 'Inactive') THEN 1 ELSE 0 END::int AS decommissioned_mines,
           COALESCE(capacity_mtpa, 0)::numeric AS total_capacity_mtpa,
           ROUND(COALESCE(compliance_score, 100), 1)::numeric AS avg_compliance_score,
           id, code, name, type, coalfield, state, operator, manager_name, status
         FROM mines
         WHERE id = $1`,
        [scopedMineId]
      );
    } else {
      minesRes = await pool.query(`
        SELECT
          COUNT(*)::int AS total_mines,
          COUNT(*) FILTER (WHERE status = 'Active')::int AS active_mines,
          COUNT(*) FILTER (WHERE status = 'High Risk')::int AS high_risk_mines,
          COUNT(*) FILTER (WHERE status = 'Under Maintenance')::int AS maintenance_mines,
          COUNT(*) FILTER (WHERE status IN ('Decommissioned', 'Inactive'))::int AS decommissioned_mines,
          COALESCE(SUM(capacity_mtpa) FILTER (WHERE status NOT IN ('Decommissioned', 'Inactive')), 0)::numeric AS total_capacity_mtpa,
          ROUND(COALESCE(AVG(compliance_score) FILTER (WHERE status NOT IN ('Decommissioned', 'Inactive')), 100), 1)::numeric AS avg_compliance_score
        FROM mines
      `);
    }

    // 2. Violations Breakdown
    let violationsQuery = `
      SELECT
        COUNT(*)::int AS total_violations,
        COUNT(*) FILTER (WHERE status IN ('OPEN', 'UNDER_INVESTIGATION', 'CAPA_PENDING'))::int AS open_violations,
        COUNT(*) FILTER (WHERE severity = 'Critical' AND status IN ('OPEN', 'UNDER_INVESTIGATION', 'CAPA_PENDING'))::int AS critical_violations,
        COUNT(*) FILTER (WHERE severity = 'High' AND status IN ('OPEN', 'UNDER_INVESTIGATION', 'CAPA_PENDING'))::int AS high_violations,
        COUNT(*) FILTER (WHERE severity = 'Medium' AND status IN ('OPEN', 'UNDER_INVESTIGATION', 'CAPA_PENDING'))::int AS medium_violations,
        COUNT(*) FILTER (WHERE severity = 'Low' AND status IN ('OPEN', 'UNDER_INVESTIGATION', 'CAPA_PENDING'))::int AS low_violations,
        COUNT(*) FILTER (WHERE status = 'RESOLVED' OR status = 'VERIFIED')::int AS resolved_violations
      FROM violations
    `;
    if (scopedMineId) {
      violationsQuery += ` WHERE mine_id = $1`;
    }
    const violationsRes = await pool.query(violationsQuery, scopedMineId ? [scopedMineId] : []);

    // 3. Inspections Summary
    let inspectionsQuery = `
      SELECT
        COUNT(*)::int AS total_inspections,
        ROUND(COALESCE(AVG(score), 100), 1)::numeric AS avg_inspection_score,
        COUNT(*) FILTER (WHERE inspection_date >= CURRENT_DATE - INTERVAL '30 days')::int AS inspections_last_30d
      FROM inspections
    `;
    if (scopedMineId) {
      inspectionsQuery += ` WHERE mine_id = $1`;
    }
    const inspectionsRes = await pool.query(inspectionsQuery, scopedMineId ? [scopedMineId] : []);

    // 4. Category-Wise Compliance / Violations Distribution
    let catQuery = `
      SELECT
        category,
        COUNT(*)::int AS total_issues,
        COUNT(*) FILTER (WHERE status IN ('OPEN', 'UNDER_INVESTIGATION', 'CAPA_PENDING'))::int AS open_issues,
        COUNT(*) FILTER (WHERE severity = 'Critical')::int AS critical_count
      FROM violations
    `;
    if (scopedMineId) {
      catQuery += ` WHERE mine_id = $1`;
    }
    catQuery += ` GROUP BY category ORDER BY open_issues DESC, total_issues DESC`;
    const categoryStatsRes = await pool.query(catQuery, scopedMineId ? [scopedMineId] : []);

    // 5. Telemetry Alerts & Latest Sensor Status
    let telemetryQuery;
    if (scopedMineId) {
      telemetryQuery = `
        SELECT
          st.id, st.mine_id, st.sensor_code, st.location_name, st.status,
          st.methane_ch4, st.carbon_monoxide_co, st.pm10, st.pm25, st.water_ph,
          st.ambient_noise_db, st.temperature_c, st.humidity_pct, st.recorded_at, st.breach_details,
          m.name as mine_name, m.code as mine_code, m.type as mine_type
        FROM sensor_telemetry st
        JOIN mines m ON st.mine_id = m.id
        WHERE st.mine_id = $1
        ORDER BY st.recorded_at DESC
        LIMIT 6
      `;
    } else {
      telemetryQuery = `
        SELECT DISTINCT ON (st.mine_id)
          st.id, st.mine_id, st.sensor_code, st.location_name, st.status,
          st.methane_ch4, st.carbon_monoxide_co, st.pm10, st.pm25, st.water_ph,
          st.ambient_noise_db, st.temperature_c, st.humidity_pct, st.recorded_at, st.breach_details,
          m.name as mine_name, m.code as mine_code, m.type as mine_type
        FROM sensor_telemetry st
        JOIN mines m ON st.mine_id = m.id
        ORDER BY st.mine_id, st.recorded_at DESC
      `;
    }
    const telemetryAlertsRes = await pool.query(telemetryQuery, scopedMineId ? [scopedMineId] : []);

    const latestSensorStatus = telemetryAlertsRes.rows;
    const warningSensors = latestSensorStatus.filter((s) => s.status === "WARNING").length;
    const criticalSensors = latestSensorStatus.filter((s) => s.status === "CRITICAL_ALERT").length;

    // 6. Recent high-priority action items
    let urgentQuery = `
      SELECT v.*, m.name as mine_name, m.code as mine_code
      FROM violations v
      JOIN mines m ON v.mine_id = m.id
      WHERE v.status IN ('OPEN', 'UNDER_INVESTIGATION', 'CAPA_PENDING')
    `;
    if (scopedMineId) {
      urgentQuery += ` AND v.mine_id = $1`;
    }
    urgentQuery += `
      ORDER BY CASE v.severity WHEN 'Critical' THEN 1 WHEN 'High' THEN 2 WHEN 'Medium' THEN 3 ELSE 4 END, v.reported_date DESC
      LIMIT 5
    `;
    const urgentActionRes = await pool.query(urgentQuery, scopedMineId ? [scopedMineId] : []);

    // 7. Recent Inspections list
    let recentInspQuery = `
      SELECT i.*, m.name as mine_name, m.code as mine_code
      FROM inspections i
      JOIN mines m ON i.mine_id = m.id
    `;
    if (scopedMineId) {
      recentInspQuery += ` WHERE i.mine_id = $1`;
    }
    recentInspQuery += ` ORDER BY i.inspection_date DESC, i.id DESC LIMIT 5`;
    const recentInspectionsRes = await pool.query(recentInspQuery, scopedMineId ? [scopedMineId] : []);

    res.json({
      scopedMineId: scopedMineId || null,
      mines: minesRes.rows[0],
      violations: violationsRes.rows[0],
      inspections: inspectionsRes.rows[0],
      categories: categoryStatsRes.rows,
      telemetrySummary: {
        totalMonitored: latestSensorStatus.length,
        warningCount: warningSensors,
        criticalCount: criticalSensors,
        latestSensors: latestSensorStatus,
      },
      urgentActions: urgentActionRes.rows,
      recentInspections: recentInspectionsRes.rows,
    });
  } catch (err) {
    console.error("Dashboard analytics error:", err);
    res.status(500).json({ error: "Failed to generate dashboard analytics" });
  }
};

analyticsRouter.get("/", authenticateUser, authorizeMineAccess(), getDashboardHandler);
analyticsRouter.get("/dashboard", authenticateUser, authorizeMineAccess(), getDashboardHandler);

// Admin-restricted statutory audit trail endpoint
analyticsRouter.get("/audit-logs", authenticateUser, authorizeRole("ADMIN"), async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 50, 200);
    const result = await pool.query(
      `SELECT al.*, u.name as user_name, u.email as user_email, u.role as user_role
       FROM audit_logs al
       LEFT JOIN users u ON al.user_id = u.id
       ORDER BY al.created_at DESC
       LIMIT $1`,
      [limit]
    );
    res.json({ auditLogs: result.rows });
  } catch (err) {
    console.error("Failed to fetch audit logs:", err);
    res.status(500).json({ error: "Failed to fetch audit logs" });
  }
});
