import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Thermometer,
  Waves,
  Gauge,
  Droplets,
  Clock,
  HardDrive,
  Plus,
  Send,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import { supabaseClient, predictReading } from "../services/api";

const DEFAULT_FIELDS = {
  temperature_celsius: 72,
  vibration_level: 6.2,
  pressure_psi: 105,
  humidity_percent: 45,
  load_percentage: 60,
  operating_hours: 4200,
};

export default function DataEntry() {
  const navigate = useNavigate();
  const [fields, setFields] = useState(DEFAULT_FIELDS);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [prediction, setPrediction] = useState(null);
  const [aiInsight, setAiInsight] = useState(null);

  useEffect(() => {
    // Require login — if no session, send to auth
    supabaseClient.auth.getSession().then(({ data: { session } }) => {
      if (!session) navigate("/signup");
    });
  }, [navigate]);

  const updateField = (key, value) => {
    setFields((f) => ({ ...f, [key]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      // Send readings to the backend: it predicts with AI, generates an
      // insight (Gemini/DeepSeek/Groq) and saves everything to Supabase
      // under the signed-in user's company_id.
      const machineId = `MCH-${Date.now().toString().slice(-4)}`;
      const result = await predictReading({
        machine_id: machineId,
        ...fields,
      });

      setPrediction(result.prediction || null);
      setAiInsight(result.ai_insight?.insight || null);
      setSuccess(true);

      // After analysis, go to the dashboard to see it
      setTimeout(() => navigate("/dashboard"), 2500);
    } catch (err) {
      setError(err.message || "Failed to analyze data. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputs = [
    { key: "temperature_celsius", label: "Temperature (°C)", icon: Thermometer, min: 0, max: 200, step: 0.1 },
    { key: "vibration_level", label: "Vibration (mm/s)", icon: Waves, min: 0, max: 50, step: 0.1 },
    { key: "pressure_psi", label: "Pressure (PSI)", icon: Gauge, min: 0, max: 500, step: 0.1 },
    { key: "humidity_percent", label: "Humidity (%)", icon: Droplets, min: 0, max: 100, step: 0.1 },
    { key: "load_percentage", label: "Load (%)", icon: HardDrive, min: 0, max: 100, step: 0.1 },
    { key: "operating_hours", label: "Operating Hours", icon: Clock, min: 0, max: 100000, step: 1 },
  ];

  return (
    <div className="min-h-screen bg-gray-950 relative overflow-hidden py-16 px-4">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-emerald-900/20 via-gray-950 to-gray-950 pointer-events-none" />

      <div className="relative z-10 max-w-3xl mx-auto">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-gray-400 hover:text-white text-sm mb-8 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to home
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-10"
        >
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
              <Plus className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-white">Enter Machine Data</h1>
              <p className="text-gray-400 mt-1">
                Our AI will analyze these readings, predict failure risk, and save the
                analysis to your dashboard.
              </p>
            </div>
          </div>
        </motion.div>

        {success && prediction ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass-card rounded-3xl p-8 text-center border border-emerald-500/20"
          >
            <div className="w-20 h-20 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center mx-auto mb-6">
              <Send className="w-9 h-9 text-emerald-400" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">Analysis Complete!</h2>
            <p className="text-gray-400 mb-8">
              Your data has been analyzed and saved. Taking you to the dashboard...
            </p>

            <div className="grid grid-cols-2 gap-4 max-w-md mx-auto mb-6">
              <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
                <p className="text-xs text-gray-400 uppercase tracking-wider mb-1">Failure Risk</p>
                <p className="text-2xl font-bold text-emerald-400">
                  {((prediction.failure_probability || 0) * 100).toFixed(1)}%
                </p>
              </div>
              <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
                <p className="text-xs text-gray-400 uppercase tracking-wider mb-1">Anomaly Score</p>
                <p className="text-2xl font-bold text-cyan-400">
                  {((prediction.anomaly_score || 0) * 100).toFixed(1)}%
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-cyan-500/5 border border-cyan-500/20 p-5 text-left">
              <p className="text-xs text-cyan-300 uppercase tracking-wider mb-2">
                AI Insight {aiInsight ? "· powered by AI" : ""}
              </p>
              <p className="text-gray-300 text-sm leading-relaxed">
                {aiInsight ||
                  "Your machine is being analyzed. Insights will appear on the dashboard."}
              </p>
            </div>
          </motion.div>
        ) : (
          <motion.form
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            onSubmit={handleSubmit}
            className="glass-card rounded-3xl p-8"
          >
            {error && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 mb-6 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                <p className="text-red-400 text-sm">{error}</p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {inputs.map(({ key, label, icon: Icon, min, max, step }) => (
                <div key={key}>
                  <label className="block text-sm text-gray-300 mb-1.5 font-medium">
                    {label}
                  </label>
                  <div className="relative">
                    <Icon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                    <input
                      type="number"
                      min={min}
                      max={max}
                      step={step}
                      required
                      value={fields[key]}
                      onChange={(e) => updateField(key, e.target.valueAsNumber)}
                      className="w-full bg-gray-900/60 border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-white placeholder-gray-500 focus:outline-none focus:border-emerald-400/60 focus:ring-1 focus:ring-emerald-400/30 transition-all"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-8 flex items-center justify-between gap-4">
              <p className="text-xs text-gray-500 max-w-xs">
                One reading per machine. Add more machines anytime from the "Add Machine" action after sign-in.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 bg-emerald-500/90 hover:bg-emerald-500 text-white font-semibold px-7 py-3 rounded-xl transition-all disabled:opacity-60 disabled:cursor-not-allowed shrink-0"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" /> Analyzing...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" /> Analyze with AI
                  </>
                )}
              </button>
            </div>
          </motion.form>
        )}
      </div>
    </div>
  );
}