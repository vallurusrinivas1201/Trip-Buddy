# Database Schema & Security Specification

## Overview

The database is built on PostgreSQL with the `pgvector` extension enabled. All tables enforce PostgreSQL Row Level Security (RLS) to guarantee multi-user data isolation.

## Schema ER Diagram

```
auth.users (Supabase Managed)
    |
    +---> profiles (1:1, auto-created via trigger)
    |
    +---> traveler_preferences (1:1, user travel style, interests, dietary needs)
    |
    +---> trips (1:N, owned trips by user_id)
            |
            +---> travelers (1:N, group travelers per trip)
            |
            +---> itineraries (1:N, versioned structured itineraries)
            |       |
            |       +---> itinerary_days (1:N, day-wise schedule, meals, costs)
            |
            +---> messages (1:N, chat history & conversational modifications)
            |
            +---> travel_stories (1:N, multimedia narration & visual slides)

travel_documents (Public read-only grounded travel knowledge)
    |
    +---> travel_embeddings (1:N, 768-dim vector chunks for RAG cosine retrieval)
```

## Tables & Columns

### 1. `profiles`
- `id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE`
- `full_name TEXT NOT NULL DEFAULT ''`
- `avatar_url TEXT DEFAULT ''`
- `onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE`
- `created_at TIMESTAMPTZ DEFAULT now()`
- `updated_at TIMESTAMPTZ DEFAULT now()`
- **RLS**: Select and update restricted to `auth.uid() = id`.

### 2. `traveler_preferences`
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE`
- `travel_style TEXT NOT NULL DEFAULT 'Comfort'`
- `interests TEXT[] DEFAULT '{}'`
- `food_preferences TEXT[] DEFAULT '{}'`
- `pace TEXT NOT NULL DEFAULT 'Balanced'`
- `accommodation_preferences TEXT DEFAULT 'Mid-range Hotel'`
- `budget_preference TEXT DEFAULT 'Moderate'`
- `accessibility_requirements TEXT DEFAULT ''`
- **RLS**: All operations restricted to `auth.uid() = user_id`.

### 3. `trips`
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`
- `destination TEXT NOT NULL`
- `start_date DATE NOT NULL`
- `end_date DATE NOT NULL`
- `duration_days INT NOT NULL CHECK (duration_days > 0)`
- `budget NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (budget >= 0)`
- `currency TEXT NOT NULL DEFAULT 'INR'`
- `travel_style TEXT DEFAULT 'Comfort'`
- `status TEXT NOT NULL DEFAULT 'planning'`
- `created_at TIMESTAMPTZ DEFAULT now()`
- `CONSTRAINT valid_dates CHECK (end_date >= start_date)`
- **RLS**: All operations restricted to `auth.uid() = user_id`.

### 4. `travelers`
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `trip_id UUID NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE`
- `display_name TEXT NOT NULL`
- `age_group TEXT NOT NULL DEFAULT 'Adult'`
- `interests TEXT[] DEFAULT '{}'`
- `food_preferences TEXT[] DEFAULT '{}'`
- `activity_preferences TEXT[] DEFAULT '{}'`
- `travel_style TEXT DEFAULT 'Comfort'`
- **RLS**: Restricted to users owning the parent `trips.user_id = auth.uid()`.

### 5. `itineraries`
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `trip_id UUID NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE`
- `version INT NOT NULL DEFAULT 1`
- `summary TEXT NOT NULL`
- `budget_estimate JSONB NOT NULL DEFAULT '{}'`
- `structured_content JSONB NOT NULL DEFAULT '{}'`
- **RLS**: Restricted to parent trip owner (`auth.uid()`).

### 6. `travel_embeddings`
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `document_id UUID REFERENCES travel_documents(id) ON DELETE CASCADE`
- `chunk_text TEXT NOT NULL`
- `embedding vector(768)`
- `metadata JSONB DEFAULT '{}'`
- **HNSW Index**: `CREATE INDEX idx_travel_embeddings_hnsw ON travel_embeddings USING hnsw (embedding vector_cosine_ops);`
- **RPC Search Function**: `match_travel_embeddings(query_embedding vector(768), match_threshold float, match_count int, filter_destination text, filter_category text)`
