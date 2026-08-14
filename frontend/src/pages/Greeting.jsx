import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Activity,
  PlayCircle,
  UserPlus,
  ShieldCheck,
  Sparkles,
  Gauge,
  BellRing,
} from "lucide-react";
import { supabaseClient } from "../services/api";

export default function GreetingPage() {
  const navigate = useNavigate();

  useEffect(() => {
    // If a session already exists, go straight to the dashboard
    supabaseClient.auth.getSession().then(({ data: { session } }) => {
      if (session) navigate("/dashboard");
    });
  }, [navigate]);

  const goDemo = () => navigate("/dashboard");
  const goAuth = () => navigate("/signup");

  return (
    <div className="min-h-screen bg-gray-950 relative overflow-hidden">
      {/* Ambient background glows */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-emerald-900/20 via-gray-950 to-gray-950 pointer-events-none" />
      <div className="absolute -top-40 -right-40 w-[32rem] h-[32rem] bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -left-40 w-[32rem] h-[32rem] bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 min-h-screen flex flex-col items-center justify-center py-16">
        {/* Hero */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: "easeOut" }}
          className="text-center mb-14"
        >
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 mb-8">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            <span className="text-sm text-emerald-300">AI-Powered Predictive Maintenance</span>
          </div>

          <h1 className="text-5xl md:text-7xl font-bold text-white tracking-tight mb-6">
            Know Your Machines
            <span className="block text-gradient">Before They Fail</span>
          </h1>

          <p className="text-lg md:text-xl text-gray-400 max-w-2xl mx-auto leading-relaxed">
            Connect your industrial sensors, let our AI analyze thousands of
            readings, and get clear predictions, anomaly alerts, and maintenance
            recommendations — all in one premium dashboard.
          </p>

          {/* Feature row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl mx-auto mt-12">
            {[
              { icon: Gauge, title: "Real-Time Sensors", desc: "Temperature, vibration, pressure & more" },
              { icon: Sparkles, title: "AI Predictions", desc: "Gemini, DeepSeek & Groq powered insights" },
              { icon: BellRing, title: "Smart Alerts", desc: "Instant maintenance notifications" },
            ].map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 + i * 0.15 }}
                className="glass-card rounded-2xl p-5 text-left"
              >
                <f.icon className="w-6 h-6 text-emerald-400 mb-3" />
                <h3 className="text-white font-semibold mb-1">{f.title}</h3>
                <p className="text-sm text-gray-400">{f.desc}</p>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Two options */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6, duration: 0.6 }}
          className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-4xl"
        >
          {/* View Demo */}
          <motion.button
            whileHover={{ scale: 1.02, y: -4 }}
            whileTap={{ scale: 0.98 }}
            onClick={goDemo}
            className="group glass-card rounded-3xl p-8 text-left border border-emerald-500/20 hover:border-emerald-500/50 transition-all text-start"
          >
            <div className="flex items-center justify-between mb-6">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                <PlayCircle className="w-7 h-7 text-emerald-400" />
              </div>
              <span className="text-xs font-medium px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                No account needed
              </span>
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">View Demo</h2>
            <p className="text-gray-400 text-sm leading-relaxed mb-6">
              Explore the full dashboard instantly with 2,000+ sample machine
              readings. See the analytics, alerts, and AI insights in action —
              perfect for evaluating the platform.
            </p>
            <span className="inline-flex items-center gap-2 text-emerald-400 font-medium group-hover:gap-3 transition-all">
              <Activity className="w-4 h-4" /> Launch Demo Dashboard
            </span>
          </motion.button>

          {/* Create Account / Sign In */}
          <motion.button
            whileHover={{ scale: 1.02, y: -4 }}
            whileTap={{ scale: 0.98 }}
            onClick={goAuth}
            className="group glass-card rounded-3xl p-8 text-left border border-cyan-500/20 hover:border-cyan-500/50 transition-all text-start"
          >
            <div className="flex items-center justify-between mb-6">
              <div className="w-14 h-14 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center">
                <UserPlus className="w-7 h-7 text-cyan-400" />
              </div>
              <span className="text-xs font-medium px-3 py-1 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                For your company
              </span>
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">Create Account / Sign In</h2>
            <p className="text-gray-400 text-sm leading-relaxed mb-6">
              Save your machine data and AI analysis to your own secure space.
              Create an account, enter your sensor readings, and get back to
              your dashboard any time with one click.
            </p>
            <span className="inline-flex items-center gap-2 text-cyan-400 font-medium group-hover:gap-3 transition-all">
              <ShieldCheck className="w-4 h-4" /> Get Started
            </span>
          </motion.button>
        </motion.div>
      </div>
    </div>
  );
}