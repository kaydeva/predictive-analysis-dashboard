const fs = require("fs");
const path = require("path");
const { supabaseService } = require("./supabase");

const sampleReadings = [];
try {
  const jsonPath = path.join(__dirname, "../data/sample_readings.json");
  if (fs.existsSync(jsonPath)) {
    const content = fs.readFileSync(jsonPath, "utf-8");
    sampleReadings.push(JSON.parse(content));
  }
} catch (err) {
  console.warn("Could not load local sample_readings.json:", err.message);
}

function getAlertDetails(reading) {
  const prob = reading.failure_probability || 0;
  let severity = "low";
  let message = "System functioning within normal parameters.";

  if (prob > 0.8) {
    severity = "critical";
    message = "Critical failure probability detected.";
  } else if (prob > 0.5) {
    severity = "high";
    message = "High risk of component failure.";
  } else if (prob > 0.3) {
    severity = "medium";
    message = "Elevated failure risk observed.";
  }

  return { severity, message };
}

function normalizeReading(r) {
  if (!r) return r;
  return {
    ...r,
    status: r.status ? r.status.toLowerCase() : "ok",
    anomaly_score: r.anomaly_score != null && r.anomaly_score > 1.0 ? r.anomaly_score / 100.0 : r.anomaly_score ?? 0,
    failure_probability: Number(r.failure_probability ?? 0),
    temperature_celsius: Number(r.temperature_celsius ?? 0),
    vibration_level: Number(r.vibration_level ?? 0),
    pressure_psi: Number(r.pressure_psi ?? 0),
    humidity_percent: Number(r.humidity_percent ?? 0),
    operating_hours: Number(r.operating_hours ?? 0),
    load_percentage: Number(r.load_percentage ?? 0),
    maintenance_required: Boolean(r.maintenance_required),
  };
}

async function fetchMachineReadings({ page = 1, limit = 20, status, severity, company_id }) {
  // Demo mode: no company_id -> serve the curated sample dataset directly
  if (!company_id) {
    return buildSampleMachineResponse({ page, limit, status, severity });
  }

  try {
    // Fetch the company's readings (most recent first), then keep only the
    // LATEST reading per machine so the dashboard shows one row per machine.
    const { data, error } = await supabaseService
      .from("machine_readings")
      .select("*")
      .eq("company_id", company_id)
      .order("timestamp", { ascending: false })
      .limit(10000);

    if (error) throw error;

    return paginateMachines(dedupeLatest(data || []), { page, limit, status, severity });
  } catch (dbError) {
    console.warn("Supabase query failed, using fallback data:", dbError.message);
    return buildSampleMachineResponse({ page, limit, status, severity });
  }
}

/** Keep only the newest row per machine_id (input must be sorted newest-first) */
function dedupeLatest(readings) {
  const seen = new Set();
  const out = [];
  for (const r of readings) {
    if (!r || seen.has(r.machine_id)) continue;
    seen.add(r.machine_id);
    out.push(r);
  }
  return out;
}

/** Filter, paginate and shape a list of raw readings into the machines response */
function paginateMachines(machines, { page = 1, limit = 20, status, severity }) {
  let filtered = machines;

  if (status) {
    filtered = filtered.filter((r) => (r.status || "").toLowerCase() === status.toLowerCase());
  }

  if (severity) {
    const statusMap = { low: "ok", medium: "warning", high: "critical", critical: "critical" };
    const targetStatus = statusMap[severity.toLowerCase()];
    if (targetStatus) {
      filtered = filtered.filter((r) => (r.status || "").toLowerCase() === targetStatus.toLowerCase());
    }
  }

  const total = filtered.length;
  const offset = (page - 1) * limit;
  const paged = filtered.slice(offset, offset + limit).map((r) => {
    const norm = normalizeReading(r);
    return {
      ...norm,
      prediction_summary: {
        failure_probability: norm.failure_probability,
        anomaly_score: norm.anomaly_score,
        status: norm.status,
      },
    };
  });

  return {
    machines: paged,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

function buildSampleMachineResponse({ page = 1, limit = 20, status, severity }) {
  const sorted = [...(sampleReadings[0] || [])].sort(
    (a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0)
  );
  return paginateMachines(dedupeLatest(sorted), { page, limit, status, severity });
}

async function fetchAlerts({ page = 1, limit = 20, severity, company_id }) {
  // Demo mode: no company_id -> serve the curated sample dataset directly
  if (!company_id) {
    return buildSampleAlertsResponse({ page, limit, severity });
  }

  try {
    let dbQuery = supabaseService
      .from("machine_readings")
      .select("*, alerts(*)", { count: "exact" });

    // Join with alerts table and filter by company_id
    if (company_id) {
      dbQuery = dbQuery.eq("machine_readings.company_id", company_id);
    }

    if (severity) {
      const statusMap = { low: "ok", medium: "warning", high: "critical", critical: "critical" };
      const statusVal = statusMap[severity];
      if (statusVal) {
        dbQuery = dbQuery.ilike("machine_readings.status", statusVal);
      }
    }

    const offset = (page - 1) * limit;
    const { data, error, count } = await dbQuery
      .order("alerts.timestamp", { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) throw error;

    const alerts = (data || []).map((item) => {
      const normalized = normalizeReading(item);
      return {
        ...normalized,
        ...getAlertDetails(normalized),
      };
    });

    return {
      alerts,
      pagination: {
        page,
        limit,
        total: count,
        totalPages: Math.ceil((count || 0) / limit),
      },
    };
  } catch (dbError) {
    console.warn("Supabase alerts query failed, using fallback data:", dbError.message);
    return buildSampleAlertsResponse({ page, limit, severity });
  }
}

function buildSampleAlertsResponse({ page = 1, limit = 20, severity }) {
  let filtered = [...(sampleReadings[0] || [])];

  if (severity) {
    const statusMap = { low: "ok", medium: "warning", high: "critical", critical: "critical" };
    const targetStatus = statusMap[severity.toLowerCase()];
    if (targetStatus) {
      filtered = filtered.filter((r) => (r.status || "").toLowerCase() === targetStatus.toLowerCase());
    }
  }

  const total = filtered.length;
  const offset = (page - 1) * limit;
  const alerts = filtered.slice(offset, offset + limit).map((r) => {
    const norm = normalizeReading(r);
    return {
      ...norm,
      ...getAlertDetails(norm),
    };
  });

  return {
    alerts,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

async function fetchRecentAlerts(company_id) {
  // Demo mode: no company_id -> serve the curated sample dataset directly
  if (!company_id) {
    const filtered = (sampleReadings[0] || [])
      .filter((r) => ["warning", "critical"].includes((r.status || "").toLowerCase()))
      .slice(0, 10);

    const alerts = filtered.map((r) => {
      const norm = normalizeReading(r);
      return {
        ...norm,
        ...getAlertDetails(norm),
      };
    });

    return { alerts };
  }

  try {
    const { data, error } = await supabaseService
      .from("machine_readings")
      .select("*, alerts(*)")
      .in("status", ["warning", "critical", "Warning", "Critical", "WARNING", "CRITICAL"])
      .eq("company_id", company_id)
      .order("timestamp", { ascending: false })
      .limit(10);

    if (error) throw error;

    const alerts = (data || []).map((item) => {
      const normalized = normalizeReading(item);
      return {
        ...normalized,
        ...getAlertDetails(normalized),
      };
    });

    return { alerts };
  } catch (dbError) {
    console.warn("Supabase recent alerts failed, using fallback data:", dbError.message);

    const filtered = (sampleReadings[0] || [])
      .filter((r) => ["warning", "critical"].includes((r.status || "").toLowerCase()))
      .slice(0, 10);

    const alerts = filtered.map((r) => {
      const norm = normalizeReading(r);
      return {
        ...norm,
        ...getAlertDetails(norm),
      };
    });

    return { alerts };
  }
}

async function fetchMachineById(id, company_id) {
  // Demo mode: no company_id -> serve the curated sample dataset directly
  if (!company_id) {
    return buildSampleMachineById(id);
  }

  try {
    const { data, error } = await supabaseService
      .from("machine_readings")
      .select("*")
      .eq("machine_id", id)
      .eq("company_id", company_id)
      .order("timestamp", { ascending: false })
      .limit(100);

    if (error) throw error;
    if (!data || data.length === 0) throw new Error("Machine not found in Supabase");

    const rawLatest = data[0];
    const latestReading = normalizeReading(rawLatest);
    const historicalData = data.slice(1).map(normalizeReading);

    return {
      machine: {
        machine_id: id,
        ...latestReading,
        historical_readings: historicalData,
      },
    };
  } catch (dbError) {
    console.warn(`Supabase fetchMachineById(${id}) failed, using fallback data:`, dbError.message);
    return buildSampleMachineById(id);
  }
}

function buildSampleMachineById(id) {
  const machineReadings = sampleReadings[0].filter((r) => r.machine_id === id);
  if (machineReadings.length === 0) {
    const fallbackList = sampleReadings[0].slice(0, 50);
    const rawLatest = fallbackList[0] || {};
    const latestReading = normalizeReading(rawLatest);
    const historicalData = fallbackList.slice(1).map(normalizeReading);
    return {
      machine: {
        machine_id: id,
        ...latestReading,
        historical_readings: historicalData,
      },
    };
  }

  const rawLatest = machineReadings[0];
  const latestReading = normalizeReading(rawLatest);
  const historicalData = machineReadings.slice(1).map(normalizeReading);

  return {
    machine: {
      machine_id: id,
      ...latestReading,
      historical_readings: historicalData,
    },
  };
}

module.exports = {
  fetchMachineReadings,
  fetchAlerts,
  fetchRecentAlerts,
  fetchMachineById,
  getAlertDetails,
  sampleReadings,
};