import { pool } from "../db/pool.js";
import { calculateMineRisk } from "./riskEngine.js";

/**
 * Compliance Evaluation Service
 * Evaluates telemetry, sensor readings, and inspection data against statutory rules stored in DB.
 */

export async function getApplicableRegulations() {
  const res = await pool.query(
    "SELECT id, code, title, governing_body, category, description, threshold_limit, severity_level FROM compliance_regulations WHERE is_active = TRUE"
  );
  const regMap = {};
  for (const row of res.rows) {
    regMap[row.code] = row;
  }
  return { list: res.rows, map: regMap };
}

/**
 * Evaluate telemetry test data against statutory thresholds
 */
export async function evaluateTelemetryCompliance(data) {
  const { map: regMap } = await getApplicableRegulations();

  const methane = Number(data.methane ?? data.methane_ch4 ?? 0);
  const co = Number(data.carbonMonoxide ?? data.carbon_monoxide_co ?? 0);
  const pm10 = Number(data.particulatePM10 ?? data.pm10 ?? 0);
  const pm25 = Number(data.particulatePM25 ?? data.pm25 ?? 0);
  const noise = Number(data.noise ?? data.ambient_noise_db ?? 0);
  const effluentPH = data.effluentPH !== undefined && data.effluentPH !== null
    ? Number(data.effluentPH)
    : data.water_ph !== undefined && data.water_ph !== null
    ? Number(data.water_ph)
    : 7.0;
  const roofSag = data.roofSag ?? data.roof_sag_mm;

  const violations = [];
  const warnings = [];
  const breaches = [];
  let status = "NORMAL";
  let score = 100;

  // 1. Methane CH4 Rule (DGMS-VENT-01)
  const ventReg = regMap["DGMS-VENT-01"];
  if (methane > 1.25) {
    status = "CRITICAL_ALERT";
    breaches.push(`CRITICAL: Methane CH4 (${methane.toFixed(2)}%) exceeds maximum statutory limit 1.25%`);
    violations.push({
      regulation_id: ventReg?.id,
      regulation_code: "DGMS-VENT-01",
      title: `Critical Methane Spike (${methane.toFixed(2)}% vol) in Working Area`,
      category: "Mine Safety & Ventilation",
      severity: "Critical",
      description: `Methane concentration recorded at ${methane.toFixed(2)}% vol, surpassing the maximum statutory limit of 1.25% under DGMS CMR 2017. Immediate de-energization and panel ventilation required.`,
      corrective_action: "Evacuate working panel, cut off non-flameproof electrical power, increase auxiliary fan throughput.",
    });
    score -= 25;
  } else if (methane >= 0.75) {
    if (status !== "CRITICAL_ALERT") status = "WARNING";
    breaches.push(`WARNING: Methane CH4 (${methane.toFixed(2)}%) exceeds return airway limit 0.75%`);
    violations.push({
      regulation_id: ventReg?.id,
      regulation_code: "DGMS-VENT-01",
      title: `Methane Return Airway Threshold Breach (${methane.toFixed(2)}% vol)`,
      category: "Mine Safety & Ventilation",
      severity: "High",
      description: `Methane level touched ${methane.toFixed(2)}% vol in return airway, exceeding the statutory 0.75% threshold under DGMS ventilation standards.`,
      corrective_action: "Inspect return airway brattices, check auxiliary ventilation velocity, recalibrate methanometer.",
    });
    score -= 12;
  }

  // 2. Carbon Monoxide Rule (DGMS-VENT-01)
  if (co > 50) {
    status = "CRITICAL_ALERT";
    breaches.push(`CRITICAL: Carbon Monoxide (${co.toFixed(1)} ppm) exceeds statutory safe ceiling 50 ppm`);
    violations.push({
      regulation_id: ventReg?.id,
      regulation_code: "DGMS-VENT-01",
      title: `Dangerous Carbon Monoxide Build-up (${co.toFixed(1)} ppm)`,
      category: "Mine Safety & Ventilation",
      severity: "Critical",
      description: `CO reading of ${co.toFixed(1)} ppm indicates potential spontaneous heating or incomplete diesel combustion exceeding DGMS safety limits.`,
      corrective_action: "Deploy CO tube detector team, check for spontaneous heating signs in goaf areas, verify diesel exhaust filters.",
    });
    score -= 20;
  } else if (co > 30) {
    if (status !== "CRITICAL_ALERT") status = "WARNING";
    warnings.push(`Carbon Monoxide elevated at ${co.toFixed(1)} ppm (caution above 30 ppm)`);
    breaches.push(`WARNING: Carbon Monoxide (${co.toFixed(1)} ppm) elevated`);
    score -= 5;
  }

  // 3. Air Quality PM10 Rule (MOEFCC-AIR-02)
  const airReg = regMap["MOEFCC-AIR-02"];
  if (pm10 > 150) {
    status = "CRITICAL_ALERT";
    breaches.push(`CRITICAL: Severe particulate dust PM10 (${pm10.toFixed(1)} µg/m³)`);
    violations.push({
      regulation_id: airReg?.id,
      regulation_code: "MOEFCC-AIR-02",
      title: `Heavy Fugitive Dust PM10 Exceedance (${pm10.toFixed(1)} µg/m³)`,
      category: "Air Quality",
      severity: "Critical",
      description: `Ambient PM10 dust recorded at ${pm10.toFixed(1)} µg/m³, exceeding MoEFCC maximum ambient 24-hr threshold of 100 µg/m³.`,
      corrective_action: "Activate stationary mist cannons, increase water bowser frequency on haul routes, clean crusher mist sprays.",
    });
    score -= 15;
  } else if (pm10 > 100) {
    if (status !== "CRITICAL_ALERT") status = "WARNING";
    breaches.push(`WARNING: Particulate PM10 (${pm10.toFixed(1)} µg/m³) exceeds standard 100 µg/m³`);
    violations.push({
      regulation_id: airReg?.id,
      regulation_code: "MOEFCC-AIR-02",
      title: `Ambient Particulate PM10 Exceeds MoEFCC Norm (${pm10.toFixed(1)} µg/m³)`,
      category: "Air Quality",
      severity: "High",
      description: `Particulate PM10 recorded at ${pm10.toFixed(1)} µg/m³, exceeding the 100 µg/m³ threshold.`,
      corrective_action: "Deploy additional water sprinkling along haulage roads.",
    });
    score -= 10;
  }

  // 4. PM2.5 Fine Particulates
  if (pm25 > 90) {
    status = "CRITICAL_ALERT";
    breaches.push(`CRITICAL: Fine particulate PM2.5 (${pm25.toFixed(1)} µg/m³) exceeds limit`);
    violations.push({
      regulation_id: airReg?.id,
      regulation_code: "MOEFCC-AIR-02",
      title: `Excessive Fine Particulate PM2.5 (${pm25.toFixed(1)} µg/m³)`,
      category: "Air Quality",
      severity: "High",
      description: `PM2.5 recorded at ${pm25.toFixed(1)} µg/m³, exceeding national ambient air quality threshold (60 µg/m³).`,
      corrective_action: "Review dust suppression at loading points.",
    });
    score -= 10;
  } else if (pm25 > 60) {
    if (status !== "CRITICAL_ALERT") status = "WARNING";
    breaches.push(`WARNING: Particulate PM2.5 (${pm25.toFixed(1)} µg/m³) above 60 µg/m³`);
    score -= 5;
  }

  // 5. Water Effluent pH Rule (CPCB-WATER-04)
  const waterReg = regMap["CPCB-WATER-04"];
  if (effluentPH < 5.5 || effluentPH > 9.5) {
    status = "CRITICAL_ALERT";
    breaches.push(`CRITICAL: Severe pit discharge pH non-compliance (${effluentPH.toFixed(2)})`);
    violations.push({
      regulation_id: waterReg?.id,
      regulation_code: "CPCB-WATER-04",
      title: `Critical Pit Effluent Water pH Breach (${effluentPH.toFixed(2)})`,
      category: "Water Management",
      severity: "Critical",
      description: `Discharge effluent water measured at pH ${effluentPH.toFixed(2)}, severely violating the CPCB permissible envelope of 6.5 to 8.5. Potential acidic mine drainage (AMD) detected.`,
      corrective_action: "Halt direct pit water discharge, dose lime neutralizing agent in primary settling pond, test heavy metal runoff.",
    });
    score -= 20;
  } else if (effluentPH < 6.5 || effluentPH > 8.5) {
    if (status !== "CRITICAL_ALERT") status = "WARNING";
    breaches.push(`WARNING: Water effluent pH (${effluentPH.toFixed(2)}) outside permissible range 6.5-8.5`);
    violations.push({
      regulation_id: waterReg?.id,
      regulation_code: "CPCB-WATER-04",
      title: `Pit Water Discharge pH Breach (${effluentPH.toFixed(2)})`,
      category: "Water Management",
      severity: "High",
      description: `Discharge pH measured at ${effluentPH.toFixed(2)}, outside statutory 6.5 - 8.5 envelope.`,
      corrective_action: "Adjust effluent treatment neutralizer dosage.",
    });
    score -= 10;
  }

  // 6. Ambient Noise (Limit 75 dB)
  if (noise > 85) {
    status = "CRITICAL_ALERT";
    breaches.push(`CRITICAL: Acoustic noise hazard (${noise.toFixed(1)} dB)`);
    violations.push({
      regulation_id: regMap["CMR-OHS-06"]?.id,
      regulation_code: "CMR-OHS-06",
      title: `High Acoustic Exposure Hazard (${noise.toFixed(1)} dB)`,
      category: "Worker Health & Welfare",
      severity: "Medium",
      description: `Sound levels at ${noise.toFixed(1)} dB exceed DGMS permissible continuous noise limit of 75 dB.`,
      corrective_action: "Enforce mandatory ear muffs/plugs for workers within 50m of noise source.",
    });
    score -= 8;
  } else if (noise > 75) {
    if (status !== "CRITICAL_ALERT") status = "WARNING";
    breaches.push(`WARNING: Ambient noise (${noise.toFixed(1)} dB) exceeds 75 dB`);
    score -= 4;
  }

  // 7. Roof Sag (if present)
  if (roofSag !== undefined && Number(roofSag) > 5.0) {
    status = "CRITICAL_ALERT";
    breaches.push(`CRITICAL: Roof sag tell-tale (${Number(roofSag).toFixed(1)}mm) exceeds 5mm limit`);
    violations.push({
      regulation_id: regMap["CMR-STRATA-03"]?.id,
      regulation_code: "CMR-STRATA-03",
      title: `Strata Control Alert: Excessive Roof Sag (${Number(roofSag).toFixed(1)}mm)`,
      category: "Strata Control",
      severity: "Critical",
      description: `Borehole extensometer detected roof sag of ${Number(roofSag).toFixed(1)}mm exceeding the permissible 5mm envelope over 7 days.`,
      corrective_action: "Cease production in affected heading, install emergency steel props and supplementary resin bolts.",
    });
    score -= 25;
  }

  score = Math.max(20, Math.min(100, score));

  return {
    status,
    violations,
    warnings,
    breaches,
    score,
  };
}

/**
 * Recomputes and updates the mine's compliance score based on
 * active violations and recent inspection scores.
 */
export async function recalculateMineCompliance(mineId) {
  try {
    // 1. Fetch recent inspection scores
    const inspRes = await pool.query(
      `SELECT score FROM inspections WHERE mine_id = $1 ORDER BY inspection_date DESC LIMIT 5`,
      [mineId]
    );

    let avgInspectionScore = 100.0;
    if (inspRes.rows.length > 0) {
      const sum = inspRes.rows.reduce((acc, row) => acc + Number(row.score), 0);
      avgInspectionScore = sum / inspRes.rows.length;
    }

    // 2. Fetch active violation penalties
    const violRes = await pool.query(
      `SELECT severity, COUNT(*)::int as count
       FROM violations
       WHERE mine_id = $1 AND status IN ('OPEN', 'UNDER_INVESTIGATION', 'CAPA_PENDING')
       GROUP BY severity`,
      [mineId]
    );

    let penalty = 0;
    for (const row of violRes.rows) {
      if (row.severity === "Critical") penalty += row.count * 10;
      else if (row.severity === "High") penalty += row.count * 5;
      else if (row.severity === "Medium") penalty += row.count * 2;
      else penalty += row.count * 1;
    }

    // 3. Telemetry breach penalty from latest readings
    const teleRes = await pool.query(
      `SELECT status FROM sensor_telemetry WHERE mine_id = $1 ORDER BY recorded_at DESC LIMIT 3`,
      [mineId]
    );
    for (const t of teleRes.rows) {
      if (t.status === "CRITICAL_ALERT") penalty += 6;
      else if (t.status === "WARNING") penalty += 2;
    }

    const calculatedScore = Math.max(30.0, Math.min(100.0, Number((avgInspectionScore - penalty).toFixed(1))));

    // Determine status & safety rating
    let status = "Active";
    let safetyRating = "A";
    if (calculatedScore < 70) {
      status = "High Risk";
      safetyRating = "D";
    } else if (calculatedScore < 80) {
      status = "High Risk";
      safetyRating = "C";
    } else if (calculatedScore < 90) {
      safetyRating = "B";
    }

    await pool.query(
      `UPDATE mines
       SET compliance_score = $1,
           safety_rating = $2,
           status = CASE WHEN status IN ('Under Maintenance', 'Decommissioned', 'Inactive') THEN status ELSE $3 END,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $4`,
      [calculatedScore, safetyRating, status, mineId]
    );

    // Automatically recalculate Risk Intelligence for this mine
    try {
      await calculateMineRisk(mineId, { saveSnapshot: true });
    } catch (riskErr) {
      console.error(`Risk calculation error for mine ${mineId}:`, riskErr);
    }

    return calculatedScore;

  } catch (err) {
    console.error("Recalculate mine compliance error:", err);
    return null;
  }
}
