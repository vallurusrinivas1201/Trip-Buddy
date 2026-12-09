# ✈️ AI Travel Agent (Trip Buddy) — Production-Ready Personal Travel Companion

[![CI Pipeline](https://github.com/your-username/trip-buddy/actions/workflows/ci.yml/badge.svg)](https://github.com/your-username/trip-buddy/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![Python 3.13](https://img.shields.io/badge/Python-3.13-blue.svg)](https://www.python.org/)
[![React 18](https://img.shields.io/badge/React-18-blue.svg)](https://react.dev/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-green.svg)](https://fastapi.tiangolo.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Auth_%26_pgvector-emerald.svg)](https://supabase.com/)
[![Google Gemini](https://img.shields.io/badge/Google_Gemini-1.5_Flash-orange.svg)](https://ai.google.dev/)

**Trip Buddy** is an intelligent, multi-user, commercial-grade personal travel companion web platform designed from the ground up to support travelers before, during, and after their journeys. Powered by **Google Gemini**, **LangGraph**, **Supabase Auth**, and **PostgreSQL pgvector**, it provides multi-traveler group preference synthesis, grounded RAG retrieval, dynamic budget balancing, conversational itinerary modification, real-time trip companion mode, audio narration, and visual travel stories.

---

## 📸 Key Features

1. **Robust Multi-User Authentication**:
   - Real email/password signup and login via Supabase GoTrue.
   - Real **Google OAuth** sign-in and returning-user session restoration.
   - Persistent sessions across page refreshes and browser restarts.
   - Strict data isolation backed by PostgreSQL Row Level Security (RLS).
2. **Personalized Onboarding & Preferences**:
   - Collects preferred travel style (Budget, Comfort, Luxury), pace, dietary needs (Vegetarian, Vegan, Local Food), and accessibility considerations.
   - Distinguishes first-time users (routed to onboarding) from returning users (routed directly to dashboard).
3. **Multi-Traveler Group Preference Synthesis**:
   - Add and configure multiple travelers with diverse passions (e.g. Traveler 1: Adventure & Nature, Traveler 2: Local Food & Cultural Sightseeing).
   - The AI balances compromises intelligently without trivial concatenation.
4. **Grounded RAG Pipeline with Supabase pgvector**:
   - Ingestion engine with text chunking (500 tokens, 100 overlap).
   - 768-dimensional vector embeddings generated using Gemini `text-embedding-004`.
   - Cosine similarity search (`match_travel_embeddings` RPC) over curated destination knowledge (Kerala, Goa, Manali, Rajasthan, Hyderabad, Delhi, Ooty, Bengaluru).
   - Clean source provenance and citations.
5. **Dedicated Budget Engine (INR ₹)**:
   - Tracks allocations across Transportation (25%), Accommodation (35%), Food (20%), Activities (15%), and Buffer (5%).
   - Flags budget shortfalls and provides actionable cost-saving substitutions.
6. **Conversational Itinerary Modification**:
   - Interactive prompt bar ("Make it cheaper", "Remove expensive activities", "Add more vegetarian food", "Give me a relaxed itinerary").
   - Updates targeted components, recalculates budget, increments version history, and preserves unaffected days.
7. **Real-Time Trip Companion Mode**:
   - Context-aware daily advisor ("What should we do today?", "Suggest nearby restaurant", "What if it rains?").
   - Grounded in the active trip's schedule and retrieved destination knowledge.
8. **Multimedia Travel Storytelling**:
   - **Audio Narration**: Itinerary-grounded storytelling with speech narration playback.
   - **Visual Slideshow**: High-resolution destination photography with captions, activity highlights, and fallback systems.

---

## 🏛️ System Architecture

```
                      +---------------------------------------+
                      |       React 18 + Vite Frontend        |
                      |  - Tailwind CSS Travel Design System  |
                      |  - Supabase Auth Client + OAuth       |
                      |  - Web Speech API Audio Storytelling  |
                      +---------------------------------------+
                                    |          ^
                      Bearer JWT    |          | User Profile & Data
                                    v          |
                      +---------------------------------------+
                      |        FastAPI Python Backend         |
                      |  - Bearer JWT Validation Middleware   |
                      |  - LangGraph Travel Agent Workflow    |
                      |  - Dedicated Budget Engine (INR ₹)    |
                      |  - Travel Document Ingestion & RAG    |
                      +---------------------------------------+
                           /              \              \
                          /                \              \
                         v                  v              v
      +----------------------+   +-------------------+   +--------------------+
      |  Supabase Database   |   | Supabase pgvector |   | Google Gemini AI   |
      | - PostgreSQL 15+     |   | - 768-dim Vectors |   | - Structured JSON  |
      | - Row Level Security |   | - Cosine Distance |   | - text-embed-004   |
      | - Strict Ownership   |   | - Match RPC       |   | - 1.5/2.0 Flash    |
      +----------------------+   +-------------------+   +--------------------+
```

---

## 🔒 Multi-User Security Model & RLS

Every database table (`profiles`, `traveler_preferences`, `trips`, `travelers`, `itineraries`, `itinerary_days`, `messages`, `travel_stories`) enforces PostgreSQL Row Level Security (RLS).

- **Zero Trust**: User identity is derived strictly from the verified JWT `sub` (`auth.uid()`), never trusted from client payloads.
- **Trip Ownership Verification**: Backend dependency `verify_trip_ownership` verifies that `trip.user_id == current_user.user_id` before allowing read, modification, or deletion operations.
- **Isolation Guarantee**: User A cannot read, update, or delete User B's itineraries, messages, or travelers. Verified by automated pytest suite (`test_auth_isolation.py`).

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, Vite, TypeScript, Tailwind CSS, React Router v6, Lucide React, Supabase JS Client, Axios |
| **Backend** | Python 3.13, FastAPI, Pydantic v2, Uvicorn, LangGraph, HTTPX, PyJWT |
| **AI & Embeddings**| Google Gemini 1.5/2.0 Flash, Gemini `text-embedding-004` (768 Dimensions) |
| **Database & Auth** | Supabase PostgreSQL, Supabase GoTrue Auth, pgvector extension |
| **Testing** | Vitest, React Testing Library, Pytest, Pytest-Asyncio |
| **Deployment** | Vercel (Frontend), Render (Backend), Supabase Cloud (Database) |

---

## ⚙️ Environment Variables

### Frontend Configuration (`frontend/.env`)

```env
# Public Supabase URL (from Supabase Dashboard -> Project Settings -> API)
VITE_SUPABASE_URL=https://your-project-id.supabase.co

# Public Supabase Anon Key (Safe for client browser)
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key_here

# Backend API base URL
VITE_API_BASE_URL=http://localhost:8000
```

### Backend Configuration (`backend/.env`)

```env
# Server
ENVIRONMENT=development
PORT=8000
LOG_LEVEL=INFO
FRONTEND_ORIGINS=http://localhost:5173,http://localhost:3000

# Google Gemini API Key (from https://aistudio.google.com/)
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-1.5-flash
GEMINI_EMBEDDING_MODEL=models/text-embedding-004

# Supabase Credentials (from Supabase Dashboard -> Project Settings -> API)
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_ANON_KEY=your_supabase_anon_key_here
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key_here
SUPABASE_JWT_SECRET=your_supabase_jwt_secret_here
```

---

## 🚀 Quickstart & Local Installation

### Prerequisites
- Node.js v18+ and npm v9+
- Python 3.10+ (tested with Python 3.13)
- (Optional) Free Supabase project for live cloud auth and pgvector

### 1. Clone the Repository
```bash
git clone https://github.com/your-username/trip-buddy.git
cd "Trip Buddy"
```

### 2. Set Up the Backend
```bash
# Navigate to backend and install dependencies
cd backend
python -m pip install -r requirements.txt

# Copy environment example
cp .env.example .env
# Edit .env with your keys if available

# Start the FastAPI server
python -m uvicorn app.main:app --reload --port 8000
```
API Documentation will be live at: `http://localhost:8000/docs`  
Health check: `http://localhost:8000/api/health`

### 3. Set Up the Frontend
```bash
# In a separate terminal, navigate to frontend
cd frontend
npm install

# Copy environment example
cp .env.example .env

# Start the Vite development server
npm run dev
```
The application will open at: `http://localhost:5173`

---

## 🗄️ Database Migrations & Ingestion

1. Open your Supabase project's **SQL Editor**.
2. Run the SQL file `supabase/migrations/20261019000000_initial_schema.sql`.
3. Run the seed data SQL file `supabase/seed/seed_travel_knowledge.sql`.
4. (Optional) Run the automated vector ingestion CLI:
   ```bash
   python backend/scripts/ingest_documents.py
   ```

---

## 🧪 Automated Testing

### Backend Unit & Isolation Tests (Pytest)
```bash
python -m pytest -o pythonpath=backend backend/tests
```
**Test coverage includes:**
- Health check endpoint verification
- Bearer token decoding and rejection of unauthorized calls
- Strict User A vs. User B trip ownership isolation (`test_auth_isolation.py`)
- Date order validation (start date vs end date)
- Budget Engine category allocation and shortfall suggestions (`test_budget_engine.py`)
- Vector embedding dimensional parity (768-D) and similarity retrieval (`test_rag_pipeline.py`)

### Frontend Unit & Component Tests (Vitest)
```bash
cd frontend
npm test
```
**Test coverage includes:**
- Login page rendering and input validation
- Image fallback handling when offline or broken URLs occur
- TypeScript type check (`npm run lint`)
- Full production build validation (`npm run build`)

---

## 🌐 Production Deployment

### Backend (Render)
1. Create a **New Web Service** pointing to repository root `backend`.
2. Environment: `Python 3`. Build command: `pip install -r requirements.txt`.
3. Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
4. Add backend environment variables listed above.

### Frontend (Vercel)
1. Import repository with root directory set to `frontend`.
2. Framework: `Vite`. Build command: `npm run build`. Output directory: `dist`.
3. Add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_API_BASE_URL`.
4. SPA rewrites are pre-configured in `frontend/vercel.json`.

---

## 🎯 20-Step Demonstration Walkthrough

1. Open the travel-themed web app at `http://localhost:5173`.
2. Notice the scenic background photography and glassmorphic card design.
3. Sign up with email/password or click "Continue with Google".
4. After initial sign-in, you are routed to `/onboarding`.
5. Select preferred travel style (Comfort), interests (Nature, Food, Sightseeing), dietary choices (Vegetarian, Local Food), and pace (Balanced).
6. Click "Save & Open Dashboard".
7. Refresh the page: observe that the session is restored without forcing re-login.
8. Click "Plan a New Trip" (or select the Kerala inspiration card).
9. Fill in: Destination: **Kerala**, Duration: **5 Days**, Budget: **₹30,000**.
10. Add two travelers:
    - Traveler 1: Nature and Adventure
    - Traveler 2: Food and Sightseeing
11. Click "Create Trip & Generate Itinerary".
12. Review the generated itinerary:
    - Day-wise timeline (Day 1: Fort Kochi heritage, Day 2: Munnar tea plantations & Eravikulam, Day 3: Alleppey backwaters).
    - Grounded RAG sources & citations displayed with external reference links.
    - Budget breakdown validating transportation, accommodation, food, and activities within ₹30,000.
13. In the Conversational Modification widget, type:
    `"Make it cheaper and suggest budget-friendly activities"`
14. Observe the itinerary update to Version 2: budget-friendly adjustments applied, cost-saving suggestions displayed, and unaffected days preserved.
15. Click "Trip Companion" in the top navbar.
16. Select "What should we do today?" and review the grounded daily plan advice.
17. Select "What should we do if it rains today?" and observe covered attraction suggestions.
18. Navigate to "Travel Story":
    - Click "Listen to Your Travel Story" to hear audio narration.
    - Click "Auto Play" to watch the cinematic destination slideshow.
19. Open an incognito browser window, register as User B, and observe that User A's private Kerala trip is completely isolated and inaccessible.
20. Check `/api/health` to confirm healthy backend service status.

---

## 📋 Honest Limitations & Disclosures

- **External Live APIs**: While weather and live traffic providers are stubbed with grounded seasonal alternatives, real-time live weather requires configuring provider keys (`WEATHER_API_KEY`, `MAPS_API_KEY`).
- **Google OAuth Consent**: Testing Google OAuth in local development requires adding `http://localhost:5173/auth/callback` to your authorized redirect URIs in the Google Cloud Console.
- **Offline Mode**: If Supabase or Gemini credentials are omitted, the application seamlessly activates deterministic in-memory vector search and grounded fallback itinerary synthesis to ensure a smooth zero-crash developer experience.
