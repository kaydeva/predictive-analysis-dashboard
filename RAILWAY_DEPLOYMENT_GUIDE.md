# Predictive Maintenance System - Railway Deployment Configuration

## Environment Variables for Railway

Set these variables in the Railway dashboard (Project Settings → Variables) or via railway CLI:

### Supabase Settings
- `SUPABASE_URL`: Your Supabase project URL
- `SUPABASE_ANON_KEY`: Your Supabase anon key from Supabase Project Settings → API)
- `SUPABASE_SERVICE_KEY`: Your Supabase service role key (e.g.,  - from Supabase Project Settings → API)

### AI Services API Keys
- `GEMINI_API_KEY`: Your Google Gemini API key
- `DEEPSEEK_API_KEY`: Your DeepSeek API key 
- `GROQ_API_KEY`: Your Groq API key 

### Application Settings
- `AI_SERVICE_URL`: Your AI service URL (e.g., `https://ai-service.up.railway.app` or `http://localhost:8000` for local dev)
- `CORS_ORIGINS`: Comma-separated list of allowed origins 
- `PORT`: Will be set automatically by Railway (optional - set to `3001` if needed)
- `NODE_ENV`: `production` (optional, default: `development`)

### Optional Email Settings
- `ALERT_EMAIL_TO`: Email address for maintenance alerts (e.g., `alerts@yourcompany.com`)
- `ALERT_EMAIL_FROM`: Sender email address (e.g., `system@yourcompany.com`)

### Supabase Authentication Setup

1. **Enable Email Authentication** in Supabase Dashboard → Authentication → Providers → Email

2. **Set the Admin Email** in the `company_profiles` table:
   ```sql
   -- Insert admin company profile
   INSERT INTO company_profiles (name, email_domain) VALUES ('System Admin', 'kawthr.com') ON CONFLICT (email_domain) DO NOTHING;
   -- Make sure kawthr@example.com is the admin user

3. **Run the Schema SQL** in Supabase SQL Editor:
   - Go to https://supabase.com/dashboard → Your Project → SQL Editor
   - Run the contents of `supabase-schema.sql`
   - This creates the tables, RLS policies, and company profiles

4. **Import 200 Demo Data**:
   - Place your CSV file at `backend/src/data/sensor_readings.csv`
   - Run: `node backend/src/import_csv.js`
   - Or manually import via Supabase Dashboard → Table Editor

### Railway Service Setup

The `railway.json` configures three services:
1. **ai-service**: FastAPI Python service (port 8000)
2. **backend**: Node.js Express service (port 3001)
3. **frontend**: React Vite app

Make sure the AI_SERVICE_URL in the backend points to the running AI service:
- In production: `AI_SERVICE_URL=https://your-ai-service.up.railway.app`
- In development: `AI_SERVICE_URL=http://localhost:8000`

### Deployment Steps

1. **Initialize Railway**: `railway init`
2. **Link Project**: `railway link`
3. **Set Variables**: Add all the environment variables listed above in the Railway dashboard
4. **Deploy**: `railway up`
5. **Access**: Your frontend will be available at the Railway provided URL

### Frontend Access

After deployment, users will:
1. Visit the frontend URL
2. See the login page (AuthPage)
3. Sign in with their company email (e.g., `name@company.com`)
4. Based on the email domain, they'll be assigned to the appropriate company
5. Admins (kawthr@kawthr.com) can see all data; regular users see only their company's data
6. The dashboard will show machine readings, alerts, and AI insights

### Notes

- The first time you sign in, make sure your email domain matches a company profile in Supabase
- If you're the admin (kawthr.com domain), you'll have access to all data across all companies
- Email verification is handled by Supabase - users need to verify their email before login
- The system supports multi-tenant companies - each company's data is isolated via the `company_id` field