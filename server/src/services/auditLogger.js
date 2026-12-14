import { pool } from "../db/pool.js";

/**
 * Persists a statutory audit log event to the audit_logs table.
 * Designed safely so logging failures do not break primary operations.
 */
export async function logAuditEvent({
  userId = null,
  userName = null,
  action,
  entityType,
  entityId = null,
  details = {},
  ipAddress = null,
}) {
  try {
    await pool.query(
      `INSERT INTO audit_logs (user_id, user_name, action, entity_type, entity_id, details, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        userId,
        userName,
        action,
        entityType,
        entityId ? String(entityId) : null,
        JSON.stringify(details),
        ipAddress,
      ]
    );
  } catch (err) {
    console.warn("Audit logger notice (non-fatal):", err.message);
  }
}
