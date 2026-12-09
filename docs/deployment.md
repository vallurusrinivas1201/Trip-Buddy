# Production Deployment Guide — Trip Buddy

## 1. Database Setup (Supabase)

1. Create or restore your project at [Supabase](https://supabase.com/).
2. In the Supabase Dashboard, open the **SQL Editor** and run all migrations in order:
   1. `supabase/migrations/20261019000000_initial_schema.sql` (enables `uuid-ossp` and `vector`, creates core tables, triggers, RLS policies, HNSW index, and `match_travel_embeddings` RPC).
   2. `supabase/migrations/20261021000000_smart_travel_preferences.sql` (adds smart travel preference columns).
   3. `supabase/migrations/20261021180000_trip_starting_point_transport.sql` (adds starting point and preferred transport columns).
3. Run the seed data file from `supabase/seed/seed_travel_knowledge.sql` and ingest 768-d embeddings using:
   ```bash
   python backend/scripts/ingest_documents.py
   ```
4. Configure **Authentication -> URL Configuration** in Supabase:
   - **Site URL**: `https://your-app.vercel.app`
   - **Redirect URLs**: `https://your-app.vercel.app/**` (and `http://localhost:5173/**` if testing locally)

---

## 2. Backend Deployment (Render / Railway / Container)

### On Render:
1. Create a **New Web Service** pointing to your repository.
2. Root directory: `backend`
3. Runtime: **Docker** (uses `backend/Dockerfile`) or **Python 3**:
   - Build Command (Python 3): `pip install -r requirements.txt`
   - Start Command (Python 3): `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
4. Set Environment Variables (do **not** include trailing slashes in URLs):
   - `ENVIRONMENT=production`
   - `GEMINI_API_KEY=<your-gemini-api-key>`
   - `GEMINI_MODEL=gemini-flash-lite-latest`
   - `GEMINI_EMBEDDING_MODEL=models/gemini-embedding-001`
   - `SUPABASE_URL=https://<your-project>.supabase.co`
   - `SUPABASE_ANON_KEY=<your-anon-key>`
   - `SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>`
   - `SUPABASE_JWT_SECRET=<your-supabase-jwt-secret>`
   - `ALLOW_LEGACY_HS256=true`
   - `FRONTEND_ORIGINS=https://your-app.vercel.app`
5. Click **Create Web Service**. Verify that `/api/health` returns `{"status": "healthy"}`.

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
