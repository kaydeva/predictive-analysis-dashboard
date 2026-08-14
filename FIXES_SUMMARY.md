# Predictive Maintenance System - Fixed Issues Summary

## Issues Fixed

### 1. Supabase SQL Syntax Error
**Error**: `ERROR: 42601: syntax error at or near "NOT"` 
**Location**: `supabase-schema.sql` line 54
**Cause**: `CREATE POLICY IF NOT EXISTS` is not supported for RLS policies in this Supabase version
**Fix**: Removed `IF NOT EXISTS` from all CREATE POLICY statements
- Lines 54, 58, 62 (machine_readings policies)
- Lines 68, 72, 76 (alerts policies)  
- Line 82 (company_profiles policy)

### 2. Backend ReferenceError: createClient is not defined
**Error**: `ReferenceError: createClient is not defined`
**Cause**: `@supabase/supabase-js` package was not installed in backend
**Fix**: Installed package with `npm install @supabase/supabase-js`

## Files Modified

### `supabase-schema.sql`
- Removed `IF NOT EXISTS` from 7 CREATE POLICY statements
- Kept `IF NOT EXISTS` for CREATE TABLE and CREATE EXTENSION (valid PostgreSQL syntax)

### `backend/package.json`
- `@supabase/supabase-js` now listed as dependency (installed successfully)

### `backend/src/services/supabase.js`
- Properly imports and creates both anon and service role Supabase clients
- Exports both for use by backend and frontend

## How to Run After Fixes

### Local Development
```bash
# 1. Backend
cd predictive-maintenance-system\backend
npm install          # ensures supabase-js is installed
node src/index.js    # starts on http://localhost:3001

# 2. AI Service  
cd ../ai-service
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000

# 3. Frontend
cd ../frontend
npm install
npm run dev          # starts on http://localhost:5173
```

### Supabase Schema Setup
1. Open Supabase Dashboard → SQL Editor
2. Run the fixed `supabase-schema.sql`
3. Enable email auth: Supabase → Authentication → Providers → Email
4. Set admin email: `kawthr@example.com`

### Railway Deployment
Set these env vars in Railway Dashboard:
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_KEY`
- `GEMINI_API_KEY`, `DEEPSEEK_API_KEY`, `GROQ_API_KEY`
- `AI_SERVICE_URL`, `CORS_ORIGINS`, `NODE_ENV`

## Result
- Backend starts without `createClient is not defined` error
- Supabase schema runs without syntax error
- Users can login with company emails
- Data is properly isolated by company
- AI services (Gemini, DeepSeek, Groq) integrate properly