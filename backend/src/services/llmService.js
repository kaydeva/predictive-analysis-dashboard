const OpenAI = require("openai");
const axios = require("axios");
// ────────────────────────────────────────────────────────────────────────────
// Smart multi-provider AI engine
//
// Order is rotated so the healthiest provider is tried first. When a provider
// runs out of credits / hits a quota error (429, 402, insufficient_quota),
// it is put on cooldown and skipped until it heals. Successful responses are
// cached so identical readings don't burn credits twice.
// ────────────────────────────────────────────────────────────────────────────

const COOLDOWN_MS = 60 * 1000; // 1 min per provider after a quota/limit error
const MAX_CACHE_SIZE = 200;
const REQUEST_TIMEOUT_MS = 15000; // hard cap per provider call so nothing hangs

const providers = [
  { name: "gemini", health: { consecutiveFailures: 0, cooldownUntil: 0 } },
  { name: "deepseek", health: { consecutiveFailures: 0, cooldownUntil: 0 } },
  { name: "groq", health: { consecutiveFailures: 0, cooldownUntil: 0 } },
];

const insightCache = new Map(); // promptHash -> { insight, provider }

// ── Clients ─────────────────────────────────────────────────────────────────

function getDeepseekClient() {
  if (!process.env.DEEPSEEK_API_KEY) return null;
  return new OpenAI({
    apiKey: process.env.DEEPSEEK_API_KEY,
    baseURL: process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com",
    timeout: REQUEST_TIMEOUT_MS,
    maxRetries: 1,
  });
}

function getGeminiClient() {
  if (!process.env.GEMINI_API_KEY) return null;
  return new OpenAI({
    apiKey: process.env.GEMINI_API_KEY,
    baseURL: "https://generativelanguage.googleapis.com/v1beta/openai",
    timeout: REQUEST_TIMEOUT_MS,
    maxRetries: 1,
  });
}

function getGroqClient() {
  if (!process.env.GROQ_API_KEY) return null;
  return new OpenAI({
    apiKey: process.env.GROQ_API_KEY,
    baseURL: "https://api.groq.com/openai/v1",
    timeout: REQUEST_TIMEOUT_MS,
    maxRetries: 1,
  });
}

// ── Health helpers ──────────────────────────────────────────────────────────

function isQuotaError(err) {
  const status = err?.status || err?.response?.status || err?.statusCode;
  const msg = `${err?.message || ""} ${err?.response?.data?.error?.message || ""}`.toLowerCase();
  return (
    status === 429 ||
    status === 402 ||
    status === 408 ||
    status === 529 ||
    /(quota|credit|insufficient|rate.?limit|billing|429|overloaded|resource.?exhausted|capacity)/.test(msg)
  );
}

function isHealthy(provider) {
  return Date.now() >= provider.health.cooldownUntil;
}

function markFailure(provider, err) {
  provider.health.consecutiveFailures += 1;
  if (isQuotaError(err) || provider.health.consecutiveFailures >= 3) {
    provider.health.cooldownUntil = Date.now() + COOLDOWN_MS;
    console.warn(
      `[AI] ${provider.name} cooling down for ${COOLDOWN_MS / 1000}s ` +
        `(fails=${provider.health.consecutiveFailures}, quota=${isQuotaError(err)})`
    );
  }
}

function markSuccess(provider) {
  provider.health.consecutiveFailures = 0;
  provider.health.cooldownUntil = 0;
}

/** Return providers sorted so healthy, long-idle ones come first */
function orderedProviders() {
  return [...providers]
    .filter(isHealthy)
    .sort((a, b) => a.health.cooldownUntil - b.health.cooldownUntil);
}

function cachedInsight(prompt) {
  return insightCache.get(cacheKey(prompt));
}

function cacheKey(prompt) {
  // Cheap hash so we don't store the full prompt
  let hash = 0;
  for (let i = 0; i < prompt.length; i++) {
    hash = (hash * 31 + prompt.charCodeAt(i)) >>> 0;
  }
  return `${hash}-${prompt.length}`;
}

function rememberInsight(prompt, insight, provider) {
  insightCache.set(cacheKey(prompt), { insight, provider });
  if (insightCache.size > MAX_CACHE_SIZE) {
    const oldest = insightCache.keys().next().value;
    insightCache.delete(oldest);
  }
}

// ── Individual provider calls ───────────────────────────────────────────────

/** OpenAI-compatible chat completion. Returns trimmed text. */
async function chatCompletion(providerName, client, model, prompt, maxTokens) {
  const resp = await client.chat.completions.create({
    model,
    messages: [{ role: "user", content: prompt }],
    max_tokens: maxTokens,
    temperature: 0.4,
  });
  return String(resp.choices?.[0]?.message?.content || "").trim();
}

async function callProvider(name, prompt, maxTokens) {
  switch (name) {
    case "deepseek": {
      const client = getDeepseekClient();
      if (!client) return null;
      return await chatCompletion("deepseek", client, "deepseek-chat", prompt, maxTokens);
    }
    case "groq": {
      const client = getGroqClient();
      if (!client) return null;
      return await chatCompletion("groq", client, "llama-3.1-8b-instant", prompt, maxTokens);
    }
    case "gemini": {
      const client = getGeminiClient();
      if (!client) return null;
      let lastErr;
      // Try current models first, fall back to older ones
      for (const model of ["gemini-3.1-flash-lite", "gemini-3.6-flash", "gemini-flash-latest"]) {
        try {
          return await chatCompletion("gemini", client, model, prompt, maxTokens);
        } catch (err) {
          lastErr = err;
        }
      }
      throw lastErr;
    }
    default:
      return null;
  }
}

// ── Public API ──────────────────────────────────────────────────────────────

/**
 * Analyze a machine reading using whichever provider is healthy.
 * Automatically fails over between Gemini -> DeepSeek -> Groq when one
 * runs out of credits, and never retries an exhausted provider for a while.
 * Returns { insight, provider }.
 */
async function analyzeMachineReading(reading) {
  const prompt = buildPrompt(reading);

  const cached = cachedInsight(prompt);
  if (cached && cached.insight && cached.insight !== "AI analysis unavailable. Check API keys and connectivity.") {
    return { insight: cached.insight, provider: cached.provider, cached: true };
  }

  const attempts = orderedProviders();
  if (attempts.length === 0) {
    // All providers on cooldown — use the local smart fallback instead
    return { insight: buildLocalInsight(reading), provider: "local" };
  }

  for (const provider of attempts) {
    try {
      const text = await callProvider(provider.name, prompt, 256);
      if (text) {
        markSuccess(provider);
        rememberInsight(prompt, text, provider.name);
        return { insight: text, provider: provider.name };
      }
    } catch (err) {
      console.warn(`[AI] ${provider.name} failed:`, err?.message || err);
      markFailure(provider, err);
    }
  }

  return { insight: buildLocalInsight(reading), provider: "local" };
}

/**
 * Local smart fallback: deterministic, no API credits used, still useful.
 * Used when every provider is down or out of credits.
 */
function buildLocalInsight(reading) {
  const prob = Number(reading.failure_probability || 0);
  const anomaly = Number(reading.anomaly_score || 0);
  const temp = Number(reading.temperature_celsius || 0);
  const vib = Number(reading.vibration_level || 0);
  const hours = Number(reading.operating_hours || 0);

  if (prob >= 0.7) {
    return `Critical risk detected: ${(prob * 100).toFixed(0)}% failure probability with anomaly score ${(anomaly * 100).toFixed(0)}%. Temperature ${temp}°C and vibration ${vib} mm/s indicate an imminent failure — schedule maintenance immediately.`;
  }
  if (prob >= 0.4) {
    return `Warning: ${(prob * 100).toFixed(0)}% failure probability. Vibration ${vib} mm/s and ${hours} operating hours suggest early wear — plan maintenance within 7 days.`;
  }
  return `Machine healthy (${(prob * 100).toFixed(0)}% failure probability). No anomalies detected; continue routine monitoring.`;
}

// ── Shared prompt builder ───────────────────────────────────────────────────
function buildPrompt(reading) {
  return `You are an industrial predictive-maintenance AI.
Analyze the sensor reading below and provide a concise 2-3 sentence insight about the machine's health, highlight any concerning trends, and recommend the most important maintenance action.

Machine ID: ${reading.machine_id}
Status: ${reading.status}
Failure Probability: ${((reading.failure_probability || 0) * 100).toFixed(1)}%
Anomaly Score: ${((reading.anomaly_score || 0) * 100).toFixed(1)}%
Temperature: ${reading.temperature_celsius}°C
Vibration: ${reading.vibration_level} mm/s
Pressure: ${reading.pressure_psi} PSI
Humidity: ${reading.humidity_percent}%
Load: ${reading.load_percentage}%
Operating Hours: ${reading.operating_hours}

Respond with ONLY the insight text. No headers, no bullet points.`;
}

/**
 * Generate a fleet-level summary from an array of machine readings.
 * Same smart failover applies; falls back to a locally computed summary.
 */
async function fleetSummary(machines) {
  const critical = machines.filter((m) => m.status === "critical").length;
  const warning = machines.filter((m) => m.status === "warning").length;
  const avgRisk = machines.length
    ? machines.reduce((s, m) => s + (m.failure_probability || 0), 0) / machines.length
    : 0;

  const prompt = `You are an industrial predictive-maintenance AI.
Fleet summary:
- Total machines: ${machines.length}
- Critical: ${critical}
- Warning: ${warning}
- Average failure probability: ${(avgRisk * 100).toFixed(1)}%

Provide a 2-sentence executive summary of fleet health and the top priority action.
Respond with ONLY the summary text.`;

  const cached = cachedInsight(prompt);
  if (cached && cached.insight && !cached.insight.startsWith("AI fleet summary unavailable")) {
    return { summary: cached.insight, provider: cached.provider, cached: true };
  }

  const attempts = orderedProviders();
  for (const provider of attempts) {
    try {
      const text = await callProvider(provider.name, prompt, 200);
      if (text) {
        markSuccess(provider);
        rememberInsight(prompt, text, provider.name);
        return { summary: text, provider: provider.name };
      }
    } catch (err) {
      console.warn(`[AI] ${provider.name} fleet summary failed:`, err?.message || err);
      markFailure(provider, err);
    }
  }

  return {
    summary:
      `Fleet health: ${machines.length} machines monitored, ${critical} critical, ${warning} warning, ` +
      `average failure risk ${(avgRisk * 100).toFixed(1)}%. ` +
      (critical > 0
        ? "Focus maintenance on critical machines first."
        : warning > 0
          ? "Schedule maintenance for warning machines within 7 days."
          : "All machines operating within normal parameters."),
    provider: "local",
  };
}

module.exports = { analyzeMachineReading, fleetSummary };