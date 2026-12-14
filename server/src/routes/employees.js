import { Router } from "express";
import { pool } from "../db/pool.js";
import { authenticateUser, authorizeRole, normalizeRole } from "../middleware/auth.js";

export const employeesRouter = Router();

// All employee registry management routes require Admin authorization
employeesRouter.use(authenticateUser, authorizeRole("ADMIN"));

// GET /api/employees - List all employees with user account registration status
employeesRouter.get("/", async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         er.id,
         er.employee_id,
         er.name,
         er.role,
         er.assigned_mine_id,
         er.employment_status,
         er.created_at,
         er.updated_at,
         m.code as assigned_mine_code,
         m.name as assigned_mine_name,
         u.id as user_account_id,
         u.email as user_email,
         u.status as user_account_status,
         u.is_active as user_account_is_active,
         u.created_at as user_created_at
       FROM employee_registry er
       LEFT JOIN mines m ON er.assigned_mine_id = m.id
       LEFT JOIN users u ON UPPER(u.employee_id) = UPPER(er.employee_id)
       ORDER BY er.id ASC`
    );

    const employees = result.rows.map((r) => ({
      id: r.id,
      employeeId: r.employee_id,
      name: r.name,
      role: normalizeRole(r.role),
      assignedMineId: r.assigned_mine_id,
      assignedMineCode: r.assigned_mine_code,
      assignedMineName: r.assigned_mine_name,
      employmentStatus: r.employment_status || "ACTIVE",
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      isRegistered: Boolean(r.user_account_id),
      userAccountId: r.user_account_id || null,
      userEmail: r.user_email || null,
      userAccountStatus: r.user_account_status || (r.user_account_is_active ? "ACTIVE" : "INACTIVE"),
    }));

    res.json({ employees });
  } catch (err) {
    console.error("Fetch employees error:", err);
    res.status(500).json({ error: "Failed to fetch employee registry" });
  }
});

// POST /api/employees - Admin adds a new authorized employee to Employee Registry
employeesRouter.post("/", async (req, res) => {
  try {
    const {
      employeeId,
      name,
      role = "MINE_INSPECTOR",
      assignedMineId,
      employmentStatus = "ACTIVE",
    } = req.body;

    if (!employeeId || !employeeId.trim()) {
      return res.status(400).json({ error: "Employee ID is required" });
    }

    if (!name || !name.trim()) {
      return res.status(400).json({ error: "Employee name is required" });
    }

    const trimmedEmpId = employeeId.trim().toUpperCase();
    const trimmedName = name.trim();
    const normalizedRole = normalizeRole(role);

    // Resolve assigned mine id
    let resolvedMineId = null;
    if (normalizedRole !== "ADMIN" && assignedMineId) {
      if (!isNaN(Number(assignedMineId))) {
        resolvedMineId = Number(assignedMineId);
      } else {
        const mRes = await pool.query("SELECT id FROM mines WHERE code = $1", [String(assignedMineId).trim()]);
        resolvedMineId = mRes.rows[0]?.id || null;
      }
    }

    const insertRes = await pool.query(
      `INSERT INTO employee_registry (employee_id, name, role, assigned_mine_id, employment_status)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        trimmedEmpId,
        trimmedName,
        normalizedRole,
        resolvedMineId,
        employmentStatus.toUpperCase(),
      ]
    );

    const created = insertRes.rows[0];

    // Fetch mine info for response
    let assignedMine = null;
    if (created.assigned_mine_id) {
      const mRes = await pool.query("SELECT id, code, name FROM mines WHERE id = $1", [created.assigned_mine_id]);
      assignedMine = mRes.rows[0] || null;
    }

    res.status(201).json({
      employee: {
        id: created.id,
        employeeId: created.employee_id,
        name: created.name,
        role: created.role,
        assignedMineId: created.assigned_mine_id,
        assignedMineCode: assignedMine?.code || null,
        assignedMineName: assignedMine?.name || null,
        employmentStatus: created.employment_status,
        createdAt: created.created_at,
      },
    });
  } catch (err) {
    console.error("Create employee error:", err);
    if (err.code === "23505") {
      return res.status(409).json({ error: "An employee with this Employee ID already exists in the registry" });
    }
    res.status(500).json({ error: "Failed to add employee to registry" });
  }
});

// PUT /api/employees/:id - Admin updates an employee in the registry
employeesRouter.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      role,
      assignedMineId,
      employmentStatus,
    } = req.body;

    let normalizedRole = role ? normalizeRole(role) : undefined;

    let resolvedMineId = undefined;
    if (assignedMineId !== undefined) {
      if (assignedMineId === null || assignedMineId === "" || assignedMineId === "NONE" || normalizedRole === "ADMIN") {
        resolvedMineId = null;
      } else if (!isNaN(Number(assignedMineId))) {
        resolvedMineId = Number(assignedMineId);
      } else {
        const mRes = await pool.query("SELECT id FROM mines WHERE code = $1", [String(assignedMineId).trim()]);
        resolvedMineId = mRes.rows[0]?.id || null;
      }
    }

    const normStatus = employmentStatus ? employmentStatus.toUpperCase() : undefined;

    const result = await pool.query(
      `UPDATE employee_registry
       SET name = COALESCE($1, name),
           role = COALESCE($2, role),
           assigned_mine_id = CASE WHEN $3::boolean THEN $4::integer ELSE assigned_mine_id END,
           employment_status = COALESCE($5, employment_status),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $6
       RETURNING *`,
      [
        name ? name.trim() : null,
        normalizedRole,
        assignedMineId !== undefined,
        resolvedMineId,
        normStatus,
        id,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Employee record not found" });
    }

    const updatedEmployee = result.rows[0];

    // Synchronize corresponding user in `users` table if exists
    await pool.query(
      `UPDATE users
       SET name = COALESCE($1, name),
           role = COALESCE($2, role),
           assigned_mine_id = CASE WHEN $3::boolean THEN $4::integer ELSE assigned_mine_id END,
           status = COALESCE($5, status),
           is_active = CASE WHEN $5 IS NOT NULL THEN ($5 = 'ACTIVE') ELSE is_active END,
           updated_at = CURRENT_TIMESTAMP
       WHERE UPPER(employee_id) = UPPER($6)`,
      [
        name ? name.trim() : null,
        normalizedRole,
        assignedMineId !== undefined,
        resolvedMineId,
        normStatus,
        updatedEmployee.employee_id,
      ]
    );

    res.json({ employee: updatedEmployee });
  } catch (err) {
    console.error("Update employee error:", err);
    res.status(500).json({ error: "Failed to update employee in registry" });
  }
});

// PATCH /api/employees/:id/status - Toggle employee status (ACTIVE/INACTIVE)
employeesRouter.patch("/:id/status", async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!status || !["ACTIVE", "INACTIVE"].includes(status.toUpperCase())) {
      return res.status(400).json({ error: "Status must be ACTIVE or INACTIVE" });
    }

    const newStatus = status.toUpperCase();

    const result = await pool.query(
      `UPDATE employee_registry
       SET employment_status = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING *`,
      [newStatus, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Employee record not found" });
    }

    const employee = result.rows[0];

    // Synchronize user account status
    await pool.query(
      `UPDATE users
       SET status = $1, is_active = $2, updated_at = CURRENT_TIMESTAMP
       WHERE UPPER(employee_id) = UPPER($3)`,
      [newStatus, newStatus === "ACTIVE", employee.employee_id]
    );

    res.json({ employee });
  } catch (err) {
    console.error("Update employee status error:", err);
    res.status(500).json({ error: "Failed to update employee status" });
  }
});

// DELETE /api/employees/:id - Delete employee from registry
employeesRouter.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const empRes = await pool.query("SELECT employee_id FROM employee_registry WHERE id = $1", [id]);
    if (empRes.rows.length === 0) {
      return res.status(404).json({ error: "Employee not found" });
    }

    const empId = empRes.rows[0].employee_id;

    // Check if user account exists
    const userRes = await pool.query("SELECT id FROM users WHERE UPPER(employee_id) = UPPER($1)", [empId]);
    if (userRes.rows.length > 0) {
      return res.status(400).json({
        error: "Cannot delete employee because a registered user account is currently linked to this Employee ID. Deactivate the employee instead.",
      });
    }

    await pool.query("DELETE FROM employee_registry WHERE id = $1", [id]);

    res.json({ message: "Employee removed from registry successfully", id });
  } catch (err) {
    console.error("Delete employee error:", err);
    res.status(500).json({ error: "Failed to delete employee" });
  }
});
