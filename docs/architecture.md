# System Architecture — Trip Buddy (AI Travel Agent)

## Overview

Trip Buddy is an enterprise-grade AI travel companion web platform designed with a decoupled frontend/backend architecture, strict multi-user data isolation, and grounded retrieval-augmented generation (RAG).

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

## Key Architectural Highlights

1. **Authentication & Session Persistence**:
   - Authenticated through Supabase GoTrue (Email/Password & Google OAuth).
   - Sessions persist in browser `localStorage` and automatically refresh expired tokens.
   - Protected routes in React render a dedicated scenic loading state before authentication resolves.

2. **Strict Multi-User Isolation**:
   - Row Level Security (RLS) policies on all tables enforce `auth.uid() = user_id`.
   - Backend API endpoints use FastAPI dependency injection (`verify_trip_ownership`) to ensure User A cannot view, mutate, or delete User B's trips, itineraries, messages, or stories.

3. **Grounded RAG Pipeline**:
   - Curated travel knowledge base covering Kerala, Goa, Manali, Rajasthan, Hyderabad, Delhi, Ooty, and Bengaluru.
   - Text chunking (500 tokens, 100 overlap).
   - Embedded with Gemini `text-embedding-004` (768 dimensions).
   - Cosine similarity search (`match_travel_embeddings` RPC) with similarity thresholds, destination filtering, deduplication, and provenance citations.

4. **Multi-Traveler Group Synthesis**:
   - Collects divergent traveler preferences (e.g. Traveler 1: Adventure & Nature; Traveler 2: Vegetarian Food & Sightseeing).
   - LangGraph travel agent harmonizes activities and explains compromises.

5. **Budget Engine**:
   - Allocates expenses across Transportation (25%), Accommodation (35%), Food (20%), Activities (15%), and Buffer (5%).
   - Flags budget shortfalls and suggests concrete cost-saving alternatives.

6. **Conversational Itinerary Modification**:
   - Allows users to prompt: "Make it cheaper", "Add more vegetarian food", "Remove adventure activities".
   - Selectively modifies days, recalculates budget, and persists new itinerary versions.

7. **Audio & Visual Storytelling**:
   - Synthesizes personalized narratives from saved itineraries.
   - Native audio playback via browser Web Speech API.
   - Slideshow viewer with captions, highlights, and verified photography.
