import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { pool } from "../db/pool.js";

// Helper to normalize role to standard uppercase
export function normalizeRole(role) {
  if (!role) return "MINE_INSPECTOR";
  const r = String(role).toUpperCase();
  if (r.includes("ADMIN")) return "ADMIN";
  if (r.includes("MANAGER")) return "MINE_MANAGER";
  if (r.includes("INSPECTOR")) return "MINE_INSPECTOR";
  return r;
}

/**
 * Middleware to authenticate requests via JWT Bearer token
 * and attach full user profile including assigned mine details.
 */
export async function authenticateUser(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing or invalid authorization token" });
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, env.jwtSecret);

    const result = await pool.query(
      `SELECT
         u.id,
         u.employee_id,
         u.name,
         u.email,
         u.role,
         u.assigned_mine_id,
         u.organization,
         u.phone,
         u.status,
         u.is_active,
         m.code as assigned_mine_code,
         m.name as assigned_mine_name,
         m.type as assigned_mine_type,
         m.coalfield as assigned_mine_coalfield,
         m.operator as assigned_mine_operator,
         m.compliance_score as assigned_mine_compliance_score
       FROM users u
       LEFT JOIN mines m ON u.assigned_mine_id = m.id
       WHERE u.id = $1`,
      [decoded.userId]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: "User account not found" });
    }

    const user = result.rows[0];

    if (!user.is_active || (user.status && user.status.toUpperCase() === "INACTIVE")) {
      return res.status(403).json({ error: "User account has been deactivated by administrator" });
    }

    user.role = normalizeRole(user.role);

    req.user = {
      id: user.id,
      employeeId: user.employee_id,
      name: user.name,
      email: user.email,
      role: user.role,
      assignedMineId: user.assigned_mine_id,
      assignedMine: user.assigned_mine_id
        ? {
            id: user.assigned_mine_id,
            code: user.assigned_mine_code,
            name: user.assigned_mine_name,
            type: user.assigned_mine_type,
            coalfield: user.assigned_mine_coalfield,
            operator: user.assigned_mine_operator,
            complianceScore: user.assigned_mine_compliance_score,
          }
        : null,
      organization: user.organization,
      phone: user.phone,
      status: user.status || "ACTIVE",
    };

    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

// Alias requireAuth to authenticateUser
export const requireAuth = authenticateUser;

/**
 * Middleware to restrict endpoints to specific roles.
 * Admins are permitted unless explicitly excluded.
 */
export function authorizeRole(...allowedRoles) {
  const normalizedAllowed = allowedRoles.map(normalizeRole);

  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Authentication required" });
    }

    const userRole = normalizeRole(req.user.role);

    if (userRole === "ADMIN") {
      return next();
    }

    if (!normalizedAllowed.includes(userRole)) {
      return res.status(403).json({
        error: `Access denied. Requires one of: ${allowedRoles.join(", ")}`,
      });
    }

    next();
  };
}

// Alias requireRole to authorizeRole
export const requireRole = authorizeRole;

/**
 * Middleware to enforce strict mine-level data isolation.
 * If user is MINE_MANAGER or MINE_INSPECTOR:
 * - Validates that any requested mine matches their assigned mine.
 * - If user requests another mine's ID or code, immediately returns 403 Forbidden.
 * - Injects/overrides req.scopedMineId with their assigned mine ID.
 * - Overrides req.body.mine_id to prevent frontend spoofing.
 */
export function authorizeMineAccess(options = {}) {
  const { paramName = "mine_id", checkParamId = false } = options;

  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Authentication required" });
    }

    const userRole = normalizeRole(req.user.role);

    // ADMIN has full access across all mines
    if (userRole === "ADMIN") {
      const requestedMineId = req.query.mine_id || req.params[paramName] || (checkParamId ? req.params.id : null);
      if (requestedMineId && requestedMineId !== "ALL") {
        // Resolve numeric ID if passed code
        if (isNaN(Number(requestedMineId))) {
          const mRes = await pool.query("SELECT id FROM mines WHERE UPPER(code) = $1", [String(requestedMineId).trim().toUpperCase()]);
          req.scopedMineId = mRes.rows[0]?.id || null;
        } else {
          req.scopedMineId = Number(requestedMineId);
        }
      } else {
        req.scopedMineId = null; // ALL
      }
      return next();
    }

    // MINE_MANAGER and MINE_INSPECTOR must have an assigned mine
    if (!req.user.assignedMineId) {
      return res.status(403).json({
        error: "Access denied. No coal mine is currently assigned to your account.",
      });
    }

    const assignedId = Number(req.user.assignedMineId);
    const assignedCode = req.user.assignedMine?.code;

    // Check if client explicitly requested another mine in params or query
    const rawRequestedId =
      req.params[paramName] ||
      (checkParamId ? req.params.id : null) ||
      req.query.mine_id ||
      req.query.mineId ||
      req.query.mine;

    if (rawRequestedId && rawRequestedId !== "ALL") {
      let requestedNumericId = null;

      if (!isNaN(Number(rawRequestedId))) {
        requestedNumericId = Number(rawRequestedId);
      } else {
        // Look up by mine code
        const mRes = await pool.query("SELECT id FROM mines WHERE code = $1", [String(rawRequestedId).trim().toUpperCase()]);
        if (mRes.rows.length > 0) {
          requestedNumericId = mRes.rows[0].id;
        } else {
          return res.status(404).json({ error: "Specified mine does not exist" });
        }
      }

      if (requestedNumericId !== assignedId) {
        return res.status(403).json({
          error: "Forbidden: You are only authorized to access data for your assigned coal mine.",
        });
      }
    }

    // Lock scoped mine ID to user's assigned mine
    req.scopedMineId = assignedId;

    // In POST/PUT requests, ignore client-provided mine_id and force user's assignedMineId
    if (req.body && typeof req.body === "object") {
      req.body.mine_id = assignedId;
      req.body.mineId = assignedId;
      if (assignedCode) {
        req.body.mineCode = assignedCode;
      }
    }

    next();
  };
}
