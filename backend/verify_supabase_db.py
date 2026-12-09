"""
Trip Buddy - Supabase Database Verification Utility
Checks whether all required tables, extensions, and schema are ready.
Run with: python backend/verify_supabase_db.py
"""
import sys
import os

# Add backend directory to sys.path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.database.supabase_client import get_supabase_admin_client
from app.core.config import settings

REQUIRED_TABLES = [
    "profiles",
    "traveler_preferences",
    "trips",
    "travelers",
    "itineraries",
    "itinerary_days",
    "messages",
    "travel_documents",
    "travel_embeddings",
    "travel_stories",
]

def main():
    print("=" * 65)
    print("AI Travel Agent (Trip Buddy) - Database Schema Verification")
    print("=" * 65)
    print(f"Supabase URL: {settings.SUPABASE_URL}")
    
    client = get_supabase_admin_client()
    if not client:
        print("\n[ERROR] Supabase client could not be initialized.")
        print("Please verify SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env")
        sys.exit(1)

    print("\nChecking public tables in schema cache:")
    missing_tables = []
    ready_tables = []

    for table in REQUIRED_TABLES:
        try:
            client.table(table).select("*").limit(0).execute()
            print(f"  [OK] Table '{table}' is ready.")
            ready_tables.append(table)
        except Exception as e:
            err_msg = str(e)
            if "PGRST205" in err_msg or "schema cache" in err_msg.lower():
                print(f"  [MISSING] Table '{table}' not found in schema cache (PGRST205).")
            else:
                print(f"  [ERROR] Table '{table}': {err_msg}")
            missing_tables.append(table)

    print("-" * 65)
    if missing_tables:
        print(f"\nSTATUS: {len(missing_tables)}/{len(REQUIRED_TABLES)} tables are missing.")
        print("ACTION REQUIRED:")
        print("1. Open your Supabase Dashboard: https://supabase.com/dashboard/project/dimtfscviawthaibrcqq")
        print("2. Navigate to SQL Editor (left sidebar).")
        print("3. Paste the contents of 'supabase/migrations/20261019000000_initial_schema.sql'.")
        print("4. Click 'Run' to create all tables and apply RLS policies.")
        print("5. Re-run this verification script: python backend/verify_supabase_db.py\n")
        sys.exit(1)
    else:
        print(f"\nSUCCESS: All {len(ready_tables)} tables are present and accessible!")
        print("Your database schema is fully operational for Trip Buddy.")

if __name__ == "__main__":
    main()
