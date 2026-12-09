import pytest
from datetime import datetime, timedelta
from app.api.routes_companion import extract_clean_response_text, calculate_trip_lifecycle
from app.schemas.companion import CompanionQueryRequest, CompanionResponse

def test_extract_clean_response_text_unwraps_raw_json():
    # 1. Direct JSON response string
    raw_json = '{"response":"Welcome to Hyderabad! Today you\'ll start by checking into your hotel..."}'
    clean = extract_clean_response_text(raw_json)
    assert clean == "Welcome to Hyderabad! Today you'll start by checking into your hotel..."
    assert not clean.startswith("{")
    assert not clean.endswith("}")

    # 2. JSON with answer or message key
    raw_answer = '{"answer": "A luxury trip to Hyderabad typically features upscale heritage stays."}'
    clean_answer = extract_clean_response_text(raw_answer)
    assert clean_answer == "A luxury trip to Hyderabad typically features upscale heritage stays."

    # 3. JSON wrapped in code fences
    raw_fence = '```json\n{"response": "Plan comparison between budget and luxury options."}\n```'
    clean_fence = extract_clean_response_text(raw_fence)
    assert clean_fence == "Plan comparison between budget and luxury options."

    # 4. Plain conversational text passes through intact
    plain = "Here is your plan for the day with visits to Charminar and Golconda Fort."
    assert extract_clean_response_text(plain) == plain

    # 5. Empty or None string
    assert extract_clean_response_text("") == ""
    assert extract_clean_response_text(None) == ""


def test_calculate_trip_lifecycle():
    today = datetime.now().date()
    
    # 1. Upcoming trip
    future_start = (today + timedelta(days=14)).isoformat()
    future_end = (today + timedelta(days=19)).isoformat()
    upcoming_trip = {
        "start_date": future_start,
        "end_date": future_end,
        "duration_days": 5
    }
    lifecycle, day_num, offset = calculate_trip_lifecycle(upcoming_trip)
    assert lifecycle == "upcoming"
    assert day_num == 1
    assert offset == 14

    # 2. Ongoing trip
    ongoing_start = (today - timedelta(days=2)).isoformat()
    ongoing_end = (today + timedelta(days=2)).isoformat()
    ongoing_trip = {
        "start_date": ongoing_start,
        "end_date": ongoing_end,
        "duration_days": 5
    }
    lifecycle, day_num, offset = calculate_trip_lifecycle(ongoing_trip)
    assert lifecycle == "ongoing"
    assert day_num == 3  # Day 3 of 5
    assert offset == 0

    # 3. Completed trip
    past_start = (today - timedelta(days=30)).isoformat()
    past_end = (today - timedelta(days=25)).isoformat()
    past_trip = {
        "start_date": past_start,
        "end_date": past_end,
        "duration_days": 5
    }
    lifecycle, day_num, offset = calculate_trip_lifecycle(past_trip)
    assert lifecycle == "completed"
    assert day_num == 5
    assert offset == 25


def test_companion_query_request_aliases_prevent_422():
    # Valid with 'query'
    req1 = CompanionQueryRequest(query="What is today's plan?")
    assert req1.query == "What is today's plan?"

    # Valid with 'instruction' (preventing 422 if called with instruction alias)
    req2 = CompanionQueryRequest(instruction="Compare budget and premium plans")
    assert req2.query == "Compare budget and premium plans"

    # Valid with 'message'
    req3 = CompanionQueryRequest(message="Suggest a nearby cafe")
    assert req3.query == "Suggest a nearby cafe"

    # Empty raises ValueError
    with pytest.raises(ValueError):
        CompanionQueryRequest()


def test_companion_response_schema():
    resp = CompanionResponse(
        response="Here is your comparison table:\n\n| Feature | Option A | Option B |\n|---|---|---|\n| Stay | Hostel | Hotel |",
        trip_id="trip-123",
        current_day=1,
        trip_lifecycle="upcoming",
        active_destination="Dubai",
        suggestions=["Make it cheaper", "What about transit?"]
    )
    assert resp.trip_lifecycle == "upcoming"
    assert resp.active_destination == "Dubai"
    assert "| Feature | Option A | Option B |" in resp.response
    assert len(resp.suggestions) == 2
