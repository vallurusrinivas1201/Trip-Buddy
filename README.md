# ✈️ Trip Buddy — AI-Powered Travel Agent

> A personalized travel-planning and trip-companion web application built with React, FastAPI, Google Gemini, LangGraph, and Supabase.

[![Python](https://img.shields.io/badge/Python-3.13-blue.svg)](https://www.python.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB.svg)](https://react.dev/)
[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688.svg)](https://fastapi.tiangolo.com/)
[![Supabase](https://img.shields.io/badge/Database-Supabase-3ECF8E.svg)](https://supabase.com/)
[![AI](https://img.shields.io/badge/AI-Google%20Gemini-orange.svg)](https://ai.google.dev/)

## 1. Project Overview

**Trip Buddy** is an AI-powered travel companion that helps users plan, personalize, manage, and experience trips. It combines a conversational travel agent with a curated travel knowledge base, multi-traveler preference balancing, budget estimation, itinerary editing, and travel storytelling.

The application supports users throughout the travel journey:

- **Before a trip:** Set preferences, create a trip, add travelers, and generate a day-wise itinerary.
- **During a trip:** View daily plans and use Trip Companion for context-aware travel assistance.
- **After planning:** Listen to an itinerary-based narration and browse a visual travel-story slideshow.

The backend uses Google Gemini for language generation and embeddings, LangGraph to organize the agent workflow, and Supabase PostgreSQL with pgvector for retrieval-augmented generation (RAG).

## 2. Key Features

### Authentication and user security
- Email/password signup and login through Supabase Auth.
- Google OAuth sign-in, when configured in Supabase and Google Cloud.
- Persistent session restoration.
- Protected frontend routes and backend JWT validation.
- User-specific data isolation using PostgreSQL Row Level Security (RLS).
- Trip ownership verification before accessing or modifying trip data.

### Personalization and group travel
- Onboarding for travel style, interests, food preferences, pace, and other requirements.
- Editable traveler preferences.
- Multiple travelers per trip, each with their own interests and preferences.
- AI-generated plans that balance different traveler preferences.

### AI trip planning
- Destination- and preference-aware itinerary generation.
- Day-wise activities and travel suggestions.
- Structured AI responses validated with Pydantic.
- Conversational itinerary modification, such as making a trip cheaper or changing its pace.
- Existing itinerary details are preserved where possible when a targeted change is requested.

### Budget and route estimates
- Budget breakdown across accommodation, transportation, food, activities, and buffer.
- Budget shortfall detection and cost-saving suggestions.
- Route distance is estimated using the latitude and longitude coordinates of the selected locations.
- **Estimated route cost = distance in kilometres × ₹1.50 per km.**
- Distance and price are estimates; they are not live map routing, traffic-aware fares, or transport-provider quotations.

### RAG-powered travel knowledge
- Curated destination knowledge for Kerala, Goa, Manali, Rajasthan, Hyderabad, Delhi, Ooty, and Bengaluru.
- Gemini `text-embedding-004` embeddings (768 dimensions).
- Supabase pgvector storage and cosine-similarity retrieval.
- `match_travel_embeddings` RPC function and HNSW vector index.
- Retrieved context can ground travel responses and provide source references.

### Trip Companion and storytelling
- Trip-aware daily assistance and conversational prompts.
- Itinerary-based audio narration.
- Visual slideshow with destination imagery and captions.
- Image fallback handling to reduce broken-image and layout issues.

## 3. Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, Vite, TypeScript, Tailwind CSS, React Router |
| Backend | Python, FastAPI, Pydantic, Uvicorn |
| AI / Agent | Google Gemini, LangGraph |
| Embeddings | Gemini `text-embedding-004`, 768 dimensions |
| Database | Supabase PostgreSQL, pgvector |
| Authentication | Supabase Auth, Google OAuth |
| Security | JWT validation, RLS, trip ownership checks |
| Testing | Pytest, Vitest, React Testing Library |
| Deployment configuration | Vercel (frontend), Render (backend), Supabase (database/auth) |

## 4. System Architecture

```text
                 ┌──────────────────────────────────┐
                 │       React 18 + Vite UI         │
                 │  Pages, forms, dashboard, chat   │
                 │  Supabase Auth client            │
                 └────────────────┬─────────────────┘
                                  │ HTTPS + Bearer JWT
                                  ▼
                 ┌──────────────────────────────────┐
                 │          FastAPI Backend         │
                 │ Auth / ownership verification    │
                 │ Trip APIs / budget engine        │
                 │ LangGraph travel-agent workflow │
                 │ Gemini generation and RAG       │
                 └───────────┬─────────────┬────────┘
                             │             │
                ┌────────────▼──────┐  ┌───▼────────────────┐
                │ Supabase          │  │ Google Gemini     │
                │ PostgreSQL        │  │ Text generation   │
                │ Supabase Auth     │  │ Embeddings        │
                │ pgvector + RLS    │  │ Structured output │
                └───────────────────┘  └────────────────────┘
```

### Request flow

1. A user signs in through Supabase Auth.
2. The frontend sends the access token to protected FastAPI endpoints.
3. The backend validates the token and checks ownership of the requested trip.
4. The agent loads the user's preferences, trip details, and traveler information.
5. Relevant travel knowledge is retrieved from Supabase pgvector when applicable.
6. Gemini generates a structured response, which is validated by the backend.
7. Budget checks are applied and intended trip changes are saved to Supabase.
8. The frontend displays the itinerary, budget, companion response, or story.

## 5. Database Design

The database migration creates the core application tables:

| Table | Purpose |
|---|---|
| `profiles` | User profile and onboarding status |
| `traveler_preferences` | Saved travel preferences |
| `trips` | Trip details, dates, destination, and budget |
| `travelers` | Individual traveler preferences within a trip |
| `itineraries` | Generated itinerary and version information |
| `itinerary_days` | Day-wise itinerary content |
| `messages` | Trip conversation history |
| `travel_documents` | Curated travel-document metadata |
| `travel_embeddings` | Document chunks and vector embeddings |
| `travel_stories` | Itinerary-based narration and story metadata |

RLS policies are enabled across the application's tables. User-owned records are restricted using the authenticated Supabase identity (`auth.uid()`) and ownership relationships. The backend also validates JWTs and checks trip ownership; frontend route guards alone are not treated as security.

### Vector search

- Embedding model: `text-embedding-004`
- Vector size: 768 dimensions
- Similarity: cosine distance
- Index: HNSW
- Search function: `match_travel_embeddings`

## 6. RAG and LangGraph Workflow

### RAG pipeline

```text
Curated travel documents
        ↓
Load and clean text
        ↓
Split into chunks
        ↓
Generate Gemini embeddings (768-D)
        ↓
Store chunks and vectors in Supabase pgvector
        ↓
Search using cosine similarity
        ↓
Retrieve relevant travel context
        ↓
Provide context to Gemini
        ↓
Return a grounded response with references where available
```

The seeded knowledge base covers Kerala, Goa, Manali, Rajasthan, Hyderabad, Delhi, Ooty, and Bengaluru. Curated knowledge is not the same as live-verified information such as current weather, traffic, opening hours, or availability.

### Agent workflow

```text
User request
   → Validate request and authenticated identity
   → Load preferences, trip, and traveler context
   → Detect planning / modification / companion intent
   → Retrieve relevant travel knowledge when needed
   → Generate or modify itinerary with Gemini
   → Validate structured output
   → Check budget and trip constraints
   → Persist applicable changes
   → Return response to frontend
```

## 7. Project Structure

The project is organized into frontend, backend, and Supabase database resources. The key modules include:

```text
Trip Buddy/
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   ├── components/
│   │   ├── contexts/
│   │   ├── services/
│   │   └── ...
│   ├── package.json
│   └── .env.example
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── security.py
│   │   ├── deps.py
│   │   ├── budget_engine.py
│   │   ├── embeddings.py
│   │   ├── vector_store.py
│   │   ├── retriever.py
│   │   ├── workflow.py
│   │   └── gemini_service.py
│   ├── scripts/
│   │   └── ingest_documents.py
│   ├── tests/
│   ├── requirements.txt
│   └── .env.example
├── supabase/
│   ├── migrations/
│   │   └── 20261019000000_initial_schema.sql
│   └── seed/
│       └── seed_travel_knowledge.sql
├── README.md
└── EXECUTION_GUIDE.md
```

> This is a documentation-level overview. Some component and module names may differ if the repository has changed; use the actual checked-out project tree as the source of truth.

## 8. Environment Configuration

Create the environment files locally. Do not commit real API keys, database passwords, JWT secrets, or service-role keys.

### Frontend: `frontend/.env`

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_API_BASE_URL=http://localhost:8000
```

The `VITE_` variables are exposed to the browser. Only use public client-side values here. Never put the Supabase service-role key or Gemini API key in the frontend environment.

### Backend: `backend/.env`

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

Use the exact variable names expected by the current backend configuration. Do not add optional integrations unless the code actually uses them.

## 9. Local Setup

For the complete step-by-step instructions, including Windows commands, Supabase setup, OAuth configuration, database initialization, and troubleshooting, see **[EXECUTION_GUIDE.md](EXECUTION_GUIDE.md)**.

### Quick start summary

**Prerequisites**
- Node.js 18 or later and npm.
- Python 3.10 or later (Python 3.13 is the documented tested version in the project notes).
- A Supabase project.
- A Google Gemini API key.

**Backend**

```bash
cd backend
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8000
```

**Frontend** — open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Backend API documentation is available at `http://localhost:8000/docs` when the backend is running.

## 10. Database Setup and Knowledge Ingestion

1. Create a Supabase project and configure its API credentials.
2. Open the Supabase SQL Editor.
3. Run `supabase/migrations/20261019000000_initial_schema.sql`.
4. Run `supabase/seed/seed_travel_knowledge.sql`.
5. Configure the backend environment variables.
6. If the ingestion script is part of the checked-out repository and additional ingestion is required, run it from the repository root using the command documented in `EXECUTION_GUIDE.md`.

The migration and seed files must be applied to the same Supabase project referenced by the frontend and backend environment variables.

## 11. Running Tests

### Backend

From the repository root:

```bash
python -m pytest -o pythonpath=backend backend/tests
```

### Frontend

```bash
cd frontend
npm test
npm run lint
npm run build
```

Run the commands supported by the scripts in the current `package.json`. A successful local build does not by itself prove that external services or production deployment are working.

## 12. Demonstration Flow

A suggested project demonstration:

1. Open the application and create an account using email/password.
2. Test Google sign-in if OAuth has been configured.
3. Complete onboarding and save travel preferences.
4. Open the dashboard and create a new trip.
5. Enter a destination, dates or duration, traveler count, and total budget.
6. Add travelers with different interests and preferences.
7. Generate the itinerary.
8. Review the day-wise plan, retrieved travel context, and budget breakdown.
9. Ask the agent to make the itinerary cheaper or change its pace.
10. Verify that the updated itinerary and budget are reflected in the application.
11. Open Trip Companion and ask a question about the active trip.
12. Open Travel Story and test the narration and slideshow features.
13. If possible, sign in as a second user and verify that the first user's private trip is inaccessible.

## 13. Deployment

The documented deployment approach is:

- **Frontend:** Vercel, with the frontend directory as the project root.
- **Backend:** Render, with the backend directory as the service root.
- **Database and authentication:** Supabase.

Production deployment requires production environment variables, correct Supabase redirect URLs, restricted CORS origins, database migrations, and a configured Gemini API key. After deployment, test signup/login, OAuth callback, API health, trip ownership, itinerary generation, RAG retrieval, and image fallbacks.

## 14. Known Limitations and Notes

- Route distance is estimated from latitude/longitude coordinates; it is not necessarily the same as road distance from a live maps provider.
- The route-price estimate uses ₹1.50 per kilometre. It is an application estimate, not a verified fare or quote.
- Live weather and traffic require the corresponding external provider integration and credentials. Without them, the app should not present live conditions as verified.
- Curated RAG documents provide destination context but may not reflect the latest travel conditions.
- Google OAuth requires correct provider setup in Supabase and authorized redirect URLs in Google Cloud.
- Audio narration and external live-data features depend on the providers and configuration used by the current implementation.
- A feature should only be described as live or verified when it has been tested with its real configured service.

## 15. Future Improvements

- Integrate verified live maps, routing, weather, and transport-price providers.
- Expand the curated destination knowledge base with source provenance and update dates.
- Add richer itinerary evaluation and regression test cases.
- Improve offline and low-connectivity behavior.
- Add more language and accessibility options.
- Add export and sharing options for saved itineraries.

## 16. Contributors

Add contributor names and profile links here.

## 17. License

Add the license selected for this repository. The presence of a license badge does not replace adding the actual `LICENSE` file.
