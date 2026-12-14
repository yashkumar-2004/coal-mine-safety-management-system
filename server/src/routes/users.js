import { Router } from "express";
import bcrypt from "bcryptjs";
import { pool } from "../db/pool.js";
import { authenticateUser, authorizeRole, normalizeRole } from "../middleware/auth.js";

export const usersRouter = Router();

// Apply auth & Admin-only role check to all /api/users routes
usersRouter.use(authenticateUser);

// GET /api/users (Admin can view all users, Manager/Inspector can view users in their mine)
usersRouter.get("/", async (req, res) => {
  try {
    const isUserAdmin = req.user.role === "ADMIN";

    let query = `
      SELECT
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
        u.created_at,
        u.updated_at,
        m.code as assigned_mine_code,
        m.name as assigned_mine_name
      FROM users u
      LEFT JOIN mines m ON u.assigned_mine_id = m.id
    `;
    const params = [];

    if (!isUserAdmin) {
      params.push(req.user.assignedMineId);
      query += ` WHERE u.assigned_mine_id = $${params.length}`;
    }

    query += ` ORDER BY u.id ASC`;

    const result = await pool.query(query, params);

    const users = result.rows.map((u) => ({
      id: u.id,
      employeeId: u.employee_id,
      name: u.name,
      email: u.email,
      role: normalizeRole(u.role),
      assignedMineId: u.assigned_mine_id,
      assignedMineCode: u.assigned_mine_code,
      assignedMineName: u.assigned_mine_name,
      organization: u.organization,
      phone: u.phone,
      status: u.status || (u.is_active ? "ACTIVE" : "INACTIVE"),
      createdAt: u.created_at,
      updatedAt: u.updated_at,
    }));

    res.json({ users });
  } catch (err) {
    console.error("Get users error:", err);
    res.status(500).json({ error: "Failed to fetch users" });
  }
});

// POST /api/users (Admin only)
usersRouter.post("/", authorizeRole("ADMIN"), async (req, res) => {
  try {
    const {
      employeeId,
      name,
      email,
      password = "password123",
      role = "MINE_INSPECTOR",
      assignedMineId,
      organization = "Coal India Ltd / DGMS",
      phone,
      status = "ACTIVE",
    } = req.body;

    if (!name || !email) {
      return res.status(400).json({ error: "Name and email are required" });
    }

    const normalizedRole = normalizeRole(role);

    // Auto-generate employeeId if not given
    let empId = employeeId ? employeeId.trim().toUpperCase() : null;
    if (!empId) {
      const prefix = normalizedRole === "ADMIN" ? "EMP" : normalizedRole === "MINE_MANAGER" ? "MGR" : "INS";
      const countRes = await pool.query("SELECT COUNT(*) FROM users");
      empId = `${prefix}${String(parseInt(countRes.rows[0].count, 10) + 1).padStart(3, "0")}`;
    }

    // Resolve assigned mine id
    let resolvedMineId = null;
    if (assignedMineId) {
      if (!isNaN(Number(assignedMineId))) {
        resolvedMineId = Number(assignedMineId);
      } else {
        const mRes = await pool.query("SELECT id FROM mines WHERE code = $1", [String(assignedMineId).trim()]);
        resolvedMineId = mRes.rows[0]?.id || null;
      }
    }

    const password_hash = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users (employee_id, name, email, password_hash, role, assigned_mine_id, organization, phone, status, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id, employee_id, name, email, role, assigned_mine_id, organization, phone, status, created_at`,
      [
        empId,
        name.trim(),
        email.toLowerCase().trim(),
        password_hash,
        normalizedRole,
        resolvedMineId,
        organization,
        phone,
        status,
        status === "ACTIVE",
      ]
    );

    res.status(201).json({ user: result.rows[0] });
  } catch (err) {
    console.error("Create user error:", err);
    if (err.code === "23505") {
      return res.status(409).json({ error: "Email or Employee ID already exists" });
    }
    res.status(500).json({ error: "Failed to create user" });
  }
});

// PUT /api/users/:id (Admin only: assign/reassign mine, change role, status)
usersRouter.put("/:id", authorizeRole("ADMIN"), async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      role,
      assignedMineId,
      organization,
      phone,
      status,
      employeeId,
    } = req.body;

    let normalizedRole = role ? normalizeRole(role) : undefined;

    let resolvedMineId = undefined;
    if (assignedMineId !== undefined) {
      if (assignedMineId === null || assignedMineId === "" || assignedMineId === "NONE") {
        resolvedMineId = null;
      } else if (!isNaN(Number(assignedMineId))) {
        resolvedMineId = Number(assignedMineId);
      } else {
        const mRes = await pool.query("SELECT id FROM mines WHERE code = $1", [String(assignedMineId).trim()]);
        resolvedMineId = mRes.rows[0]?.id || null;
      }
    }

    const isActive = status !== undefined ? status === "ACTIVE" : undefined;

    const result = await pool.query(
      `UPDATE users
       SET name = COALESCE($1, name),
           role = COALESCE($2, role),
           assigned_mine_id = CASE WHEN $3::boolean THEN $4::integer ELSE assigned_mine_id END,
           organization = COALESCE($5, organization),
           phone = COALESCE($6, phone),
           status = COALESCE($7, status),
           is_active = COALESCE($8, is_active),
           employee_id = COALESCE($9, employee_id),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $10
       RETURNING id, employee_id, name, email, role, assigned_mine_id, organization, phone, status, is_active, updated_at`,
      [
        name,
        normalizedRole,
        assignedMineId !== undefined,
        resolvedMineId,
        organization,
        phone,
        status,
        isActive,
        employeeId,
        id,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    // Fetch updated user with mine code & name
    const updatedUserRes = await pool.query(
      `SELECT u.*, m.code as assigned_mine_code, m.name as assigned_mine_name
       FROM users u
       LEFT JOIN mines m ON u.assigned_mine_id = m.id
       WHERE u.id = $1`,
      [id]
    );

    res.json({ user: updatedUserRes.rows[0] });
  } catch (err) {
    console.error("Update user error:", err);
    res.status(500).json({ error: "Failed to update user" });
  }
});

// PATCH /api/users/:id/status (Admin only: activate/deactivate user)
usersRouter.patch("/:id/status", authorizeRole("ADMIN"), async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!status || !["ACTIVE", "INACTIVE"].includes(status.toUpperCase())) {
      return res.status(400).json({ error: "Status must be ACTIVE or INACTIVE" });
    }

    const newStatus = status.toUpperCase();
    const isActive = newStatus === "ACTIVE";

    const result = await pool.query(
      `UPDATE users
       SET status = $1, is_active = $2, updated_at = CURRENT_TIMESTAMP
       WHERE id = $3
       RETURNING id, employee_id, name, email, role, status, is_active`,
      [newStatus, isActive, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json({ user: result.rows[0] });
  } catch (err) {
    console.error("Update user status error:", err);
    res.status(500).json({ error: "Failed to update user status" });
  }
});
