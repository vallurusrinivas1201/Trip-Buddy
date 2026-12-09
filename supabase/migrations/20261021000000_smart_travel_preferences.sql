-- ====================================================================
-- Trip Buddy - Smart Travel Preferences Migration
-- Adds 4 new smart preference columns to traveler_preferences table:
-- 1. preferred_daily_budget (TEXT)
-- 2. custom_daily_budget (NUMERIC)
-- 3. preferred_transportation (TEXT[])
-- 4. travel_experience_priorities (TEXT[])
-- ====================================================================

ALTER TABLE public.traveler_preferences 
ADD COLUMN IF NOT EXISTS preferred_daily_budget TEXT DEFAULT 'Moderate',
ADD COLUMN IF NOT EXISTS custom_daily_budget NUMERIC(10,2) DEFAULT NULL,
ADD COLUMN IF NOT EXISTS preferred_transportation TEXT[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS travel_experience_priorities TEXT[] DEFAULT '{}';

-- Comment on columns for schema documentation
COMMENT ON COLUMN public.traveler_preferences.preferred_daily_budget IS 'Preferred daily spending per person (Budget-friendly, Moderate, Comfortable, Premium, Custom)';
COMMENT ON COLUMN public.traveler_preferences.custom_daily_budget IS 'Custom daily budget amount in INR if custom is selected';
COMMENT ON COLUMN public.traveler_preferences.preferred_transportation IS 'Preferred modes of transport (Public transport, Walking, Taxi / Cab, Rental car, Train, Two-wheeler / Bike, No preference)';
COMMENT ON COLUMN public.traveler_preferences.travel_experience_priorities IS 'Up to two travel experience priorities (e.g., Hidden gems, Local culture, etc.)';
