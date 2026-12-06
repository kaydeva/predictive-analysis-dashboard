import axios from "axios";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "https://wpfkrkwrlurjgescbbtv.supabase.co";
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndwZmtya3dybHVyamdlc2NiYnR2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY0MzQzMjEsImV4cCI6MjEwMjAxMDMyMX0.2VZV91vL29ZqL3u8_ONqibjGlwh7BCV7tmF3JdaEDKE";

const api = axios.create({
  baseURL:
    import.meta.env.DEV
      ? import.meta.env.VITE_API_URL || "/api"
      : "https://predictive-analysis-dashboard-production-a3580302.up.railway.app/api",
  timeout: 20000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Attach the user's Supabase JWT to every backend request so the
// backend can resolve company_id and isolate data per company.
api.interceptors.request.use(async (config) => {
  try {
    const { data } = await supabaseClient.auth.getSession();
    if (data?.session?.access_token) {
      config.headers.Authorization = `Bearer ${data.session.access_token}`;
    }
  } catch (_) {
    /* demo mode - no token */
  }
  return config;
});

// Unwrap response data and normalize errors
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const message =
      error.response?.data?.message || error.message || "An error occurred";
    return Promise.reject(new Error(message));
  }
);

// Supabase client for authentication (session persisted so users
// land directly on the dashboard on their next visit)
const supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export { api, supabaseClient };

export const getMachines = (params = {}) => api.get("/machine_readings", { params });

export const getMachine = (id) => api.get(`/machine_readings/${id}`);

export const getAlerts = (params = {}) => api.get("/alerts", { params });

export const getRecentAlerts = () => api.get("/alerts/recent");

export const predictReading = (data) => api.post("/predict", data);

export const getHealth = () => api.get("/health");

export default api;