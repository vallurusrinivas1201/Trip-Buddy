# Production Deployment Guide — Trip Buddy

## 1. Database Setup (Supabase)

1. Create a project at [Supabase](https://supabase.com/).
2. In the Supabase Dashboard, open the **SQL Editor**.
3. Run the initial schema migration from:
   `supabase/migrations/20261019000000_initial_schema.sql`
   - This enables `uuid-ossp` and `vector`.
   - Creates all tables, foreign keys, triggers, and Row Level Security (RLS) policies.
   - Installs the HNSW index and `match_travel_embeddings` cosine RPC function.
4. Run the seed data file from:
   `supabase/seed/seed_travel_knowledge.sql`
   - Populates core travel facts for Kerala, Goa, Manali, Rajasthan, Hyderabad, Delhi, Ooty, Bengaluru.

---

## 2. Backend Deployment (Render / Railway / Container)

### On Render:
1. Create a **New Web Service** pointing to your repository.
2. Root directory: `backend`
3. Runtime: **Python 3**
4. Build Command: `pip install -r requirements.txt`
5. Start Command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
6. Set Environment Variables:
   - `ENVIRONMENT=production`
   - `GEMINI_API_KEY=<your-gemini-api-key>`
   - `GEMINI_MODEL=gemini-1.5-flash`
   - `GEMINI_EMBEDDING_MODEL=models/text-embedding-004`
   - `SUPABASE_URL=https://<your-project>.supabase.co`
   - `SUPABASE_ANON_KEY=<your-anon-key>`
   - `SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>`
   - `SUPABASE_JWT_SECRET=<your-supabase-jwt-secret>`
   - `FRONTEND_ORIGINS=https://your-app.vercel.app`
7. Click **Create Web Service**. Verify that `/api/health` returns `{"status": "healthy"}`.

---

## 3. Frontend Deployment (Vercel / Netlify)

### On Vercel:
1. Import your repository in Vercel.
2. Root Directory: `frontend`
3. Framework Preset: **Vite**
4. Build Command: `npm run build`
5. Output Directory: `dist`
6. Environment Variables:
   - `VITE_SUPABASE_URL=https://<your-project>.supabase.co`
   - `VITE_SUPABASE_ANON_KEY=<your-anon-key>`
   - `VITE_API_BASE_URL=https://your-backend.onrender.com`
7. Deploy.
8. Add a `vercel.json` SPA rewrite configuration so deep links (e.g., `/trips/:tripId`) resolve properly on page refresh:
   ```json
   {
     "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
   }
   ```
