import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Mail, Lock, ArrowLeft, UserPlus, LogIn, Loader2, CheckCircle2 } from "lucide-react";
import { supabaseClient } from "../services/api";

export default function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState("signup"); // "signup" | "signin"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [justCreated, setJustCreated] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  useEffect(() => {
    // Already signed in? Go to dashboard.
    supabaseClient.auth.getSession().then(({ data: { session } }) => {
      if (session) navigate("/dashboard");
    });
  }, [navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const domain = (email.split("@")[1] || "").toLowerCase();
      if (!domain) throw new Error("Please use a valid company email address.");

      if (mode === "signup") {
        // 1. Create the account in Supabase Auth
        const { data, error: signUpError } = await supabaseClient.auth.signUp({
          email,
          password,
          options: {
            data: { company_name: companyName || email.split("@")[0] },
          },
        });
        if (signUpError) throw signUpError;

        // (Company profile is auto-created by the backend on first API call
        //  using the email domain + company_name metadata — no frontend upsert,
        //  which avoids row-level-security failures.)

        // 2. If email confirmation is ON, the user must verify before signing in
        if (!data.session) {
          setJustCreated(true);
          setEmailSent(true);
          return;
        }

        setJustCreated(true);
        // 3. Confirmation off -> session already active, go to data entry
        setTimeout(() => navigate("/data-entry"), 1500);
      } else {
        // Sign in — verified by Supabase, then straight to dashboard
        const { error: signInError } = await supabaseClient.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) throw signInError;
        navigate("/dashboard");
      }
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 relative overflow-hidden flex items-center justify-center px-4 py-16">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-cyan-900/20 via-gray-950 to-gray-950 pointer-events-none" />
      <div className="absolute -top-40 -left-40 w-[28rem] h-[28rem] bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 w-full max-w-md"
      >
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-gray-400 hover:text-white text-sm mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to home
        </Link>

        <div className="glass-card rounded-3xl p-8">
          <div className="mb-8">
            <div className="flex items-center justify-between mb-2">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                {mode === "signup" ? (
                  <UserPlus className="w-6 h-6 text-emerald-400" />
                ) : (
                  <LogIn className="w-6 h-6 text-emerald-400" />
                )}
              </div>
              <div className="flex rounded-xl bg-white/5 p-1 border border-white/10">
                <button
                  onClick={() => setMode("signup")}
                  className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${
                    mode === "signup" ? "bg-emerald-500/20 text-emerald-300" : "text-gray-400 hover:text-white"
                  }`}
                >
                  Sign Up
                </button>
                <button
                  onClick={() => setMode("signin")}
                  className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${
                    mode === "signin" ? "bg-emerald-500/20 text-emerald-300" : "text-gray-400 hover:text-white"
                  }`}
                >
                  Sign In
                </button>
              </div>
            </div>
            <h1 className="text-2xl font-bold text-white">
              {mode === "signup" ? "Create your account" : "Welcome back"}
            </h1>
            <p className="text-gray-400 text-sm mt-1">
              {mode === "signup"
                ? "Your company dashboard is saved in Supabase — sign in anytime to see your data and AI analysis."
                : "Sign in to land directly on your dashboard."}
            </p>
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-red-500/10 border border-red-500/20 rounded-xl p-3 mb-5"
            >
              <p className="text-red-400 text-sm">{error}</p>
            </motion.div>
          )}

          {justCreated && emailSent && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-cyan-500/10 border border-cyan-500/20 rounded-xl p-4 mb-5 flex items-start gap-3"
            >
              <Mail className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-cyan-300 font-medium text-sm">Check your inbox</p>
                <p className="text-cyan-400/70 text-xs mt-1">
                  We sent a confirmation link to {email}. Click it, then sign in.
                </p>
              </div>
            </motion.div>
          )}

          {justCreated && !emailSent && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4 mb-5 flex items-start gap-3"
            >
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-emerald-300 font-medium text-sm">Account created and saved!</p>
                <p className="text-emerald-400/70 text-xs mt-1">
                  Taking you to data entry so our AI can analyze your machines...
                </p>
              </div>
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" && (
              <div>
                <label className="block text-sm text-gray-300 mb-1.5 font-medium">
                  Company name
                </label>
                <div className="relative">
                  <UserPlus className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input
                    type="text"
                    placeholder="Acme Industries"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full bg-gray-900/60 border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-white placeholder-gray-500 focus:outline-none focus:border-emerald-400/60 focus:ring-1 focus:ring-emerald-400/30 transition-all"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-sm text-gray-300 mb-1.5 font-medium">
                Company email
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input
                  type="email"
                  placeholder="you@yourcompany.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full bg-gray-900/60 border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-white placeholder-gray-500 focus:outline-none focus:border-emerald-400/60 focus:ring-1 focus:ring-emerald-400/30 transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm text-gray-300 mb-1.5 font-medium">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  className="w-full bg-gray-900/60 border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-white placeholder-gray-500 focus:outline-none focus:border-emerald-400/60 focus:ring-1 focus:ring-emerald-400/30 transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-emerald-500/90 hover:bg-emerald-500 text-white font-semibold py-3 rounded-xl transition-all disabled:opacity-60 disabled:cursor-not-allowed mt-2"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : mode === "signup" ? (
                "Create Account"
              ) : (
                "Sign In & Go to Dashboard"
              )}
            </button>
          </form>

          <p className="text-center text-xs text-gray-500 mt-6">
            Your login and password are securely stored in Supabase.
            <br />
            Next time you sign in, you'll land directly on your dashboard.
          </p>
        </div>
      </motion.div>
    </div>
  );
}