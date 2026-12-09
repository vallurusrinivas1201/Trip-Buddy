-- ====================================================================
-- AI Travel Agent (Trip Buddy) - Production Database Schema
-- Migration: 20261019000000_initial_schema.sql
-- Description: Core tables, RLS policies, triggers, seed data, and pgvector search.
-- Idempotent: Safe to execute on a fresh or partially populated Supabase database.
-- ====================================================================

-- 1. Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";

-- ====================================================================
-- 2. Profiles Table (Linked 1:1 to Supabase auth.users)
-- ====================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL DEFAULT '',
    avatar_url TEXT DEFAULT '',
    onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Trigger function to auto-create profile on auth.users signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, avatar_url, onboarding_completed)
    VALUES (
        new.id,
        COALESCE(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
        COALESCE(new.raw_user_meta_data->>'avatar_url', ''),
        FALSE
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Backfill any existing users created before this table/trigger was deployed
INSERT INTO public.profiles (id, full_name, avatar_url, onboarding_completed)
SELECT 
    id, 
    COALESCE(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name', ''),
    COALESCE(raw_user_meta_data->>'avatar_url', ''),
    FALSE
FROM auth.users
ON CONFLICT (id) DO NOTHING;

-- ====================================================================
-- 3. Traveler Preferences Table
-- ====================================================================
CREATE TABLE IF NOT EXISTS public.traveler_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
    travel_style TEXT NOT NULL DEFAULT 'Comfort', -- 'Budget', 'Comfort', 'Luxury'
    interests TEXT[] NOT NULL DEFAULT '{}',
    food_preferences TEXT[] NOT NULL DEFAULT '{}', -- 'Vegetarian', 'Non-vegetarian', 'Vegan', etc.
    pace TEXT NOT NULL DEFAULT 'Balanced', -- 'Relaxed', 'Balanced', 'Packed'
    accommodation_preferences TEXT NOT NULL DEFAULT 'Mid-range Hotel',
    activity_preferences TEXT[] NOT NULL DEFAULT '{}',
    budget_preference TEXT NOT NULL DEFAULT 'Moderate',
    accessibility_requirements TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- ====================================================================
-- 4. Trips Table
-- ====================================================================
CREATE TABLE IF NOT EXISTS public.trips (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    destination TEXT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    duration_days INT NOT NULL CHECK (duration_days > 0),
    budget NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (budget >= 0),
    currency TEXT NOT NULL DEFAULT 'INR',
    travel_style TEXT DEFAULT 'Comfort',
    status TEXT NOT NULL DEFAULT 'planning', -- 'planning', 'confirmed', 'completed', 'cancelled'
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT valid_dates CHECK (end_date >= start_date)
);

-- ====================================================================
-- 5. Travelers Table (Multi-traveler support per trip)
-- ====================================================================
CREATE TABLE IF NOT EXISTS public.travelers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_id UUID NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
    display_name TEXT NOT NULL,
    age_group TEXT NOT NULL DEFAULT 'Adult', -- 'Adult', 'Child', 'Senior'
    interests TEXT[] NOT NULL DEFAULT '{}',
    food_preferences TEXT[] NOT NULL DEFAULT '{}',
    activity_preferences TEXT[] NOT NULL DEFAULT '{}',
    travel_style TEXT DEFAULT 'Comfort',
    special_requirements TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- ====================================================================
-- 6. Itineraries Table
-- ====================================================================
CREATE TABLE IF NOT EXISTS public.itineraries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_id UUID NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
    version INT NOT NULL DEFAULT 1,
    summary TEXT NOT NULL,
    budget_estimate JSONB NOT NULL DEFAULT '{}'::jsonb,
    structured_content JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- ====================================================================
-- 7. Itinerary Days Table
-- ====================================================================
CREATE TABLE IF NOT EXISTS public.itinerary_days (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    itinerary_id UUID NOT NULL REFERENCES public.itineraries(id) ON DELETE CASCADE,
    day_number INT NOT NULL CHECK (day_number > 0),
    date DATE NOT NULL,
    title TEXT NOT NULL,
    activities JSONB NOT NULL DEFAULT '[]'::jsonb,
    meals JSONB NOT NULL DEFAULT '[]'::jsonb,
    notes TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- ====================================================================
-- 8. Messages Table (Conversational itinerary modification & companion chat)
-- ====================================================================
CREATE TABLE IF NOT EXISTS public.messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_id UUID NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
    content TEXT NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- ====================================================================
-- 9. Travel Documents Table (Curated RAG Knowledge Base)
-- ====================================================================
CREATE TABLE IF NOT EXISTS public.travel_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL UNIQUE,
    source_url TEXT NOT NULL,
    destination TEXT NOT NULL,
    category TEXT NOT NULL, -- 'attraction', 'food', 'activity', 'lodging', 'transport', 'safety_tip'
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- ====================================================================
-- 10. Travel Embeddings Table (Vector storage for RAG retrieval)
-- ====================================================================
CREATE TABLE IF NOT EXISTS public.travel_embeddings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID REFERENCES public.travel_documents(id) ON DELETE CASCADE,
    chunk_text TEXT NOT NULL,
    embedding vector(768), -- Gemini text-embedding-004 standard dimension
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- ====================================================================
-- 11. Travel Stories Table (Multimedia visual story & audio narration)
-- ====================================================================
CREATE TABLE IF NOT EXISTS public.travel_stories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_id UUID NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
    narration_text TEXT NOT NULL,
    audio_reference TEXT DEFAULT '',
    story_metadata JSONB DEFAULT '{}'::jsonb,
    slides JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- ====================================================================
-- Performance Indexes
-- ====================================================================
CREATE INDEX IF NOT EXISTS idx_trips_user_id ON public.trips(user_id);
CREATE INDEX IF NOT EXISTS idx_travelers_trip_id ON public.travelers(trip_id);
CREATE INDEX IF NOT EXISTS idx_itineraries_trip_id ON public.itineraries(trip_id);
CREATE INDEX IF NOT EXISTS idx_itinerary_days_itinerary_id ON public.itinerary_days(itinerary_id);
CREATE INDEX IF NOT EXISTS idx_messages_trip_user ON public.messages(trip_id, user_id);
CREATE INDEX IF NOT EXISTS idx_travel_docs_dest_cat ON public.travel_documents(destination, category);

-- Vector similarity index (HNSW for fast cosine search)
CREATE INDEX IF NOT EXISTS idx_travel_embeddings_hnsw 
ON public.travel_embeddings 
USING hnsw (embedding vector_cosine_ops);

-- ====================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ====================================================================

-- Enable RLS on all user-facing tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.traveler_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travelers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.itineraries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.itinerary_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_embeddings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_stories ENABLE ROW LEVEL SECURITY;

-- 1. Profiles Policies
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
CREATE POLICY "Users can view their own profile"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile"
    ON public.profiles FOR INSERT
    WITH CHECK (auth.uid() = id);

-- 2. Traveler Preferences Policies
DROP POLICY IF EXISTS "Users can manage their own preferences" ON public.traveler_preferences;
CREATE POLICY "Users can manage their own preferences"
    ON public.traveler_preferences FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- 3. Trips Policies
DROP POLICY IF EXISTS "Users can view their own trips" ON public.trips;
CREATE POLICY "Users can view their own trips"
    ON public.trips FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create their own trips" ON public.trips;
CREATE POLICY "Users can create their own trips"
    ON public.trips FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own trips" ON public.trips;
CREATE POLICY "Users can update their own trips"
    ON public.trips FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own trips" ON public.trips;
CREATE POLICY "Users can delete their own trips"
    ON public.trips FOR DELETE
    USING (auth.uid() = user_id);

-- 4. Travelers Policies (Inherited from Trip ownership)
DROP POLICY IF EXISTS "Users can view travelers for their trips" ON public.travelers;
CREATE POLICY "Users can view travelers for their trips"
    ON public.travelers FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.trips 
            WHERE public.trips.id = public.travelers.trip_id 
              AND public.trips.user_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Users can manage travelers for their trips" ON public.travelers;
CREATE POLICY "Users can manage travelers for their trips"
    ON public.travelers FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.trips 
            WHERE public.trips.id = public.travelers.trip_id 
              AND public.trips.user_id = auth.uid()
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.trips 
            WHERE public.trips.id = public.travelers.trip_id 
              AND public.trips.user_id = auth.uid()
        )
    );

-- 5. Itineraries Policies
DROP POLICY IF EXISTS "Users can manage itineraries for their trips" ON public.itineraries;
CREATE POLICY "Users can manage itineraries for their trips"
    ON public.itineraries FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.trips 
            WHERE public.trips.id = public.itineraries.trip_id 
              AND public.trips.user_id = auth.uid()
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.trips 
            WHERE public.trips.id = public.itineraries.trip_id 
              AND public.trips.user_id = auth.uid()
        )
    );

-- 6. Itinerary Days Policies
DROP POLICY IF EXISTS "Users can manage itinerary days for their trips" ON public.itinerary_days;
CREATE POLICY "Users can manage itinerary days for their trips"
    ON public.itinerary_days FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.itineraries 
            JOIN public.trips ON public.trips.id = public.itineraries.trip_id
            WHERE public.itineraries.id = public.itinerary_days.itinerary_id 
              AND public.trips.user_id = auth.uid()
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.itineraries 
            JOIN public.trips ON public.trips.id = public.itineraries.trip_id
            WHERE public.itineraries.id = public.itinerary_days.itinerary_id 
              AND public.trips.user_id = auth.uid()
        )
    );

-- 7. Messages Policies
DROP POLICY IF EXISTS "Users can view messages for their trips" ON public.messages;
CREATE POLICY "Users can view messages for their trips"
    ON public.messages FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert messages for their trips" ON public.messages;
CREATE POLICY "Users can insert messages for their trips"
    ON public.messages FOR INSERT
    WITH CHECK (
        auth.uid() = user_id AND
        EXISTS (
            SELECT 1 FROM public.trips 
            WHERE public.trips.id = public.messages.trip_id 
              AND public.trips.user_id = auth.uid()
        )
    );

-- 8. Travel Stories Policies
DROP POLICY IF EXISTS "Users can view and manage their trip stories" ON public.travel_stories;
CREATE POLICY "Users can view and manage their trip stories"
    ON public.travel_stories FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.trips 
            WHERE public.trips.id = public.travel_stories.trip_id 
              AND public.trips.user_id = auth.uid()
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.trips 
            WHERE public.trips.id = public.travel_stories.trip_id 
              AND public.trips.user_id = auth.uid()
        )
    );

-- 9. Travel Documents and Embeddings (Publicly readable for RAG retrieval)
DROP POLICY IF EXISTS "Anyone can read travel documents" ON public.travel_documents;
CREATE POLICY "Anyone can read travel documents"
    ON public.travel_documents FOR SELECT
    TO authenticated, anon
    USING (true);

DROP POLICY IF EXISTS "Anyone can read travel embeddings" ON public.travel_embeddings;
CREATE POLICY "Anyone can read travel embeddings"
    ON public.travel_embeddings FOR SELECT
    TO authenticated, anon
    USING (true);

-- ====================================================================
-- RAG SIMILARITY SEARCH RPC FUNCTION
-- ====================================================================
CREATE OR REPLACE FUNCTION match_travel_embeddings(
    query_embedding vector(768),
    match_threshold float DEFAULT 0.3,
    match_count int DEFAULT 5,
    filter_destination text DEFAULT NULL,
    filter_category text DEFAULT NULL
)
RETURNS TABLE (
    id UUID,
    document_id UUID,
    chunk_text TEXT,
    similarity float,
    metadata JSONB,
    title TEXT,
    source_url TEXT,
    destination TEXT,
    category TEXT
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT
        te.id,
        te.document_id,
        te.chunk_text,
        1 - (te.embedding <=> query_embedding) AS similarity,
        te.metadata,
        td.title,
        td.source_url,
        td.destination,
        td.category
    FROM public.travel_embeddings te
    JOIN public.travel_documents td ON td.id = te.document_id
    WHERE 
        (1 - (te.embedding <=> query_embedding)) >= match_threshold
        AND (filter_destination IS NULL OR LOWER(td.destination) = LOWER(filter_destination))
        AND (filter_category IS NULL OR LOWER(td.category) = LOWER(filter_category))
    ORDER BY te.embedding <=> query_embedding
    LIMIT match_count;
END;
$$;

-- ====================================================================
-- SEED TRAVEL KNOWLEDGE BASE (Idempotent: ON CONFLICT DO NOTHING)
-- ====================================================================
INSERT INTO public.travel_documents (title, source_url, destination, category, metadata) VALUES
('Kerala Backwaters & Houseboat Guide', 'https://www.keralatourism.org/destination/backwaters', 'Kerala', 'attraction', 
 jsonb_build_object(
   'best_season', 'September to March',
   'average_cost', '₹7000 - ₹14000 per night for deluxe houseboat with meals',
   'highlights', jsonb_build_array('Alleppey punnamada lake', 'Kumarakom bird sanctuary', 'Vembanad lake cruise'),
   'tips', 'Book government approved DTPC houseboats to avoid overcharging; sunset cruises provide best photography.'
 )),

('Kerala Culinary Delights & Local Dining', 'https://www.keralatourism.org/kerala-food', 'Kerala', 'food',
 jsonb_build_object(
   'dishes', jsonb_build_array('Appam with Ishtu', 'Kerala Sadya on banana leaf', 'Karimeen Pollichathu', 'Malabar Biryani', 'Puttu and Kadala curry'),
   'price_range', '₹150 to ₹600 per meal',
   'vegetarian_friendly', true,
   'recommendations', 'Paragon Restaurant in Kozhikode/Kochi for authentic seafood and Malabar biryani; local toddy shops for spice lovers.'
 )),

('Munnar Tea Plantations & Eravikulam National Park', 'https://www.keralatourism.org/destination/munnar', 'Kerala', 'activity',
 jsonb_build_object(
   'altitude', '1600m above sea level',
   'key_attractions', jsonb_build_array('Eravikulam National Park (Nilgiri Tahr)', 'Mattupetty Dam', 'Tea Museum', 'Top Station viewpoint'),
   'estimated_cost', 'Entry fee ₹200 per adult, guided plantation walk ₹300',
   'safety', 'Mountain roads have sharp hairpins, travel before dense fog sets in by 5 PM.'
 )),

('North Goa Beaches & Heritage Architecture', 'https://goatourism.gov.in/destinations/beaches', 'Goa', 'attraction',
 jsonb_build_object(
   'locations', jsonb_build_array('Anjuna beach & flea market', 'Vagator Chapora fort', 'Fontainhas Latin Quarter Panaji', 'Basilica of Bom Jesus Old Goa'),
   'average_cost', 'Heritage entry ₹50, scooter rental ₹350 - ₹500/day',
   'best_time', 'November to February'
 )),

('Goan Coastal Cuisine & Beach Shacks', 'https://goatourism.gov.in/culture-heritage/cuisine', 'Goa', 'food',
 jsonb_build_object(
   'signature_dishes', jsonb_build_array('Goan Fish Curry Thali', 'Pork Vindaloo', 'Prawn Balchao', 'Bebinca dessert', 'Mushroom Xacuti for vegetarians'),
   'pricing', '₹300 - ₹800 per person in beach shacks',
   'dietary_options', 'Rich in vegetarian Portuguese-Goan dishes like Khatkhate stew.'
 )),

('Solang Valley & Rohtang Pass Adventures', 'https://himachaltourism.gov.in/destination/manali', 'Manali', 'activity',
 jsonb_build_object(
   'adventures', jsonb_build_array('Paragliding at Solang Valley', 'Zorbing', 'Snow scooters at Rohtang Pass', 'Atal Tunnel excursion to Sissu'),
   'permits', 'Rohtang Pass permit mandatory online via HP Tourism portal (limited passes daily)',
   'costs', 'Paragliding ₹1500 - ₹3000, Atal tunnel taxi ₹2500 - ₹4000'
 )),

('Old Manali Cafes & Cultural Walk', 'https://himachaltourism.gov.in/culture', 'Manali', 'food',
 jsonb_build_object(
   'culture', jsonb_build_array('Hadimba Temple cedar woods', 'Manu Temple', 'Vashisht hot sulphur springs', 'Old Manali riverside cafes'),
   'cuisines', 'Siddu (steamed Himachali bread stuffed with nuts/poppy seeds), Trout fish, woodfired pizzas',
   'average_cost', '₹250 - ₹500 per meal'
 )),

('Jaipur Royal Heritage: Amber Fort & City Palace', 'https://www.tourism.rajasthan.gov.in/jaipur.html', 'Rajasthan', 'attraction',
 jsonb_build_object(
   'monuments', jsonb_build_array('Amber Fort & Sheesh Mahal', 'Hawa Mahal', 'Jantar Mantar UNESCO observatory', 'City Palace museum'),
   'composite_ticket', 'Composite entry ticket ₹100 for Indian nationals, ₹500 for foreign visitors',
   'tips', 'Early morning visit to Amber Fort avoids desert afternoon heat.'
 )),

('Authentic Rajasthani Thali & Street Treats', 'https://www.tourism.rajasthan.gov.in/cuisine.html', 'Rajasthan', 'food',
 jsonb_build_object(
   'dishes', jsonb_build_array('Dal Baati Churma with pure ghee', 'Gatte ki Sabzi', 'Ker Sangri', 'Laal Maas', 'Pyaaz Kachori at Rawat Mishtan Bhandar'),
   'price_range', 'Thali ₹350 - ₹700, snacks ₹40 - ₹100',
   'vegetarian_friendly', true
 )),

('Charminar Heritage & Golconda Fort Sound & Light', 'https://tourism.telangana.gov.in/package/hyderabadheritagetour', 'Hyderabad', 'attraction',
 jsonb_build_object(
   'monuments', jsonb_build_array('Charminar & Laad Bazaar bangles', 'Golconda Fort acoustic dome', 'Chowmahalla Palace', 'Qutb Shahi Tombs'),
   'timings', 'Sound & Light show at Golconda Fort 6:30 PM and 7:45 PM',
   'costs', 'Entry ₹25 - ₹100, Sound & Light show ₹140'
 )),

('Nizami Cuisine & Famous Hyderabadi Biryani', 'https://tourism.telangana.gov.in/cuisine', 'Hyderabad', 'food',
 jsonb_build_object(
   'specialties', jsonb_build_array('Hyderabadi Dum Biryani (Kachche Gosht ki Biryani)', 'Mirchi ka Salan', 'Haleem', 'Double ka Meetha', 'Irani Chai with Osmania Biscuits at Nimrah Cafe'),
   'pricing', '₹200 - ₹500 per meal',
   'top_spots', 'Paradise, Shadab Restaurant, Cafe Bahar'
 )),

('Delhi Historic Triangle & Mughal Architecture', 'https://delhitourism.gov.in/delhitourism/tourist_place/monuments.jsp', 'Delhi', 'attraction',
 jsonb_build_object(
   'monuments', jsonb_build_array('Qutub Minar', 'Humayuns Tomb', 'Red Fort', 'India Gate & Kartavya Path'),
   'connectivity', 'Delhi Metro connects all major heritage sites directly',
   'entry_costs', 'ASI monuments ₹35 - ₹50 per person'
 )),

('Old Delhi Chandni Chowk Food Trail', 'https://delhitourism.gov.in/delhitourism/food_beverages.jsp', 'Delhi', 'food',
 jsonb_build_object(
   'treats', jsonb_build_array('Paranthe Wali Gali stuffed paranthas', 'Chole Bhature at Sita Ram Diwan Chand', 'Jalebi at Old Famous Jalebi Wala', 'Karims Mughlai kebabs'),
   'price_range', '₹100 - ₹350 per person',
   'recommendations', 'Take e-rickshaws through Chandni Chowk lanes to avoid traffic.'
 )),

('Nilgiri Mountain Railway Toy Train & Botanical Gardens', 'https://www.tamilnadutourism.tn.gov.in/destinations/ooty', 'Ooty', 'attraction',
 jsonb_build_object(
   'highlights', jsonb_build_array('UNESCO World Heritage Toy Train (Mettupalayam to Ooty)', 'Government Botanical Gardens', 'Doddabetta Peak (2637m)', 'Ooty Lake boating'),
   'costs', 'Toy train first class ₹205, garden entry ₹40',
   'weather', 'Pleasant throughout year, carry light jackets even in summer.'
 )),

('Garden City & Craft Breweries of Bangalore', 'https://karnatakatourism.org/tourist-place/bengaluru/', 'Bengaluru', 'activity',
 jsonb_build_object(
   'spots', jsonb_build_array('Lalbagh Botanical Garden Glass House', 'Cubbon Park morning walk', 'Bangalore Palace', 'Indiranagar microbreweries'),
   'local_breakfast', 'Crispy Masala Dosa and Filter Coffee at Vidyarthi Bhavan or CTR Malleshwaram',
   'costs', 'Dosa breakfast ₹100 - ₹180, craft beer flight ₹400 - ₹800'
 ))
ON CONFLICT (title) DO NOTHING;

-- ====================================================================
-- Reload PostgREST Schema Cache
-- ====================================================================
NOTIFY pgrst, 'reload schema';
