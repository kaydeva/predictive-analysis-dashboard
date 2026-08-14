const express = require("express");
const { query, validationResult } = require("express-validator");
const NodeCache = require("node-cache");
const { fetchAlerts, fetchRecentAlerts } = require("../services/dataService");

const router = express.Router();
const cache = new NodeCache({ stdTTL: 30, checkperiod: 60 });

router.get(
  "/",
  [
    query("page").optional().isInt({ min: 1 }).toInt(),
    query("limit").optional().isInt({ min: 1, max: 200 }).toInt(),
    query("severity").optional().isIn(["low", "medium", "high", "critical"]),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ error: true, message: "Invalid query parameters", details: errors.array() });
      }

      const page = req.query.page || 1;
      const limit = req.query.limit || 20;
      const severity = req.query.severity;

      const cacheKey = `alerts_${page}_${limit}_${severity || "all"}_${req.user.company_id || "all"}`;
      const cached = cache.get(cacheKey);
      if (cached) return res.json(cached);

      const result = await fetchAlerts({ page, limit, severity, company_id: req.user.company_id });

      cache.set(cacheKey, result);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

router.get("/recent", async (req, res, next) => {
  try {
    const cacheKey = "alerts_recent";
    const cached = cache.get(cacheKey);
    if (cached) return res.json(cached);

    const result = await fetchRecentAlerts(req.user.company_id);

    cache.set(cacheKey, result, 15);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

module.exports = router;