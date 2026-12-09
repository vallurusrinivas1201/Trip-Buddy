from app.services.budget_engine import BudgetEngine

def test_balanced_budget_calculation():
    # 5 days, 2 travelers, ₹30,000 budget
    breakdown = BudgetEngine.calculate_balanced_budget(
        total_budget=30000.0,
        duration_days=5,
        traveler_count=2,
        travel_style="Comfort"
    )

    assert breakdown.total_budget == 30000.0
    assert breakdown.transportation == 7500.0 # 25%
    assert breakdown.accommodation == 10500.0 # 35%
    assert breakdown.food == 6000.0 # 20%
    assert breakdown.activities == 4500.0 # 15%
    assert breakdown.buffer == 1500.0 # 5%
    assert breakdown.is_over_budget is False
    assert breakdown.remaining_balance >= 0

def test_over_budget_detection_and_savings_suggestions():
    # User budget ₹25,000 but actual costs ₹32,000
    breakdown = BudgetEngine.evaluate_itinerary_costs(
        total_budget=25000.0,
        transport_cost=8000.0,
        accommodation_cost=14000.0, # expensive
        food_cost=5000.0,
        activity_cost=5000.0,
        traveler_count=2
    )

    assert breakdown.is_over_budget is True
    assert breakdown.total_estimated > 25000.0
    assert len(breakdown.cost_saving_suggestions) > 0
    # Should flag accommodation savings
    assert any("homestays" in s.lower() for s in breakdown.cost_saving_suggestions)
