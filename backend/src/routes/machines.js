const express = require("express");
const { query, param, validationResult } = require("express-validator");
const NodeCache = require("node-cache");
const { analyzeMachineReading, fleetSummary } = require("../services/llmService");
const { fetchMachineReadings, fetchMachineById } = require("../services/dataService");

const router = express.Router();
const cache = new NodeCache({ stdTTL: 60, checkperiod: 120 });

// Fleet summary AI insights route
router.get("/fleet/summary", async (req, res, next) => {
  try {
    const cacheKey = "fleet_summary";
    const cached = cache.get(cacheKey);
    if (cached) return res.json(cached);

    const { machines } = await fetchMachineReadings({ limit: 200, company_id: req.user.company_id });

    // Group by machine_id to get the latest reading for each machine
    const latestMap = {};
    (machines || []).forEach((r) => {
      if (!latestMap[r.machine_id]) {
        latestMap[r.machine_id] = r;
      }
    });
    const machinesList = Object.values(latestMap);

    const summary = await fleetSummary(machinesList);
    cache.set(cacheKey, summary, 30);
    res.json(summary);
  } catch (error) {
    next(error);
  }
});

router.get(
  "/",
  [
    query("page").optional().isInt({ min: 1 }).toInt(),
    query("limit").optional().isInt({ min: 1, max: 200 }).toInt(),
    query("status").optional().isIn(["ok", "warning", "critical"]),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ error: true, message: "Invalid query parameters", details: errors.array() });
      }

      const page = req.query.page || 1;
      const limit = req.query.limit || 20;
      const status = req.query.status;

      const cacheKey = `machines_${page}_${limit}_${status || "all"}_${req.user.company_id || "all"}`;
      const cached = cache.get(cacheKey);
      if (cached) return res.json(cached);

      const result = await fetchMachineReadings({ page, limit, status, company_id: req.user.company_id });

      cache.set(cacheKey, result);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  "/:id",
  [param("id").isString().notEmpty()],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ error: true, message: "Invalid machine ID", details: errors.array() });
      }

      const { id } = req.params;
      const cacheKey = `machine_${id}`;
      const cached = cache.get(cacheKey);
      if (cached) return res.json(cached);

      const result = await fetchMachineById(id, req.user.company_id);

      let aiInsight = null;
      try {
        if (result && result.machine) {
          aiInsight = await analyzeMachineReading(result.machine);
        }
      } catch (aiErr) {
        console.warn("Failed to get AI insight for machine:", aiErr.message);
      }

      if (result && result.machine) {
        result.machine.ai_insight = aiInsight;
      }

      cache.set(cacheKey, result, 30);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

module.exports = router;