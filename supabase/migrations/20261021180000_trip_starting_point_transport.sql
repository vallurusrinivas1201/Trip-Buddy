-- ====================================================================
-- Trip Buddy: Add starting_point and preferred_transportation to trips
-- Migration: 20261021180000_trip_starting_point_transport.sql
-- ====================================================================

-- 1. Add starting_point column to trips table
ALTER TABLE public.trips 
ADD COLUMN IF NOT EXISTS starting_point TEXT DEFAULT '';

-- 2. Add preferred_transportation column to trips table
ALTER TABLE public.trips 
ADD COLUMN IF NOT EXISTS preferred_transportation TEXT DEFAULT '';

-- 3. Document new columns
COMMENT ON COLUMN public.trips.starting_point IS 'Departure city, locality, or address for the journey route';
COMMENT ON COLUMN public.trips.preferred_transportation IS 'User selected preferred transit mode for the trip (e.g. Flight, Train, Bus, Drive/Taxi)';
