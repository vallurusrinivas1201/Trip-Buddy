import pytest
from app.schemas.preferences import PreferencesCreate, PreferencesResponse
from app.api.routes_preferences import unpack_preferences_record
from app.services.budget_engine import BudgetEngine
from app.services.gemini_service import GeminiTravelService

def test_smart_preferences_schema():
    pref_data = {
        "travel_style": "Comfort",
        "interests": ["Nature", "Food"],
        "food_preferences": ["Vegetarian"],
        "pace": "Balanced",
        "accommodation_preferences": "Resort",
        "activity_preferences": ["Nature"],
        "budget_preference": "Moderate",
        "preferred_daily_budget": "Comfortable",
        "custom_daily_budget": None,
        "preferred_transportation": ["Public transport", "Walking"],
        "accommodation_style": "Resort",
        "travel_experience_priorities": ["Hidden gems", "Food experiences"]
    }
    create_schema = PreferencesCreate(**pref_data)
    assert create_schema.preferred_daily_budget == "Comfortable"
    assert create_schema.preferred_transportation == ["Public transport", "Walking"]
    assert create_schema.accommodation_style == "Resort"
    assert create_schema.travel_experience_priorities == ["Hidden gems", "Food experiences"]

def test_unpack_preferences_metadata_fallback():
    # Test unpacking when stored in pre-migration backwards compatible format
    raw_record = {
        "id": "pref_test_123",
        "user_id": "test_user_id",
        "travel_style": "Comfort",
        "interests": ["Culture", "Shopping"],
        "food_preferences": ["Local Food"],
        "pace": "Relaxed",
        "accommodation_preferences": "Homestay",
        "activity_preferences": ["Photography spots", "Local culture"],
        "budget_preference": "Custom: 4500",
        "accessibility_requirements": "Wheelchair ramp [META:{\"daily_budget\": \"Custom\", \"custom_budget\": 4500.0, \"transportation\": [\"Rental car\", \"Train\"], \"priorities\": [\"Photography spots\", \"Local culture\"]}]",
    }
    unpacked = unpack_preferences_record(raw_record, "test_user_id")
    assert unpacked["preferred_daily_budget"] == "Custom"
    assert unpacked["custom_daily_budget"] == 4500.0
    assert unpacked["preferred_transportation"] == ["Rental car", "Train"]
    assert unpacked["accommodation_style"] == "Homestay"
    assert unpacked["travel_experience_priorities"] == ["Photography spots", "Local culture"]
    assert unpacked["accessibility_requirements"] == "Wheelchair ramp"

def test_no_default_experience_priorities():
    # User has never saved any travel experience priorities
    raw_record = {
        "id": "pref_test_no_prio",
        "user_id": "test_user_id",
        "travel_style": "Comfort",
        "interests": ["Nature", "Food", "Culture"],
        "food_preferences": ["Vegetarian"],
        "pace": "Balanced",
        "accommodation_preferences": "Mid-range Hotel",
        "activity_preferences": ["Nature", "Food", "Culture"],
        "budget_preference": "Moderate",
        "accessibility_requirements": "",
        # travel_experience_priorities is not present / None
    }
    unpacked = unpack_preferences_record(raw_record, "test_user_id")
    # Must strictly be empty list - NO default selection like "Hidden gems" or fallback to activity_preferences
    assert unpacked["travel_experience_priorities"] == []

def test_filter_invalid_experience_priorities():
    # Record containing old/invalid items not among the 8 priority options
    raw_record = {
        "id": "pref_test_invalid",
        "user_id": "test_user_id",
        "travel_experience_priorities": ["Nature", "Food", "Hidden gems"],
    }
    unpacked = unpack_preferences_record(raw_record, "test_user_id")
    # Only "Hidden gems" is a valid priority option
    assert unpacked["travel_experience_priorities"] == ["Hidden gems"]

def test_budget_engine_trade_offs_with_preferences():
    # Trip budget is 5,000 for 5 days and 2 travelers = 500/person/day
    breakdown = BudgetEngine.evaluate_itinerary_costs(
        total_budget=5000.0,
        transport_cost=1000.0,
        accommodation_cost=2000.0,
        food_cost=1000.0,
        activity_cost=800.0,
        traveler_count=2,
        duration_days=5,
        user_preferences={
            "preferred_daily_budget": "Comfortable",
            "travel_experience_priorities": ["Hidden gems"]
        }
    )
    # Suggestions should detect that Comfortable target exceeds 500/person/day
    suggestion_texts = " ".join(breakdown.cost_saving_suggestions)
    assert "Comfortable" in suggestion_texts or "target" in suggestion_texts

def test_gemini_fallback_adapts_to_smart_preferences():
    # Verify fallback synthesis uses user's smart preferences
    travelers = [{"display_name": "Alice", "interests": ["Nature"], "food_preferences": ["Veg"]}]
    itinerary = GeminiTravelService._generate_grounded_fallback(
        destination="Munnar",
        start_date="2026-11-01",
        duration_days=2,
        budget=15000.0,
        travelers=travelers,
        user_preferences={
            "preferred_daily_budget": "Moderate",
            "preferred_transportation": ["Rental car", "Walking"],
            "accommodation_style": "Homestay",
            "travel_experience_priorities": ["Nature and wildlife", "Photography spots"]
        }
    )
    assert itinerary is not None
    assert any("homestay" in r.lower() for r in itinerary.accommodation_recommendations)
    assert any("rental" in r.lower() or "walk" in r.lower() for r in itinerary.transportation_recommendations)
    assert "Nature and wildlife" in itinerary.trip_summary
