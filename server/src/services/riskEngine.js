import { pool } from "../db/pool.js";

/**
 * Mine Compliance Risk Intelligence Engine
 * 
 * Provides centralized, data-driven, explainable risk calculations for coal mines
 * based on real PostgreSQL data:
 * - Current compliance score
 * - Recent inspection scores & PASS / PARTIAL / FAIL results
 * - Violations count & severity breakdown
 * - Open CAPA & CAPA resolution status
 * - Sensor telemetry, threshold breaches & gas trends
 * - Historical compliance performance & risk snapshots
 */

export const DEFAULT_RISK_WEIGHTS = {
  telemetry: { max: 25, label: "Telemetry Risk" },
  inspection: { max: 20, label: "Inspection Risk" },
  violation: { max: 20, label: "Violation Risk" },
  capa: { max: 15, label: "CAPA Risk" },
  compliance: { max: 10, label: "Compliance Risk" },
  historical: { max: 10, label: "Historical & Trend Risk" },
};

/**
 * Helper to determine Risk Level based on 0-100 score:
 * 0–30: LOW
 * 31–60: MEDIUM
 * 61–80: HIGH
 * 81–100: CRITICAL
 */
export function getRiskLevel(score) {
  const s = Math.round(Number(score) || 0);
  if (s <= 30) return "LOW";
  if (s <= 60) return "MEDIUM";
  if (s <= 80) return "HIGH";
  return "CRITICAL";
}

/**
 * Helper to determine inspection result classification:
 * - PASS: score >= 85 and no critical non-compliant findings
 * - PARTIAL: score >= 60 and < 85
 * - FAIL: score < 60 or contains non_compliant critical items
 */
export function classifyInspection(score, findings = []) {
  const numScore = Number(score) || 0;
  const items = Array.isArray(findings) ? findings : [];
  const hasCriticalFail = items.some(
    (item) => item.status === "non_compliant" && (item.severity === "Critical" || item.severity === "High")
  );

  if (numScore < 60 || hasCriticalFail) return "FAIL";
  if (numScore < 85) return "PARTIAL";
  return "PASS";
}

/**
 * Calculates real-time Risk Score, Level, Trend, and Factor breakdown for a coal mine.
 * Grounded 100% in real PostgreSQL database records.
 *
 * @param {number} mineId
 * @param {object} options { saveSnapshot: boolean, weights: object }
 */
export async function calculateMineRisk(mineId, options = {}) {
  const weights = { ...DEFAULT_RISK_WEIGHTS, ...(options.weights || {}) };
  const saveSnapshot = options.saveSnapshot === true;

  // 1. Fetch Mine Profile
  const mineRes = await pool.query(
    `SELECT id, code, name, type, coalfield, state, operator, status, safety_rating, dgms_tier, coordinates, compliance_score, risk_score, risk_level, risk_trend
     FROM mines WHERE id = $1`,
    [mineId]
  );

  if (mineRes.rows.length === 0) {
    throw new Error(`Mine with ID ${mineId} not found.`);
  }

  const mine = mineRes.rows[0];
  const complianceScore = Number(mine.compliance_score ?? 100);

  // 2. Factor: Statutory Compliance Risk (Max: weights.compliance.max = 10)
  let complianceRisk = 0;
  if (complianceScore < 60) complianceRisk = 10;
  else if (complianceScore < 75) complianceRisk = 7;
  else if (complianceScore < 85) complianceRisk = 4;
  else if (complianceScore < 95) complianceRisk = 2;
  else complianceRisk = 0;
  complianceRisk = Math.min(weights.compliance.max, complianceRisk);

  // 3. Factor: Recent Inspections Risk (Max: weights.inspection.max = 20)
  const inspRes = await pool.query(
    `SELECT id, inspection_number, inspection_date, score, status, category, findings, recommendations
     FROM inspections
     WHERE mine_id = $1
     ORDER BY inspection_date DESC, id DESC
     LIMIT 5`,
    [mineId]
  );

  const inspections = inspRes.rows;
  let inspectionRisk = 0;
  let passCount = 0;
  let partialCount = 0;
  let failCount = 0;
  let lastInspection = null;

  if (inspections.length > 0) {
    lastInspection = {
      id: inspections[0].id,
      number: inspections[0].inspection_number,
      date: inspections[0].inspection_date,
      score: Number(inspections[0].score),
      category: inspections[0].category,
      result: classifyInspection(inspections[0].score, inspections[0].findings),
    };

    let totalScore = 0;
    for (const insp of inspections) {
      const s = Number(insp.score);
      totalScore += s;
      const res = classifyInspection(s, insp.findings);
      if (res === "FAIL") failCount++;
      else if (res === "PARTIAL") partialCount++;
      else passCount++;
    }

    const avgScore = totalScore / inspections.length;

    // Failures add substantial risk
    inspectionRisk += failCount * 7;
    inspectionRisk += partialCount * 3;

    if (avgScore < 60) inspectionRisk += 6;
    else if (avgScore < 75) inspectionRisk += 3;
    else if (avgScore < 85) inspectionRisk += 1;

    // Check days since last inspection (statutory audit lapse)
    const daysSince = Math.floor((Date.now() - new Date(inspections[0].inspection_date).getTime()) / (1000 * 60 * 60 * 24));
    if (daysSince > 60) {
      inspectionRisk += 4;
    }
  } else {
    // No inspections recorded yet -> moderate baseline uncertainty risk
    inspectionRisk = 8;
  }
  inspectionRisk = Math.min(weights.inspection.max, inspectionRisk);

  // 4. Factor: Violations Risk (Max: weights.violation.max = 20)
  const violRes = await pool.query(
    `SELECT id, violation_code, title, category, severity, status, reported_date, due_date, corrective_action
     FROM violations
     WHERE mine_id = $1 AND status IN ('OPEN', 'UNDER_INVESTIGATION', 'CAPA_PENDING')
     ORDER BY reported_date DESC`,
    [mineId]
  );

  const activeViolations = violRes.rows;
  let criticalViolations = 0;
  let highViolations = 0;
  let mediumViolations = 0;
  let lowViolations = 0;

  for (const v of activeViolations) {
    const sev = String(v.severity || "Medium").toLowerCase();
    if (sev === "critical") criticalViolations++;
    else if (sev === "high") highViolations++;
    else if (sev === "medium") mediumViolations++;
    else lowViolations++;
  }

  let violationRisk =
    criticalViolations * 7 +
    highViolations * 4 +
    mediumViolations * 2 +
    lowViolations * 1;

  if (activeViolations.length >= 5) {
    violationRisk += 3;
  }
  violationRisk = Math.min(weights.violation.max, violationRisk);

  // 5. Factor: Open CAPA Risk (Max: weights.capa.max = 15)
  // CAPA items are active violations requiring Corrective & Preventive Action
  const capaItems = activeViolations.filter(
    (v) =>
      v.status === "CAPA_PENDING" ||
      (v.corrective_action && v.status !== "RESOLVED" && v.status !== "VERIFIED")
  );

  const currentDate = new Date().toISOString().split("T")[0];
  let overdueCapaCount = 0;
  let criticalCapaCount = 0;

  for (const c of capaItems) {
    if (c.due_date && String(c.due_date).split("T")[0] < currentDate) {
      overdueCapaCount++;
    }
    if (c.severity === "Critical" || c.severity === "High") {
      criticalCapaCount++;
    }
  }

  let capaRisk =
    capaItems.length * 3 +
    overdueCapaCount * 4 +
    (criticalCapaCount > 0 ? 3 : 0);

  capaRisk = Math.min(weights.capa.max, capaRisk);

  // 6. Factor: Sensor Telemetry Risk (Max: weights.telemetry.max = 25)
  const telemRes = await pool.query(
    `SELECT id, sensor_code, location_name, methane_ch4, carbon_monoxide_co, pm25, pm10, ambient_noise_db, water_ph, temperature_c, humidity_pct, status, breach_details, recorded_at
     FROM sensor_telemetry
     WHERE mine_id = $1
     ORDER BY recorded_at DESC
     LIMIT 12`,
    [mineId]
  );

  const telemetryRows = telemRes.rows;
  let telemetryRisk = 0;
  let criticalAlertCount = 0;
  let warningCount = 0;
  let maxMethane = 0;
  let maxCO = 0;
  let maxPM10 = 0;
  let gasTrendIncreasing = false;
  const recentBreaches = [];

  if (telemetryRows.length > 0) {
    // Check latest 5 readings for alerts
    const recentSample = telemetryRows.slice(0, 5);
    for (const t of recentSample) {
      if (t.status === "CRITICAL_ALERT") criticalAlertCount++;
      else if (t.status === "WARNING") warningCount++;

      const ch4 = Number(t.methane_ch4 ?? 0);
      const co = Number(t.carbon_monoxide_co ?? 0);
      const pm = Number(t.pm10 ?? 0);

      if (ch4 > maxMethane) maxMethane = ch4;
      if (co > maxCO) maxCO = co;
      if (pm > maxPM10) maxPM10 = pm;

      if (Array.isArray(t.breach_details)) {
        for (const b of t.breach_details) {
          if (!recentBreaches.includes(b)) recentBreaches.push(b);
        }
      }
    }

    if (criticalAlertCount > 0) telemetryRisk += 12;
    else if (warningCount > 0) telemetryRisk += 6;

    // Specific hazardous gas thresholds under DGMS CMR 2017
    if (maxMethane > 1.25) {
      telemetryRisk += 8;
    } else if (maxMethane >= 0.75) {
      telemetryRisk += 4;
    }

    if (maxCO > 50) {
      telemetryRisk += 7;
    } else if (maxCO > 30) {
      telemetryRisk += 3;
    }

    if (maxPM10 > 150) {
      telemetryRisk += 4;
    } else if (maxPM10 > 100) {
      telemetryRisk += 2;
    }

    // Evaluate gas trend over consecutive readings
    if (telemetryRows.length >= 3) {
      const ch4_0 = Number(telemetryRows[0].methane_ch4 ?? 0);
      const ch4_1 = Number(telemetryRows[1].methane_ch4 ?? 0);
      const ch4_2 = Number(telemetryRows[2].methane_ch4 ?? 0);
      if (ch4_0 > ch4_1 && ch4_1 > ch4_2 && ch4_0 > 0.4) {
        gasTrendIncreasing = true;
        telemetryRisk += 3;
      }
    }
  }
  telemetryRisk = Math.min(weights.telemetry.max, telemetryRisk);

  // 7. Factor: Historical & Trend Risk (Max: weights.historical.max = 10)
  const prevSnapshotRes = await pool.query(
    `SELECT risk_score, risk_level, risk_trend, recorded_at
     FROM mine_risk_snapshots
     WHERE mine_id = $1
     ORDER BY recorded_at DESC
     LIMIT 1`,
    [mineId]
  );

  let historicalRisk = 0;
  let previousScore = null;
  let computedTrend = "STABLE";

  // Check repeat violation categories in past 60 days
  const repeatRes = await pool.query(
    `SELECT category, COUNT(*)::int as count
     FROM violations
     WHERE mine_id = $1 AND reported_date >= CURRENT_DATE - INTERVAL '60 days'
     GROUP BY category HAVING COUNT(*) > 1`,
    [mineId]
  );
  if (repeatRes.rows.length > 0) {
    historicalRisk += 3;
  }

  // Raw current subtotal before historical trend adjustment
  const currentSubtotal =
    complianceRisk + inspectionRisk + violationRisk + capaRisk + telemetryRisk;

  if (prevSnapshotRes.rows.length > 0) {
    previousScore = Number(prevSnapshotRes.rows[0].risk_score);

    // Delta comparison
    const delta = (currentSubtotal + historicalRisk) - previousScore;
    if (delta > 2) {
      computedTrend = "WORSENING";
      historicalRisk += 5;
    } else if (delta < -2) {
      computedTrend = "IMPROVING";
      // No penalty for improving trend
    } else {
      computedTrend = "STABLE";
      if (previousScore > 60) historicalRisk += 2;
    }
  } else {
    // Baseline snapshot setup: infer trend from recent alerts/violations
    if (criticalViolations > 0 || criticalAlertCount > 0 || failCount > 0) {
      computedTrend = "WORSENING";
      historicalRisk += 4;
    } else if (complianceScore >= 90 && activeViolations.length === 0) {
      computedTrend = "IMPROVING";
    } else {
      computedTrend = "STABLE";
      historicalRisk += 1;
    }
  }
  historicalRisk = Math.min(weights.historical.max, historicalRisk);

  // Total Final Risk Score (0 - 100)
  const finalRiskScore = Math.min(
    100,
    Math.max(
      0,
      Math.round(
        complianceRisk +
        inspectionRisk +
        violationRisk +
        capaRisk +
        telemetryRisk +
        historicalRisk
      )
    )
  );

  const finalRiskLevel = getRiskLevel(finalRiskScore);

  // Final trend re-verification against previous score if available
  if (previousScore !== null) {
    if (finalRiskScore > previousScore + 1.5) {
      computedTrend = "WORSENING";
    } else if (finalRiskScore < previousScore - 1.5) {
      computedTrend = "IMPROVING";
    } else {
      computedTrend = "STABLE";
    }
  }

  const factorBreakdown = {
    telemetryRisk: {
      score: telemetryRisk,
      max: weights.telemetry.max,
      label: weights.telemetry.label,
      criticalAlerts: criticalAlertCount,
      warnings: warningCount,
      maxMethane,
      maxCO,
      maxPM10,
      gasTrendIncreasing,
      recentBreaches: recentBreaches.slice(0, 3),
    },
    inspectionRisk: {
      score: inspectionRisk,
      max: weights.inspection.max,
      label: weights.inspection.label,
      totalRecent: inspections.length,
      passCount,
      partialCount,
      failCount,
      lastInspection,
    },
    violationRisk: {
      score: violationRisk,
      max: weights.violation.max,
      label: weights.violation.label,
      totalOpen: activeViolations.length,
      critical: criticalViolations,
      high: highViolations,
      medium: mediumViolations,
      low: lowViolations,
    },
    capaRisk: {
      score: capaRisk,
      max: weights.capa.max,
      label: weights.capa.label,
      openCapaCount: capaItems.length,
      overdueCount: overdueCapaCount,
      criticalCount: criticalCapaCount,
    },
    complianceRisk: {
      score: complianceRisk,
      max: weights.compliance.max,
      label: weights.compliance.label,
      currentComplianceScore: complianceScore,
    },
    historicalRisk: {
      score: historicalRisk,
      max: weights.historical.max,
      label: weights.historical.label,
      previousScore,
      trend: computedTrend,
      hasRepeatViolations: repeatRes.rows.length > 0,
    },
  };

  // Persist snapshot & update mines table
  if (saveSnapshot) {
    try {
      await pool.query(
        `INSERT INTO mine_risk_snapshots (mine_id, risk_score, risk_level, risk_trend, factors, recorded_at)
         VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)`,
        [mineId, finalRiskScore, finalRiskLevel, computedTrend, JSON.stringify(factorBreakdown)]
      );

      await pool.query(
        `UPDATE mines
         SET risk_score = $1,
             risk_level = $2,
             risk_trend = $3,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $4`,
        [finalRiskScore, finalRiskLevel, computedTrend, mineId]
      );
    } catch (err) {
      console.error(`Failed to persist risk snapshot for mine ${mineId}:`, err.message);
    }
  }

  return {
    mineId: mine.id,
    mineCode: mine.code,
    mineName: mine.name,
    mineType: mine.type,
    coalfield: mine.coalfield,
    state: mine.state,
    operator: mine.operator,
    status: mine.status,
    coordinates: mine.coordinates,
    complianceScore,
    riskScore: finalRiskScore,
    riskLevel: finalRiskLevel,
    riskTrend: computedTrend,
    previousScore,
    openViolationsCount: activeViolations.length,
    openCapaCount: capaItems.length,
    lastInspection,
    factors: factorBreakdown,
    weights,
  };
}

/**
 * Generates verified, fact-grounded explanation for why a coal mine is at risk.
 * Guaranteed zero artificial hallucinations: strictly sourced from real DB rows.
 *
 * @param {number} mineId
 */
export async function getMineRiskExplanation(mineId) {
  const riskData = await calculateMineRisk(mineId, { saveSnapshot: false });
  const { factors, riskLevel, riskScore, riskTrend, mineCode, mineName } = riskData;

  const reasons = [];

  // 1. Violation factual reasons
  const v = factors.violationRisk;
  if (v.totalOpen > 0) {
    const sevParts = [];
    if (v.critical > 0) sevParts.push(`${v.critical} Critical`);
    if (v.high > 0) sevParts.push(`${v.high} High`);
    if (v.medium > 0) sevParts.push(`${v.medium} Medium`);
    if (v.low > 0) sevParts.push(`${v.low} Low`);

    reasons.push(
      `${v.totalOpen} open statutory violation${v.totalOpen > 1 ? "s are" : " is"} currently associated with this mine (${sevParts.join(", ")}).`
    );
  } else {
    reasons.push("No open statutory violations are currently recorded.");
  }

  // 2. CAPA factual reasons
  const c = factors.capaRisk;
  if (c.openCapaCount > 0) {
    if (c.overdueCount > 0) {
      reasons.push(
        `${c.openCapaCount} Corrective & Preventive Action (CAPA) item${c.openCapaCount > 1 ? "s remain" : " remains"} unresolved, with ${c.overdueCount} statutory remediation${c.overdueCount > 1 ? "s" : ""} OVERDUE.`
      );
    } else {
      reasons.push(
        `${c.openCapaCount} Corrective & Preventive Action (CAPA) remediation action${c.openCapaCount > 1 ? "s are" : " is"} currently pending completion.`
      );
    }
  } else {
    reasons.push("All Corrective & Preventive Actions (CAPA) have been fully resolved.");
  }

  // 3. Inspection factual reasons
  const i = factors.inspectionRisk;
  if (i.lastInspection) {
    if (i.failCount > 0) {
      reasons.push(
        `Recent statutory inspections recorded ${i.failCount} FAIL audit${i.failCount > 1 ? "s" : ""} (Latest audit score: ${i.lastInspection.score}% on ${String(i.lastInspection.date).split("T")[0]}).`
      );
    } else if (i.partialCount > 0) {
      reasons.push(
        `Recent inspection performance is sub-optimal with ${i.partialCount} PARTIAL compliance finding${i.partialCount > 1 ? "s" : ""}.`
      );
    } else {
      reasons.push(
        `Recent statutory inspection audits are compliant (Latest score: ${i.lastInspection.score}% - PASS).`
      );
    }
  }

  // 4. Telemetry factual reasons
  const t = factors.telemetryRisk;
  if (t.criticalAlerts > 0 || t.warnings > 0) {
    const alertParts = [];
    if (t.maxMethane >= 0.75) {
      alertParts.push(`Methane CH4 peaked at ${t.maxMethane.toFixed(2)}% vol (Limit: 0.75% return / 1.25% face)`);
    }
    if (t.maxCO > 30) {
      alertParts.push(`Carbon Monoxide reached ${t.maxCO.toFixed(1)} ppm (Permissible ceiling: 50 ppm)`);
    }
    if (t.maxPM10 > 100) {
      alertParts.push(`Fugitive dust PM10 recorded at ${t.maxPM10.toFixed(1)} µg/m³ (Ambient limit: 100 µg/m³)`);
    }

    if (alertParts.length > 0) {
      reasons.push(`Sensor telemetry indicates statutory threshold exceedances: ${alertParts.join("; ")}.`);
    } else {
      reasons.push(`Active sensor alerts recorded in pit working panels (${t.criticalAlerts} critical, ${t.warnings} warnings).`);
    }

    if (t.gasTrendIncreasing) {
      reasons.push("Methane gas readings show an increasing trend across consecutive sensor cycles.");
    }
  } else {
    reasons.push("Atmospheric telemetry and environmental sensor readings are within statutory limits.");
  }

  // 5. Compliance & Historical Trend reasons
  const comp = factors.complianceRisk;
  const h = factors.historicalRisk;
  if (comp.currentComplianceScore < 80) {
    reasons.push(
      `Overall statutory compliance score has dropped to ${comp.currentComplianceScore.toFixed(1)}%, triggering DGMS High-Risk scrutiny.`
    );
  }

  if (riskTrend === "WORSENING") {
    reasons.push(
      `Historical risk trajectory is WORSENING (Current score: ${riskScore}/100 vs Previous snapshot: ${h.previousScore ?? "N/A"}).`
    );
  } else if (riskTrend === "IMPROVING") {
    reasons.push(
      `Historical risk trajectory is IMPROVING following remediation measures (Current score: ${riskScore}/100).`
    );
  } else {
    reasons.push(`Risk trajectory is currently STABLE at ${riskScore}/100.`);
  }

  // Primary contributing factors ranked by percentage of maximum factor weight
  const factorRanking = [
    {
      factor: "telemetry",
      label: t.label,
      score: t.score,
      max: t.max,
      ratio: t.score / t.max,
    },
    {
      factor: "inspection",
      label: i.label,
      score: i.score,
      max: i.max,
      ratio: i.score / i.max,
    },
    {
      factor: "violation",
      label: v.label,
      score: v.score,
      max: v.max,
      ratio: v.score / v.max,
    },
    {
      factor: "capa",
      label: c.label,
      score: c.score,
      max: c.max,
      ratio: c.score / c.max,
    },
    {
      factor: "compliance",
      label: comp.label,
      score: comp.score,
      max: comp.max,
      ratio: comp.score / comp.max,
    },
    {
      factor: "historical",
      label: h.label,
      score: h.score,
      max: h.max,
      ratio: h.score / h.max,
    },
  ].sort((a, b) => b.ratio - a.ratio);

  // Statutory Recommendations grounded in verified deficiencies
  const recommendations = [];
  if (v.critical > 0) {
    recommendations.push(
      `Immediately address and remediate ${v.critical} Critical violation notices to prevent DGMS Section 22 stop-work orders.`
    );
  }
  if (c.openCapaCount > 0) {
    recommendations.push(
      `Expedite verification and sign-off on ${c.openCapaCount} pending Corrective & Preventive Actions (CAPA).`
    );
  }
  if (t.maxMethane >= 0.75) {
    recommendations.push(
      "Inspect auxiliary ventilation brattices, de-energize non-flameproof machinery in affected panels, and increase airflow velocity."
    );
  }
  if (i.failCount > 0) {
    recommendations.push(
      "Schedule immediate follow-up statutory reinspection to verify rectified non-compliant checklist items."
    );
  }
  if (recommendations.length === 0) {
    recommendations.push("Maintain standard statutory inspection schedules and continuous telemetry monitoring.");
  }

  // High-level human readable primary risk factors grounded in actual DB data
  const primaryRiskFactors = [
    {
      factor: "Open Violations",
      value: v.totalOpen,
      detail: v.totalOpen > 0 ? `${v.totalOpen} Open (${v.critical} Critical)` : "0 Open (Compliant)",
    },
    {
      factor: "Open CAPA",
      value: c.openCapaCount,
      detail: c.openCapaCount > 0 ? `${c.openCapaCount} Unresolved (${c.overdueCount} Overdue)` : "0 Pending (Resolved)",
    },
    {
      factor: "Inspection Performance",
      value: i.failCount > 0 ? "Declining" : i.partialCount > 0 ? "Sub-optimal" : "Passing",
      detail: i.lastInspection ? `${i.lastInspection.score}% Audit (${i.lastInspection.result})` : "No audits",
    },
    {
      factor: "Telemetry Trend",
      value: t.criticalAlerts > 0 ? "Critical Spikes" : t.gasTrendIncreasing ? "Increasing Risk" : "Normal",
      detail: t.criticalAlerts > 0 ? `${t.criticalAlerts} Critical gas breach${t.criticalAlerts > 1 ? "es" : ""}` : "Within limits",
    },
    {
      factor: "Statutory Compliance",
      value: `${comp.currentComplianceScore.toFixed(1)}%`,
      detail: comp.currentComplianceScore < 75 ? "Action Required" : "Satisfactory",
    },
    {
      factor: "Risk Trajectory",
      value: riskTrend === "WORSENING" ? "Worsening" : riskTrend === "IMPROVING" ? "Improving" : "Stable",
      detail: `Current: ${riskScore}/100`,
    },
  ];

  const headline = `WHY IS ${mineCode} (${mineName}) AT ${riskLevel} RISK?`;

  return {
    mineId,
    mineCode,
    mineName,
    riskScore,
    riskLevel,
    trend: riskTrend,
    riskTrend,
    headline,
    summary: `${mineCode} is currently evaluated at ${riskLevel} Risk (${riskScore}/100) with a ${riskTrend} trajectory. Leading risk drivers are ${factorRanking[0].label} (${factorRanking[0].score}/${factorRanking[0].max}) and ${factorRanking[1].label} (${factorRanking[1].score}/${factorRanking[1].max}).`,
    explanation: reasons,
    reasons,
    primaryRiskFactors,
    primaryFactors: factorRanking,
    recommendations,
    calculatedAt: new Date().toISOString(),
  };
}

/**
 * Calculates risk intelligence for all active coal mines.
 */
export async function calculateAllMinesRisk() {
  const minesRes = await pool.query(
    `SELECT id, code, name, type, coalfield, state, operator, status, compliance_score, coordinates, risk_score, risk_level, risk_trend
     FROM mines
     WHERE status NOT IN ('Decommissioned', 'Inactive')
     ORDER BY id ASC`
  );

  const results = [];
  for (const m of minesRes.rows) {
    try {
      const r = await calculateMineRisk(m.id, { saveSnapshot: false });
      results.push(r);
    } catch (err) {
      console.error(`Error calculating risk for mine ${m.id}:`, err.message);
    }
  }

  return results;
}
