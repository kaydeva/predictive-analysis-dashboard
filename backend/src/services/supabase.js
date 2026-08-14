const { createClient } = require("@supabase/supabase-js");

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

// Create Supabase clients
// Anon key client - for frontend use (limited by RLS)
const supabaseAnon = createClient(supabaseUrl, supabaseAnonKey, {
  auth: { persistSession: false },
  db: { schema: "public" },
});

// Service role key client - for backend use (bypasses RLS)
const supabaseService = createClient(supabaseUrl, supabaseServiceKey, {
  auth: { persistSession: false },
  db: { schema: "public" },
});

module.exports = {
  supabase: supabaseAnon,  // Default export for frontend/compat
  supabaseService,         // Service role client for backend operations
  supabaseUrl,
  supabaseAnonKey,
  supabaseServiceKey,
};