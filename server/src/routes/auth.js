import bcrypt from "bcryptjs";
import { Router } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { pool } from "../db/pool.js";
import { authenticateUser, authorizeRole, normalizeRole } from "../middleware/auth.js";

export const authRouter = Router();

// Login
authRouter.post("/login", async (req, res) => {
  const { email, password, employeeId, identifier, emailOrId } = req.body;
  const loginIdentifier = (identifier || emailOrId || email || employeeId || "").trim();

  if (!loginIdentifier || !password) {
    return res.status(400).json({ error: "Email or Employee ID, and password are required" });
  }

  try {
    const result = await pool.query(
      `SELECT
         u.id, u.employee_id, u.name, u.email, u.password_hash, u.role,
         u.assigned_mine_id, u.organization, u.phone, u.status, u.is_active,
         m.code as assigned_mine_code, m.name as assigned_mine_name, m.type as assigned_mine_type,
         m.coalfield as assigned_mine_coalfield, m.operator as assigned_mine_operator,
         m.compliance_score as assigned_mine_compliance_score
       FROM users u
       LEFT JOIN mines m ON u.assigned_mine_id = m.id
       WHERE LOWER(u.email) = LOWER($1) OR UPPER(u.employee_id) = UPPER($1)`,
      [loginIdentifier]
    );

    // Generic error message for unknown user or bad password to prevent enumeration
    if (result.rows.length === 0) {
      return res.status(401).json({ error: "Invalid Employee ID/email or password." });
    }

    const user = result.rows[0];

    if (!user.is_active || (user.status && user.status.toUpperCase() === "INACTIVE")) {
      return res.status(403).json({ error: "Your account is inactive. Please contact administrator." });
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: "Invalid Employee ID/email or password." });
    }

    const role = normalizeRole(user.role);

    const token = jwt.sign(
      { userId: user.id, role, employeeId: user.employee_id },
      env.jwtSecret,
      { expiresIn: "7d" }
    );

    const userResponse = {
      id: user.id,
      employeeId: user.employee_id,
      name: user.name,
      email: user.email,
      role,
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

    res.json({
      token,
      user: userResponse,
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Internal server error during login" });
  }
});

// Signup / Registration (Database-backed; Admin creates directly, Mine personnel verified via Employee Registry)
const handleSignup = async (req, res) => {
  const { name, email, employeeId, password, confirmPassword, role } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({ error: "Full Name is required" });
  }
  if (!email || !email.trim()) {
    return res.status(400).json({ error: "Work Email is required" });
  }
  if (!password) {
    return res.status(400).json({ error: "Password is required" });
  }
  if (confirmPassword !== undefined && password !== confirmPassword) {
    return res.status(400).json({ error: "Passwords do not match" });
  }

  const trimmedEmail = email.trim().toLowerCase();
  const trimmedName = name.trim();
  const requestedRole = role ? normalizeRole(role) : null;
  const isAdminSignup = requestedRole === "ADMIN";

  try {
    // Check if email is already registered in Users
    const existingEmailUser = await pool.query(
      "SELECT id FROM users WHERE LOWER(email) = $1",
      [trimmedEmail]
    );
    if (existingEmailUser.rows.length > 0) {
      return res.status(409).json({
        error: "This email is already registered. Please login using your existing account.",
      });
    }

    if (isAdminSignup) {
      // Admin Signup: No employee ID required from user
      let adminEmpId = (employeeId || "").trim().toUpperCase();
      if (!adminEmpId) {
        const randNum = Math.floor(1000 + Math.random() * 9000);
        adminEmpId = `ADM-${randNum}`;
      }

      // Verify adminEmpId uniqueness
      const existingEmpUser = await pool.query(
        "SELECT id FROM users WHERE UPPER(employee_id) = $1",
        [adminEmpId]
      );
      if (existingEmpUser.rows.length > 0) {
        if (employeeId) {
          return res.status(409).json({
            error: "This Employee ID is already registered. Please login using your existing account.",
          });
        }
        adminEmpId = `ADM-${Date.now().toString().slice(-4)}${Math.floor(10 + Math.random() * 90)}`;
      }

      const password_hash = await bcrypt.hash(password, 10);

      const insertRes = await pool.query(
        `INSERT INTO users (employee_id, name, email, password_hash, role, assigned_mine_id, organization, phone, status, is_active)
         VALUES ($1, $2, $3, $4, 'ADMIN', NULL, 'Coal India Ltd / DGMS (National Headquarters)', $5, 'ACTIVE', TRUE)
         RETURNING id, employee_id, name, email, role, assigned_mine_id, organization, phone, status, created_at`,
        [
          adminEmpId,
          trimmedName,
          trimmedEmail,
          password_hash,
          req.body.phone || null,
        ]
      );

      const newUser = insertRes.rows[0];

      // Upsert into employee_registry so the admin appears in the registry
      try {
        await pool.query(
          `INSERT INTO employee_registry (employee_id, name, role, assigned_mine_id, employment_status)
           VALUES ($1, $2, 'ADMIN', NULL, 'ACTIVE')
           ON CONFLICT (employee_id) DO NOTHING`,
          [adminEmpId, trimmedName]
        );
      } catch (regErr) {
        console.warn("Registry sync for admin skipped:", regErr.message);
      }

      const token = jwt.sign(
        { userId: newUser.id, role: newUser.role, employeeId: newUser.employee_id },
        env.jwtSecret,
        { expiresIn: "7d" }
      );

      const userResponse = {
        id: newUser.id,
        employeeId: newUser.employee_id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        assignedMineId: null,
        assignedMine: null,
        organization: newUser.organization,
        phone: newUser.phone,
        status: newUser.status,
      };

      return res.status(201).json({
        message: "Administrator account created successfully. You can now login using your email or Employee ID and password.",
        token,
        user: userResponse,
      });
    }

    // For Mine Manager / Mine Inspector / Employees: Employee ID is strictly required & verified against registry
    if (!employeeId || !employeeId.trim()) {
      return res.status(400).json({ error: "Employee ID is required" });
    }

    const trimmedEmpId = employeeId.trim().toUpperCase();

    // 1. Search Employee Registry (source of truth for identity, role, assigned mine)
    const empRes = await pool.query(
      `SELECT er.*, m.code as mine_code, m.name as mine_name, m.type as mine_type,
              m.coalfield as mine_coalfield, m.operator as mine_operator,
              m.compliance_score as mine_compliance_score
       FROM employee_registry er
       LEFT JOIN mines m ON er.assigned_mine_id = m.id
       WHERE UPPER(er.employee_id) = $1`,
      [trimmedEmpId]
    );

    if (empRes.rows.length === 0) {
      return res.status(400).json({
        error: "Invalid Employee ID. You are not registered as an authorized COALGUARD employee.",
      });
    }

    const employee = empRes.rows[0];

    // 2. Verify employment status is ACTIVE
    if (employee.employment_status && employee.employment_status.toUpperCase() !== "ACTIVE") {
      return res.status(403).json({
        error: "Your employment status is inactive. Please contact administrator.",
      });
    }

    // 3. Name verification: case-insensitive comparison, trimmed
    if (employee.name.trim().toLowerCase() !== trimmedName.toLowerCase()) {
      return res.status(400).json({
        error: "The entered name does not match the authorized employee record for this Employee ID.",
      });
    }

    // 4. Check if Employee ID is already registered in Users
    const existingEmpUser = await pool.query(
      "SELECT id FROM users WHERE UPPER(employee_id) = $1",
      [trimmedEmpId]
    );
    if (existingEmpUser.rows.length > 0) {
      return res.status(409).json({
        error: "This Employee ID is already registered. Please login using your existing account.",
      });
    }

    // 5. Role and assignedMineId MUST come from Employee Registry database (never trust client)
    const assignedMineId = employee.assigned_mine_id;
    const role = normalizeRole(employee.role);

    // 6. Hash password
    const password_hash = await bcrypt.hash(password, 10);

    // 7. Create user record
    const insertRes = await pool.query(
      `INSERT INTO users (employee_id, name, email, password_hash, role, assigned_mine_id, organization, phone, status, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, 'Coal India Ltd / DGMS', $7, 'ACTIVE', TRUE)
       RETURNING id, employee_id, name, email, role, assigned_mine_id, organization, phone, status, created_at`,
      [
        employee.employee_id,
        employee.name,
        trimmedEmail,
        password_hash,
        role,
        assignedMineId,
        req.body.phone || null,
      ]
    );

    const newUser = insertRes.rows[0];

    const token = jwt.sign(
      { userId: newUser.id, role: newUser.role, employeeId: newUser.employee_id },
      env.jwtSecret,
      { expiresIn: "7d" }
    );

    const userResponse = {
      id: newUser.id,
      employeeId: newUser.employee_id,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role,
      assignedMineId: newUser.assigned_mine_id,
      assignedMine: employee.assigned_mine_id
        ? {
            id: employee.assigned_mine_id,
            code: employee.mine_code,
            name: employee.mine_name,
            type: employee.mine_type,
            coalfield: employee.mine_coalfield,
            operator: employee.mine_operator,
            complianceScore: employee.mine_compliance_score,
          }
        : null,
      organization: newUser.organization,
      phone: newUser.phone,
      status: newUser.status,
    };

    res.status(201).json({
      message: "Account created successfully. You can now login using your Employee ID/email and password.",
      token,
      user: userResponse,
    });
  } catch (err) {
    console.error("Signup error:", err);
    res.status(500).json({ error: "Failed to create account. Please try again." });
  }
};

authRouter.post("/signup", handleSignup);
authRouter.post("/register", handleSignup);

// Forgot Password: verify user exists
authRouter.post("/forgot-password", async (req, res) => {
  const { email } = req.body;
  if (!email || !email.trim()) {
    return res.status(400).json({ error: "Work email is required" });
  }

  try {
    const userRes = await pool.query(
      "SELECT id, email, name, status, is_active FROM users WHERE LOWER(email) = LOWER($1)",
      [email.trim()]
    );

    if (userRes.rows.length === 0) {
      return res.status(404).json({ error: "No account found matching this email address" });
    }

    const user = userRes.rows[0];
    if (!user.is_active || (user.status && user.status.toUpperCase() === "INACTIVE")) {
      return res.status(403).json({ error: "Account is inactive. Please contact administrator." });
    }

    res.json({
      message: "Password reset request approved. You may now enter your new password.",
      email: user.email,
    });
  } catch (err) {
    console.error("Forgot password error:", err);
    res.status(500).json({ error: "Failed to process password reset request" });
  }
});

// Reset Password: update password hash in users table
authRouter.post("/reset-password", async (req, res) => {
  const { email, password, newPassword, confirmPassword } = req.body;
  const targetPass = password || newPassword;

  if (!email || !email.trim()) {
    return res.status(400).json({ error: "Work email is required" });
  }
  if (!targetPass) {
    return res.status(400).json({ error: "New password is required" });
  }
  if (confirmPassword !== undefined && targetPass !== confirmPassword) {
    return res.status(400).json({ error: "Passwords do not match" });
  }

  if (targetPass.length < 8) {
    return res.status(400).json({ error: "Password must be at least 8 characters long" });
  }
  if (!/[A-Z]/.test(targetPass)) {
    return res.status(400).json({ error: "Password must contain at least one uppercase letter" });
  }
  if (!/[0-9]/.test(targetPass)) {
    return res.status(400).json({ error: "Password must contain at least one number" });
  }
  if (!/[^A-Za-z0-9]/.test(targetPass)) {
    return res.status(400).json({ error: "Password must contain at least one special character" });
  }

  try {
    const userCheck = await pool.query(
      "SELECT id, email FROM users WHERE LOWER(email) = LOWER($1)",
      [email.trim()]
    );
    if (userCheck.rows.length === 0) {
      return res.status(404).json({ error: "User account not found" });
    }

    const password_hash = await bcrypt.hash(targetPass, 10);

    await pool.query(
      "UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE LOWER(email) = LOWER($2)",
      [password_hash, email.trim()]
    );

    res.json({ message: "Password updated successfully. You can now login with your new credentials." });
  } catch (err) {
    console.error("Reset password error:", err);
    res.status(500).json({ error: "Failed to update password" });
  }
});

// Logout
authRouter.post("/logout", (_req, res) => {
  res.json({ message: "Logged out successfully" });
});

// Get Current User Profile (Fresh from DB)
authRouter.get("/me", authenticateUser, (req, res) => {
  res.json({ user: req.user });
});

// Authentication Status Check
authRouter.get("/status", async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.json({ authenticated: false, user: null });
  }

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, env.jwtSecret);
    const result = await pool.query(
      `SELECT
         u.id, u.employee_id, u.name, u.email, u.role,
         u.assigned_mine_id, u.organization, u.phone, u.status, u.is_active,
         m.code as assigned_mine_code, m.name as assigned_mine_name, m.type as assigned_mine_type,
         m.coalfield as assigned_mine_coalfield, m.operator as assigned_mine_operator,
         m.compliance_score as assigned_mine_compliance_score
       FROM users u
       LEFT JOIN mines m ON u.assigned_mine_id = m.id
       WHERE u.id = $1`,
      [decoded.userId]
    );

    if (result.rows.length === 0 || !result.rows[0].is_active || (result.rows[0].status && result.rows[0].status.toUpperCase() === "INACTIVE")) {
      return res.json({ authenticated: false, user: null });
    }

    const user = result.rows[0];
    const role = normalizeRole(user.role);

    return res.json({
      authenticated: true,
      user: {
        id: user.id,
        employeeId: user.employee_id,
        name: user.name,
        email: user.email,
        role,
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
      },
    });
  } catch {
    return res.json({ authenticated: false, user: null });
  }
});

// Admin User Management: List all users
authRouter.get("/users", authenticateUser, authorizeRole("ADMIN"), async (_req, res) => {
  try {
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
         u.created_at,
         u.updated_at,
         m.code as assigned_mine_code,
         m.name as assigned_mine_name
       FROM users u
       LEFT JOIN mines m ON u.assigned_mine_id = m.id
       ORDER BY u.id ASC`
    );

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

// Admin User Management: Create User
authRouter.post("/users", authenticateUser, authorizeRole("ADMIN"), async (req, res) => {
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

// Admin User Management: Update User (Assign/Reassign Mine, Role, Status)
authRouter.put("/users/:id", authenticateUser, authorizeRole("ADMIN"), async (req, res) => {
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

    // Resolve assigned mine id if passed code or null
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
        assignedMineId !== undefined, // flag whether to update assigned_mine_id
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

// Admin User Management: Toggle/Update User Status
authRouter.patch("/users/:id/status", authenticateUser, authorizeRole("ADMIN"), async (req, res) => {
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
