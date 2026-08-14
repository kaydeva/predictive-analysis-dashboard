-- Predictive Maintenance System - Supabase Schema
-- Run this SQL in the Supabase SQL Editor to set up the database

-- 1. Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Create companies table for multi-tenancy
CREATE TABLE IF NOT EXISTS company_profiles (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL,
  email_domain TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  admin_user_id UUID REFERENCES auth.users(id)
);

-- 3. Create machine_readings table with company isolation
CREATE TABLE IF NOT EXISTS machine_readings (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  machine_id TEXT NOT NULL,
  company_id UUID REFERENCES company_profiles(id) ON DELETE CASCADE,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  temperature_celsius DOUBLE PRECISION,
  vibration_level DOUBLE PRECISION,
  pressure_psi DOUBLE PRECISION,
  humidity_percent DOUBLE PRECISION,
  operating_hours DOUBLE PRECISION,
  load_percentage DOUBLE PRECISION,
  error_code TEXT,
  maintenance_required BOOLEAN DEFAULT FALSE,
  failure_probability DOUBLE PRECISION,
  anomaly_score DOUBLE PRECISION,
  status TEXT,
  ai_insight TEXT,
  ai_provider TEXT
);

-- 4. Create alerts table with company isolation
CREATE TABLE IF NOT EXISTS alerts (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  machine_id TEXT NOT NULL,
  company_id UUID REFERENCES company_profiles(id) ON DELETE CASCADE,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Enable Row Level Security on all tables
ALTER TABLE IF EXISTS machine_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS company_profiles ENABLE ROW LEVEL SECURITY;

-- 6. RLS POLICIES for machine_readings

-- Allow users to insert machine_readings for their company
CREATE POLICY "insert_machine_readings_by_company" ON machine_readings
FOR INSERT WITH CHECK (auth.role() = 'authenticated');

-- Allow users to view their company's machine_readings (scoped by company_id)
CREATE POLICY "select_machine_readings_by_company" ON machine_readings
FOR SELECT USING (auth.role() = 'authenticated' AND company_id = (SELECT id FROM company_profiles WHERE email_domain = split_part(auth.jwt()->>'email', '@', 2)));

-- Allow admin (kawthr) to view ALL machine_readings
CREATE POLICY "admin_select_all_machine_readings" ON machine_readings
FOR SELECT USING (auth.role() = 'authenticated' AND split_part(auth.jwt()->>'email', '@', 2) = 'kawthr.com');

-- 7. RLS POLICIES for alerts

-- Allow users to insert alerts for their company
CREATE POLICY "insert_alerts_by_company" ON alerts
FOR INSERT WITH CHECK (auth.role() = 'authenticated');

-- Allow users to view their company's alerts (scoped by company_id)
CREATE POLICY "select_alerts_by_company" ON alerts
FOR SELECT USING (auth.role() = 'authenticated' AND company_id = (SELECT id FROM company_profiles WHERE email_domain = split_part(auth.jwt()->>'email', '@', 2)));

-- Allow admin (kawthr) to view ALL alerts
CREATE POLICY "admin_select_all_alerts" ON alerts
FOR SELECT USING (auth.role() = 'authenticated' AND split_part(auth.jwt()->>'email', '@', 2) = 'kawthr.com');

-- 8. RLS POLICIES for company_profiles

-- Allow signed-in users to read company profiles (needed for the signup flow)
CREATE POLICY "select_companies_authenticated" ON company_profiles
FOR SELECT USING (auth.role() = 'authenticated');

-- Allow signed-in users to create/update their own company profile on signup
CREATE POLICY "insert_companies_authenticated" ON company_profiles
FOR INSERT WITH CHECK (auth.role() = 'authenticated' AND email_domain = split_part(auth.jwt()->>'email', '@', 2));

-- Allow admins to manage all company profiles
CREATE POLICY "admin_manage_companies" ON company_profiles
FOR ALL USING (auth.role() = 'authenticated' AND split_part(auth.jwt()->>'email', '@', 2) = 'kawthr.com');

-- 9. Seed the admin company profile
INSERT INTO company_profiles (name, email_domain) VALUES ('System Admin', 'kawthr.com') ON CONFLICT (email_domain) DO NOTHING;

-- 10. Import the 200 demo machine readings
-- Run the import script: node backend/src/import_csv.js
-- Or manually import the CSV data via Supabase dashboard

-- 11. (Optional, one-time) Add persisted AI insight columns if you created the
-- tables before the AI insight feature. The backend also works without them.
ALTER TABLE IF EXISTS machine_readings
  ADD COLUMN IF NOT EXISTS ai_insight TEXT,
  ADD COLUMN IF NOT EXISTS ai_provider TEXT;