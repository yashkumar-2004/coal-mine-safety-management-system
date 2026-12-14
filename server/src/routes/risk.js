import { Router } from "express";
import { authenticateUser, authorizeMineAccess, authorizeRole } from "../middleware/auth.js";
import {
  calculateAllMinesRisk,
  calculateMineRisk,
  getMineRiskExplanation,
} from "../services/riskEngine.js";

export const riskRouter = Router();

/**
 * GET /api/risk/all
 * Restricted to ADMIN role only.
 * Returns real-time Risk Intelligence summary across all active coal mines.
 */
riskRouter.get("/all", authenticateUser, authorizeRole("ADMIN"), async (req, res) => {
  try {
    const allMinesRisk = await calculateAllMinesRisk();
    res.json({ mines: allMinesRisk });
  } catch (err) {
    console.error("Fetch all mines risk error:", err);
    res.status(500).json({ error: "Failed to calculate risk intelligence across mines" });
  }
});

/**
 * GET /api/risk/my-mine
 * Accessible to MINE_MANAGER and MINE_INSPECTOR for their assigned mine.
 * Strictly uses req.user.assignedMineId - does not trust frontend inputs.
 */
riskRouter.get("/my-mine", authenticateUser, async (req, res) => {
  try {
    const assignedMineId = req.user.assignedMineId;
    if (!assignedMineId) {
      return res.status(403).json({
        error: "Access denied. No coal mine is currently assigned to your account.",
      });
    }

    const risk = await calculateMineRisk(assignedMineId, { saveSnapshot: false });
    res.json({ risk });
  } catch (err) {
    console.error("Fetch my-mine risk error:", err);
    res.status(500).json({ error: "Failed to fetch risk intelligence for assigned mine" });
  }
});

/**
 * GET /api/risk/mine/:mineId
 * Admin can view any mine.
 * Mine Manager & Inspector can ONLY view their assigned mine.
 * Cross-mine access strictly returns 403 Forbidden via authorizeMineAccess.
 */
riskRouter.get("/mine/:mineId", authenticateUser, authorizeMineAccess({ paramName: "mineId" }), async (req, res) => {
  try {
    const targetMineId = req.scopedMineId;
    if (!targetMineId) {
      return res.status(404).json({ error: "Mine not found or invalid mine ID" });
    }

    const risk = await calculateMineRisk(targetMineId, { saveSnapshot: false });
    res.json({ risk });
  } catch (err) {
    console.error(`Fetch mine ${req.params.mineId} risk error:`, err);
    if (err.message && err.message.includes("not found")) {
      return res.status(404).json({ error: err.message });
    }
    res.status(500).json({ error: err.message || "Failed to fetch detailed mine risk intelligence" });
  }
});

/**
 * GET /api/risk/mine/:mineId/explanation
 * Generates verified, explainable "Why is this mine at risk?" structured facts.
 * Enforces strict role-based mine authorization (403 Forbidden for unauthorized mines).
 */
riskRouter.get("/mine/:mineId/explanation", authenticateUser, authorizeMineAccess({ paramName: "mineId" }), async (req, res) => {
  try {
    const targetMineId = req.scopedMineId;
    if (!targetMineId) {
      return res.status(404).json({ error: "Mine not found or invalid mine ID" });
    }

    const explanation = await getMineRiskExplanation(targetMineId);
    res.json({
      ...explanation,
      explanation,
    });
  } catch (err) {
    console.error(`Fetch risk explanation for mine ${req.params.mineId} error:`, err);
    if (err.message && err.message.includes("not found")) {
      return res.status(404).json({ error: err.message });
    }
    res.status(500).json({ error: err.message || "Failed to generate risk explanation" });
  }
});
