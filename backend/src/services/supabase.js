const { createClient } = require("@supabase/supabase-js");

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;

let supabase = null;

if (!supabaseUrl || !supabaseKey) {
  console.warn("⚠️ Missing SUPABASE_URL or SUPABASE_ANON_KEY. Backend will operate in fallback data mode.");
  supabase = {
    from: () => ({
      select: () => ({
        order: () => ({
          range: async () => ({ data: null, error: new Error("Supabase environment variables not configured"), count: 0 }),
          limit: async () => ({ data: null, error: new Error("Supabase environment variables not configured") }),
        }),
        ilike: () => ({
          order: () => ({
            range: async () => ({ data: null, error: new Error("Supabase environment variables not configured"), count: 0 }),
          }),
        }),
        in: () => ({
          order: () => ({
            limit: async () => ({ data: null, error: new Error("Supabase environment variables not configured") }),
          }),
        }),
        eq: () => ({
          order: () => ({
            limit: async () => ({ data: null, error: new Error("Supabase environment variables not configured") }),
          }),
        }),
      }),
      insert: async () => ({ data: null, error: new Error("Supabase environment variables not configured") }),
    }),
  };
} else {
  supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false },
    db: { schema: "public" },
  });
}

module.exports = supabase;
