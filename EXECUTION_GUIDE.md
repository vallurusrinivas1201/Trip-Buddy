# 🚀 Trip Buddy — Local Execution Guide

This guide explains how to configure and run the Trip Buddy project locally on Windows, and includes equivalent commands for macOS/Linux where useful.

> Run the backend and frontend in **two separate terminals**. Configure Supabase and Gemini before expecting authenticated AI and RAG features to work.

## 1. Prerequisites

Install the following:

| Requirement | Recommended version / purpose |
|---|---|
| Git | To clone the repository |
| Node.js | 18 or later |
| npm | 9 or later |
| Python | 3.10 or later; Python 3.13 is listed in the project notes |
| Supabase account | PostgreSQL database, Auth, and pgvector |
| Google AI Studio API key | Gemini generation and embeddings |

Check that Node.js, npm, and Python are installed:

```bash
node --version
npm --version
python --version
git --version
```

If `python` is not recognized on Windows, try:

```powershell
py --version
```

## 2. Get the Project

If the repository is already on your computer, open a terminal in the project directory and continue to the next section.

Otherwise, clone your repository:

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd "<YOUR_PROJECT_FOLDER>"
```

Replace the placeholders with your actual GitHub URL and folder name. Do not copy a sample URL as though it were your repository.

The expected top-level folders are:

```text
Trip Buddy/
├── frontend/
├── backend/
└── supabase/
```

## 3. Configure Supabase

### Step 3.1 — Create a Supabase project

1. Sign in to [Supabase](https://supabase.com/).
2. Create a new project.
3. Save the database password securely.
4. Open **Project Settings → API**.
5. Copy the Project URL and the public/anon key.
6. Obtain the service-role key and JWT configuration only for the trusted backend, if the current backend requires them.

Never put the service-role key, database password, JWT secret, or Gemini API key in frontend code or a `VITE_` variable. Never commit a real `.env` file.

### Step 3.2 — Apply the database migration

1. Open the Supabase project.
2. Go to **SQL Editor**.
3. Open the local file:

   `supabase/migrations/20261019000000_initial_schema.sql`

4. Copy its SQL into the Supabase SQL Editor and run it.
5. Confirm that the tables, policies, trigger, vector index, and RPC function were created.

### Step 3.3 — Load the curated travel data

1. Open:

   `supabase/seed/seed_travel_knowledge.sql`

2. Run its SQL in the same Supabase project's SQL Editor.
3. Confirm the seed operation completes.

The curated knowledge base described by the project covers Kerala, Goa, Manali, Rajasthan, Hyderabad, Delhi, Ooty, and Bengaluru.

> Apply the migration before the seed script because the seed data may depend on tables and functions created by the migration.

## 4. Configure Google Gemini

1. Open [Google AI Studio](https://aistudio.google.com/).
2. Create or select an API key.
3. Add the key to `backend/.env` as `GEMINI_API_KEY`.
4. Set the model names to the values supported by the backend code.

The project notes specify:
- Generation model variable: `GEMINI_MODEL`
- Embedding model variable: `GEMINI_EMBEDDING_MODEL`
- Embedding model: `models/text-embedding-004`
- Embedding dimension: 768

Keep Gemini credentials on the backend only.

## 5. Configure the Backend

### Step 5.1 — Open a terminal in the backend directory

```powershell
cd backend
```

### Step 5.2 — Create a Python virtual environment

**Windows PowerShell:**

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

If PowerShell blocks activation, you can use Command Prompt:

```bat
.venv\Scripts\activate.bat
```

**macOS/Linux:**

```bash
python3 -m venv .venv
source .venv/bin/activate
```

### Step 5.3 — Install Python dependencies

```bash
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

### Step 5.4 — Create the backend environment file

Create a file named `.env` inside the `backend` directory. If the repository includes `.env.example`, copy it and fill in the values.

Example configuration:

```env
ENVIRONMENT=development
PORT=8000
LOG_LEVEL=INFO
FRONTEND_ORIGINS=http://localhost:5173,http://localhost:3000

GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-1.5-flash
GEMINI_EMBEDDING_MODEL=models/text-embedding-004

SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
SUPABASE_JWT_SECRET=your_jwt_secret
```

Use the exact names and required values expected by the current backend configuration. If a variable is not used by the code, do not add it just for the sake of this example.

### Step 5.5 — Start the backend

From the `backend` directory:

```bash
python -m uvicorn app.main:app --reload --port 8000
```

When the server starts successfully:

- Backend base URL: `http://localhost:8000`
- Swagger API documentation: `http://localhost:8000/docs`
- Health endpoint: `http://localhost:8000/api/health`

Keep this terminal open while using the application.

If the import path fails, check that you are in the `backend` directory and that `app/main.py` exists.

## 6. Configure the Frontend

Open a **second terminal**. Leave the backend terminal running.

### Step 6.1 — Move to the frontend directory

From the repository root:

```powershell
cd frontend
```

If the terminal is currently in `backend`, first return to the project root:

```powershell
cd ..
cd frontend
```

### Step 6.2 — Install dependencies

```bash
npm install
```

### Step 6.3 — Create the frontend environment file

Create `frontend/.env`. If `frontend/.env.example` exists, copy it and update the values.

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_API_BASE_URL=http://localhost:8000
```

Use the Supabase URL and public anon/publishable key for the same project configured in the backend. Do not add private keys here.

### Step 6.4 — Start the frontend

```bash
npm run dev
```

Open the local URL printed by Vite. The documented default is:

`http://localhost:5173`

Keep this terminal open as well.

## 7. Google OAuth Setup (Optional, if using Google Sign-In)

Google sign-in requires configuration in both Google Cloud and Supabase.

1. In Google Cloud Console, create or select a project.
2. Configure the OAuth consent screen as required.
3. Create an OAuth client suitable for a web application.
4. Add the authorized JavaScript origins and redirect URI required by the Supabase Google provider setup.
5. In Supabase, open **Authentication → Providers → Google** and enable Google.
6. Add the Google client ID and client secret to the Supabase provider configuration.
7. In Supabase **Authentication → URL Configuration**, set the local site URL and add the frontend callback URL to the allowed redirect URLs.

The project documentation uses this local callback example:

`http://localhost:5173/auth/callback`

Use the exact callback path implemented by the current frontend. For production, add the deployed frontend callback URL too. Do not place the Google client secret in frontend `.env` variables.

## 8. Verify the Application

With both terminals running:

1. Open `http://localhost:5173`.
2. Register with email/password.
3. Complete onboarding and save preferences.
4. Refresh the browser and verify that the session is restored.
5. Open the dashboard.
6. Create a trip and add travelers.
7. Generate an itinerary.
8. Review the budget breakdown.
9. Try a conversational modification, for example: **"Make it cheaper and suggest budget-friendly activities."**
10. Open Trip Companion and ask a question about the active trip.
11. Open Travel Story and test the slideshow and narration if configured.

For a backend check, open:

`http://localhost:8000/api/health`

For API exploration, open:

`http://localhost:8000/docs`

## 9. How the Distance and Price Estimate Works

The route estimate described for this project uses the latitude and longitude of the selected locations.

1. The application obtains or looks up the latitude and longitude coordinates for the start and destination.
2. It calculates an estimated geographic distance from those coordinates.
3. It estimates the route cost using:

```text
Estimated cost = Distance (km) × ₹1.50
```

**Example:** If the calculated distance is 100 km:

```text
100 × 1.50 = ₹150
```

This is an estimate based on the project's stated rate. Coordinate-based distance is not automatically the same as actual road distance. Unless a live routing service is integrated, do not interpret it as live navigation distance, traffic-aware distance, or a confirmed transport fare.

## 10. Run the Tests

### Backend tests

Run from the repository root:

```bash
python -m pytest -o pythonpath=backend backend/tests
```

### Frontend tests and build

Run from the frontend directory:

```bash
npm test
npm run lint
npm run build
```

These commands depend on the scripts and test files present in the current repository. If a script is not defined in `frontend/package.json`, inspect the available scripts with:

```bash
npm run
```

## 11. Optional: Re-ingest Travel Documents

The project notes identify an ingestion script at:

`backend/scripts/ingest_documents.py`

If this script exists in your checked-out repository and you need to ingest or refresh documents, configure the required backend environment variables first. From the repository root, run:

```bash
python backend/scripts/ingest_documents.py
```

If the script expects to be run from the backend directory or has different arguments, follow its actual implementation or `--help` output. Do not run ingestion repeatedly without checking whether it inserts duplicate records.

## 12. Common Problems and Fixes

| Problem | What to check |
|---|---|
| `npm` is not recognized | Install Node.js and reopen the terminal |
| `python` is not recognized | Install Python or use `py` on Windows |
| `ModuleNotFoundError: app` | Run Uvicorn from the `backend` directory |
| Backend cannot read environment variables | Confirm `.env` is inside `backend` and variable names match the code |
| Frontend cannot connect to API | Confirm backend is running and `VITE_API_BASE_URL` is `http://localhost:8000` |
| CORS error | Add the frontend origin to `FRONTEND_ORIGINS` and restart backend |
| Supabase login fails | Check project URL, public key, provider settings, and Auth URL configuration |
| Google login callback fails | Check Google provider credentials and allowed redirect URLs in Supabase |
| Gemini request fails | Check `GEMINI_API_KEY`, model name, quota, and network access |
| RAG returns no results | Check that migration and seed data ran on the correct Supabase project and that embeddings exist |
| Database permission error | Check RLS policies, JWT validation, and backend ownership checks |
| Images do not load | Check the configured image URLs and fallback behavior |

## 13. Stop the Servers

In each terminal, press:

```text
Ctrl + C
```

Deactivate the Python virtual environment when finished:

```bash
deactivate
```

## 14. Security Checklist

Before pushing code to GitHub or deploying:

- Keep `.env` files out of Git.
- Commit `.env.example` files with placeholders only.
- Never expose Gemini or Supabase service-role credentials in the frontend.
- Never trust a client-supplied user ID as proof of ownership.
- Keep RLS enabled and test user-to-user data isolation.
- Configure production CORS origins and OAuth redirect URLs.
- Use separate development and production credentials.
- Do not publish database passwords, JWT secrets, or OAuth client secrets.

## 15. Production Deployment Overview

The project notes describe this deployment arrangement:

### Backend — Render

- Create a Web Service.
- Set the root directory to `backend`.
- Use Python as the runtime.
- Build command:

```bash
pip install -r requirements.txt
```

- Start command:

```bash
uvicorn app.main:app --host 0.0.0.0 --port $PORT
```

- Add the required backend environment variables in the Render dashboard.

### Frontend — Vercel

- Import the GitHub repository.
- Set the root directory to `frontend`.
- Select the Vite framework preset.
- Build command:

```bash
npm run build
```

- Output directory: `dist`.
- Add the frontend environment variables in Vercel.
- Configure the production API URL and Supabase OAuth redirect URLs.

### Supabase

- Apply the migration and seed SQL to the production project.
- Configure Auth providers and redirect URLs.
- Confirm RLS policies and pgvector search are working.

After deployment, test the live application. A successful local run does not prove that production authentication, AI requests, vector search, or database access are configured correctly.
