import pytest
from datetime import datetime, timedelta
from app.services.gemini_service import GeminiTravelService, WORD_TO_NUM
from app.services.budget_engine import BudgetEngine
from app.schemas.itinerary import (
    ItineraryContent, DayPlan, ActivityItem, MealItem, BudgetBreakdown
)

def test_parse_target_duration():
    """Verify natural language duration parsing handles digits and words across various phrasing."""
    test_cases = [
        ("Make my five-day Dubai trip a three-day trip and keep it under my budget", 3),
        ("I need the plan for three days", 3),
        ("Change to 3 days", 3),
        ("reduce this trip to 3 days", 3),
        ("Change my five-day trip to three days.", 3),
        ("Extend the trip to 5 days", 5),
        ("plan for seven days", 7),
        ("make it 4 days", 4),
        ("Turn this 7 day plan into a 4-day plan", 4),
        ("Can you shorten to two days please", 2),
        ("Change the duration to 6 days", 6),
        ("give me an eight-day trip plan", 8),
    ]

    for phrase, expected in test_cases:
        actual = GeminiTravelService.parse_target_duration(phrase)
        assert actual == expected, f"Failed for '{phrase}': expected {expected}, got {actual}"


def test_dietary_compatibility_matching():
    """Verify individual traveler dietary preferences are reflected in meal badges."""
    travelers = [
        {"display_name": "Alex", "food_preferences": ["Vegetarian", "South Indian"]},
        {"display_name": "Jordan", "food_preferences": ["Non-vegetarian", "Seafood"]}
    ]

    veg_meal = MealItem(
        meal_type="Lunch",
        suggestion="Traditional Kerala Sadya",
        cuisine_type="Traditional",
        is_vegetarian=True,
        estimated_cost=250.0
    )

    non_veg_meal = MealItem(
        meal_type="Dinner",
        suggestion="Malabar Coastal Karimeen Fish Curry",
        cuisine_type="Coastal",
        is_vegetarian=False,
        estimated_cost=350.0
    )

    matched_veg = GeminiTravelService.match_traveler_dietary_compatibility(veg_meal, travelers)
    assert "Alex" in (matched_veg.suitable_for or "")
    assert "Vegetarian" in (matched_veg.suitable_for or "")
    assert "Vegetarian" in matched_veg.dietary_tags

    matched_non_veg = GeminiTravelService.match_traveler_dietary_compatibility(non_veg_meal, travelers)
    assert "Jordan" in (matched_non_veg.suitable_for or "")
    assert "Non-vegetarian" in (matched_non_veg.suitable_for or "")


def test_itinerary_duration_reduction_5_to_3_days():
    """Verify modifying a 5-day trip to 3 days slices days, updates dates, and recalculates budget."""
    start_date = "2026-12-15"
    start_dt = datetime.fromisoformat(start_date)
    total_budget = 120000.0

    # Create 5-day initial itinerary
    initial_days = []
    for i in range(1, 6):
        d_date = (start_dt + timedelta(days=i - 1)).strftime("%Y-%m-%d")
        initial_days.append(DayPlan(
            day_number=i,
            date=d_date,
            title=f"Day {i} Exploration",
            theme="Scenic",
            activities=[
                ActivityItem(
                    time_slot="Morning",
                    activity=f"Activity {i}A",
                    location="Dubai",
                    estimated_cost=400.0,
                    duration_hours="2 hrs",
                    opening_hours="9 AM - 5 PM"
                ),
                ActivityItem(
                    time_slot="Evening",
                    activity=f"Activity {i}B",
                    location="Dubai",
                    estimated_cost=600.0,
                    duration_hours="2.5 hrs",
                    opening_hours="5 PM - 9 PM"
                )
            ],
            meals=[
                MealItem(meal_type="Lunch", suggestion=f"Lunch {i}", estimated_cost=300.0, is_vegetarian=True),
                MealItem(meal_type="Dinner", suggestion=f"Dinner {i}", estimated_cost=500.0, is_vegetarian=False)
            ],
            daily_estimated_cost=1800.0
        ))

    initial_content = ItineraryContent(
        trip_summary="Initial 5-day Dubai trip",
        destination="Dubai",
        duration_days=5,
        traveler_count=2,
        days=initial_days,
        budget_breakdown=BudgetEngine.recalculate_from_days(
            days=initial_days,
            total_budget=total_budget,
            duration_days=5,
            traveler_count=2
        )
    )

    assert len(initial_content.days) == 5

    # Apply conversational instruction to reduce to 3 days
    instruction = "Make my five-day Dubai trip a three-day trip and keep it under my budget"
    modified = GeminiTravelService.modify_itinerary(
        existing=initial_content,
        instruction=instruction,
        total_budget=total_budget
    )

    assert modified.duration_days == 3
    assert len(modified.days) == 3
    assert [d.day_number for d in modified.days] == [1, 2, 3]
    assert modified.days[0].date == "2026-12-15"
    assert modified.days[1].date == "2026-12-16"
    assert modified.days[2].date == "2026-12-17"

    # Budget balance check: total_estimated == sum of all categories
    bb = modified.budget_breakdown
    assert bb.total_estimated == round(bb.transportation + bb.accommodation + bb.food + bb.activities + bb.buffer, 2)
    assert bb.total_estimated <= total_budget


def test_budget_optimization_guarantees_target():
    """Verify optimize_budget brings over-budget itinerary strictly within target budget."""
    target_budget = 100000.0
    start_dt = datetime(2026, 12, 15)

    over_budget_days = []
    for i in range(1, 4):
        d_date = (start_dt + timedelta(days=i - 1)).strftime("%Y-%m-%d")
        over_budget_days.append(DayPlan(
            day_number=i,
            date=d_date,
            title=f"Day {i}",
            activities=[
                ActivityItem(time_slot="Morning", activity="Helicopter Tour", location="Dubai", estimated_cost=15000.0),
                ActivityItem(time_slot="Evening", activity="VIP Yacht Party", location="Dubai", estimated_cost=20000.0)
            ],
            meals=[
                MealItem(meal_type="Lunch", suggestion="5-Star Gourmet Lunch", estimated_cost=4000.0),
                MealItem(meal_type="Dinner", suggestion="Michelin Star Dinner", estimated_cost=8000.0)
            ],
            daily_estimated_cost=47000.0
        ))

    over_budget_content = ItineraryContent(
        trip_summary="Costly Luxury Itinerary",
        destination="Dubai",
        duration_days=3,
        traveler_count=2,
        days=over_budget_days,
        budget_breakdown=BudgetEngine.recalculate_from_days(
            days=over_budget_days,
            total_budget=target_budget,
            accommodation_cost=50000.0,
            transport_cost=30000.0,
            traveler_count=2,
            duration_days=3
        )
    )

    assert over_budget_content.budget_breakdown.is_over_budget is True
    assert over_budget_content.budget_breakdown.total_estimated > target_budget

    # Optimize budget
    optimized = GeminiTravelService.optimize_budget(
        existing=over_budget_content,
        total_budget=target_budget
    )

    bb = optimized.budget_breakdown
    assert bb.is_over_budget is False
    assert bb.total_estimated <= target_budget
    assert bb.remaining_balance >= 0.0
    # Sum of categories strictly equals total_estimated
    assert bb.total_estimated == round(bb.transportation + bb.accommodation + bb.food + bb.activities + bb.buffer, 2)
    assert len(bb.cost_saving_suggestions) >= 2


def test_conversational_budget_reduction_and_category_synchronization():
    """
    Verify 'Reduce my budget and suggest cheaper activities' reduces activities,
    stay, and transport costs, and ensures day schedule items match the Budget Engine.
    """
    target_budget = 120000.0
    start_dt = datetime(2026, 12, 15)

    initial_days = []
    for i in range(1, 4):
        d_date = (start_dt + timedelta(days=i - 1)).strftime("%Y-%m-%d")
        initial_days.append(DayPlan(
            day_number=i,
            date=d_date,
            title=f"Day {i}",
            activities=[
                ActivityItem(time_slot="Morning", activity=f"Premium Tour {i}", location="Dubai", estimated_cost=800.0),
                ActivityItem(time_slot="Evening", activity=f"Evening Cruise {i}", location="Dubai", estimated_cost=1200.0)
            ],
            meals=[
                MealItem(meal_type="Lunch", suggestion=f"Lunch {i}", estimated_cost=400.0),
                MealItem(meal_type="Dinner", suggestion=f"Dinner {i}", estimated_cost=600.0)
            ],
            daily_estimated_cost=3000.0
        ))

    initial_content = ItineraryContent(
        trip_summary="Initial 3-day Dubai trip",
        destination="Dubai",
        duration_days=3,
        traveler_count=2,
        days=initial_days,
        budget_breakdown=BudgetEngine.recalculate_from_days(
            days=initial_days,
            total_budget=target_budget,
            accommodation_cost=42000.0,
            transport_cost=26400.0,
            duration_days=3,
            traveler_count=2
        )
    )

    initial_bb = initial_content.budget_breakdown
    assert initial_bb.accommodation == 42000.0
    assert initial_bb.transportation == 26400.0
    assert initial_bb.activities == 6000.0
    assert initial_bb.food == 3000.0

    # User submits conversational request: "Reduce my budget and suggest cheaper activities"
    modified = GeminiTravelService.modify_itinerary(
        existing=initial_content,
        instruction="Reduce my budget and suggest cheaper activities",
        total_budget=target_budget
    )

    mod_bb = modified.budget_breakdown

    # 1. Activities must be reduced
    assert mod_bb.activities < initial_bb.activities, f"Activities should be reduced: {mod_bb.activities} vs {initial_bb.activities}"

    # 2. Stay and Transport should also reflect budget optimization
    assert mod_bb.accommodation <= initial_bb.accommodation
    assert mod_bb.transportation <= initial_bb.transportation

    # 3. Total estimated must be lower and remaining balance higher
    assert mod_bb.total_estimated < initial_bb.total_estimated
    assert mod_bb.remaining_balance > initial_bb.remaining_balance

    # 4. Mathematical consistency: schedule items MUST strictly equal category sums
    actual_acts_sum = round(sum(a.estimated_cost for d in modified.days for a in d.activities), 2)
    actual_food_sum = round(sum(m.estimated_cost for d in modified.days for m in d.meals), 2)
    assert mod_bb.activities == actual_acts_sum
    assert mod_bb.food == actual_food_sum

    # 5. Total estimated equals sum of categories
    expected_total = round(mod_bb.transportation + mod_bb.accommodation + mod_bb.food + mod_bb.activities + mod_bb.buffer, 2)
    assert mod_bb.total_estimated == expected_total
    assert round(target_budget - mod_bb.total_estimated, 2) == mod_bb.remaining_balance


def test_conversational_dining_budget_cut():
    """
    Verify specific dining reduction requests ('Cut dining expenses' / 'reduce the food cost')
    lower meal costs without corrupting other categories.
    """
    target_budget = 100000.0
    start_dt = datetime(2026, 12, 15)

    days = []
    for i in range(1, 4):
        d_date = (start_dt + timedelta(days=i - 1)).strftime("%Y-%m-%d")
        days.append(DayPlan(
            day_number=i,
            date=d_date,
            title=f"Day {i}",
            activities=[
                ActivityItem(time_slot="Morning", activity="City Walk", location="Dubai", estimated_cost=100.0)
            ],
            meals=[
                MealItem(meal_type="Lunch", suggestion="Upscale Lunch", estimated_cost=600.0),
                MealItem(meal_type="Dinner", suggestion="Fine Dining", estimated_cost=1200.0)
            ],
            daily_estimated_cost=1900.0
        ))

    content = ItineraryContent(
        trip_summary="3-day trip",
        destination="Dubai",
        duration_days=3,
        traveler_count=2,
        days=days,
        budget_breakdown=BudgetEngine.recalculate_from_days(
            days=days,
            total_budget=target_budget,
            accommodation_cost=30000.0,
            transport_cost=20000.0,
            duration_days=3,
            traveler_count=2
        )
    )

    initial_food = content.budget_breakdown.food
    assert initial_food == 5400.0

    # User asks to cut dining expenses
    modified = GeminiTravelService.modify_itinerary(
        existing=content,
        instruction="Cut dining expenses and suggest cheaper local food",
        total_budget=target_budget
    )

    mod_bb = modified.budget_breakdown
    assert mod_bb.food < initial_food, f"Food cost should be reduced from {initial_food}, got {mod_bb.food}"
    
    # Exact synchronization
    actual_food_sum = round(sum(m.estimated_cost for d in modified.days for m in d.meals), 2)
    assert mod_bb.food == actual_food_sum
    assert mod_bb.total_estimated == round(mod_bb.transportation + mod_bb.accommodation + mod_bb.food + mod_bb.activities + mod_bb.buffer, 2)

