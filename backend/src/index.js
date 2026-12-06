require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const compression = require("compression");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");

// Import Supabase service (has both anon and service role clients)
const { supabase, supabaseService } = require("./services/supabase");

// ── Optional auth middleware ───────────────────────────────────────────────
// If a valid Bearer token (Supabase JWT) is present, resolve the user and
// their company_id from the email domain. If no token is sent (e.g. demo
// mode), req.user stays "demo" and the data layer serves mock data.
async function optionalAuth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    if (!header.startsWith("Bearer ")) {
      req.user = { id: null, email: null, company_id: null, is_admin: false, demo: true };
      return next();
    }

    const token = header.slice(7);
    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data?.user) {
      req.user = { id: null, email: null, company_id: null, is_admin: false, demo: true };
      return next();
    }

    const email = data.user.email || "";
    const domain = (email.split("@")[1] || "").toLowerCase();
    const isAdmin = ["kawthr.com"].includes(domain);

    let company_id = null;
    if (domain) {
      const { data: company } = await supabaseService
        .from("company_profiles")
        .select("id")
        .eq("email_domain", domain)
        .maybeSingle();

      // Auto-create the company profile if it doesn't exist yet (service role bypasses RLS)
      if (!company) {
        const metaName = data.user.user_metadata?.company_name;
        const companyName =
          (metaName || email.split("@")[0] || domain).replace(/[._-]+/g, " ").trim() || "Company";
        const { data: newCompany, error: createErr } = await supabaseService
          .from("company_profiles")
          .insert({ name: companyName, email_domain: domain })
          .select("id")
          .single();
        if (!createErr && newCompany) {
          company_id = newCompany.id;
          console.log(`Auto-created company profile for domain ${domain}`);
        }
      } else {
        company_id = company.id;
      }
    }

    req.user = {
      id: data.user.id,
      email,
      company_id,
      is_admin: isAdmin,
      demo: false,
    };
    next();
  } catch (err) {
    console.error("Auth middleware error:", err.message);
    req.user = { id: null, email: null, company_id: null, is_admin: false, demo: true };
    next();
  }
}

const app = express();

// Trust Railway / reverse proxy headers (needed for express-rate-limit X-Forwarded-For)
app.set("trust proxy", 1);

// Security middleware
app.use(helmet());
app.use(compression());
app.use(morgan("combined"));

// CORS configuration
const allowedOrigins = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(",")
  : [];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, curl, postman)
      if (!origin) return callback(null, true);

      if (allowedOrigins.length === 0 || allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
  })
);

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please try again later." },
});
app.use("/api/", limiter);

// Parse JSON bodies
app.use(express.json({ limit: "10mb" }));

// Routes
const machineRoutes = require("./routes/machines");
const alertRoutes = require("./routes/alerts");
const predictRoutes = require("./routes/predict");

app.use("/api", optionalAuth);
app.use("/api/machines", machineRoutes);
app.use("/api/machine_readings", machineRoutes);
app.use("/api/alerts", alertRoutes);
app.use("/api/predict", predictRoutes);

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    status: "healthy",
    service: "predictive-maintenance-backend",
    timestamp: new Date().toISOString(),
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err.stack || err.message || err);
  const statusCode = err.statusCode || 500;
  const message =
    process.env.NODE_ENV === "production"
      ? "Internal server error"
      : err.message || "Internal server error";

  res.status(statusCode).json({
    error: true,
    message,
    ...(process.env.NODE_ENV !== "production" && { details: err.details, stack: err.stack }),
  });
});

// Start server
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT} in ${process.env.NODE_ENV || "development"} mode`);
});

module.exports = app;