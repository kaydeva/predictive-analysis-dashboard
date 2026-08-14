const express = require("express");
const { body, validationResult } = require("express-validator");
const { supabaseService } = require("../services/supabase");
const { predictFailure } = require("../services/aiService");
const { checkAndCreateAlert } = require("../services/alertService");
const { sendAlertEmail } = require("../services/emailService");
const { analyzeMachineReading } = require("../services/llmService");

const router = express.Router();

// Predictive analysis (saving a reading) requires a signed-in user
function requireUser(req, res, next) {
  if (!req.user || req.user.demo) {
    return res.status(401).json({
      error: true,
      message: "Please sign in to run AI predictive analysis.",
    });
  }
  next();
}

router.post(
  "/",
  [
    body("machine_id").isString().notEmpty().withMessage("machine_id is required"),
    body("temperature_celsius").isFloat({ min: 0, max: 200 }).withMessage("temperature_celsius must be 0-200"),
    body("vibration_level").isFloat({ min: 0, max: 50 }).withMessage("vibration_level must be 0-50"),
    body("pressure_psi").isFloat({ min: 0, max: 500 }).withMessage("pressure_psi must be 0-500"),
    body("humidity_percent").isFloat({ min: 0, max: 100 }).withMessage("humidity_percent must be 0-100"),
    body("load_percentage").isFloat({ min: 0, max: 100 }).withMessage("load_percentage must be 0-100"),
    body("operating_hours").isFloat({ min: 0 }).withMessage("operating_hours must be positive"),
  ],
  requireUser,
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ error: true, message: "Validation failed", details: errors.array() });
      }

      const { machine_id, ...sensorData } = req.body;

      const prediction = await predictFailure(sensorData);

      // Generate AI-powered insights FIRST so they can be saved with the reading
      let aiInsight = null;
      try {
        const readingForAi = {
          machine_id,
          status: prediction.status,
          failure_probability: prediction.failure_probability,
          anomaly_score: prediction.anomaly_score,
          ...sensorData,
        };
        aiInsight = await analyzeMachineReading(readingForAi);
      } catch (aiErr) {
        console.warn("AI insight failed for prediction:", aiErr.message);
      }

      const readingRow = {
        machine_id,
        company_id: req.user.company_id,
        timestamp: new Date().toISOString(),
        ...sensorData,
        failure_probability: prediction.failure_probability,
        anomaly_score: prediction.anomaly_score,
        status: prediction.status,
        error_code: prediction.failure_probability > 0.7 ? "HIGH_RISK" : "NONE",
        maintenance_required: prediction.failure_probability > 0.5,
        ai_insight: aiInsight?.insight || null,
        ai_provider: aiInsight?.provider || null,
      };

      // Insert with the AI insight; if the schema predates those columns,
      // fall back to inserting without them so the reading is never lost.
      let insertResult = await supabaseService.from("machine_readings").insert(readingRow);
      let insertError = insertResult?.error;

      if (insertError && /ai_insight|ai_provider/.test(insertError.message)) {
        const { ai_insight, ai_provider, ...baseRow } = readingRow;
        insertResult = await supabaseService.from("machine_readings").insert(baseRow);
        insertError = insertResult?.error;
        console.warn(
          "ai_insight/ai_provider columns missing in DB — insight not persisted. Run the ALTER TABLE from supabase-schema.sql."
        );
      }

      if (insertError) {
        console.error("Failed to insert reading:", insertError.message);
      }

      const alert = await checkAndCreateAlert(machine_id, prediction, sensorData);

      if (alert) {
        sendAlertEmail(alert).catch((err) =>
          console.error("Failed to send alert email:", err.message)
        );
      }

      res.json({
        prediction,
        alert_created: !!alert,
        alert,
        ai_insight: aiInsight,
      });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  "/batch",
  [
    body("readings")
      .isArray({ min: 1, max: 100 })
      .withMessage("readings must be an array of 1-100 readings"),
  ],
  requireUser,
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ error: true, message: "Validation failed", details: errors.array() });
      }

      const { readings } = req.body;
      const results = [];

      for (const reading of readings) {
        try {
          const { machine_id, ...sensorData } = reading;
          const prediction = await predictFailure(sensorData);

          let aiInsight = null;
          try {
            const readingForAi = {
              machine_id,
              status: prediction.status,
              failure_probability: prediction.failure_probability,
              anomaly_score: prediction.anomaly_score,
              ...sensorData,
            };
            aiInsight = await analyzeMachineReading(readingForAi);
          } catch (aiErr) {
            console.warn("AI insight failed for prediction:", aiErr.message);
          }

          const readingRow = {
            machine_id,
            company_id: req.user.company_id,
            timestamp: new Date().toISOString(),
            ...sensorData,
            failure_probability: prediction.failure_probability,
            anomaly_score: prediction.anomaly_score,
            status: prediction.status,
            error_code: prediction.failure_probability > 0.7 ? "HIGH_RISK" : "NONE",
            maintenance_required: prediction.failure_probability > 0.5,
            ai_insight: aiInsight?.insight || null,
            ai_provider: aiInsight?.provider || null,
          };

          let insertResult = await supabaseService.from("machine_readings").insert(readingRow);
          let insertError = insertResult?.error;

          if (insertError && /ai_insight|ai_provider/.test(insertError.message)) {
            const { ai_insight, ai_provider, ...baseRow } = readingRow;
            insertResult = await supabaseService.from("machine_readings").insert(baseRow);
            insertError = insertResult?.error;
          }

          const alert = await checkAndCreateAlert(machine_id, prediction, sensorData);
          if (alert) {
            sendAlertEmail(alert).catch((err) =>
              console.error("Failed to send alert email:", err.message)
            );
          }

          results.push({
            machine_id,
            prediction,
            alert_created: !!alert,
            inserted: !insertError,
          });
        } catch (innerError) {
          results.push({
            machine_id: reading.machine_id || "unknown",
            error: innerError.message,
          });
        }
      }

      res.json({ results });
    } catch (error) {
      next(error);
    }
  }
);

module.exports = router;