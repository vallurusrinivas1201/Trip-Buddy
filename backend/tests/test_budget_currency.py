import pytest
from app.services.budget_engine import BudgetEngine, format_inr

def test_format_inr_whole_and_fractional():
    # Whole amounts
    assert format_inr(120000) == "₹1,20,000"
    assert format_inr(42000) == "₹42,000"
    assert format_inr(0) == "₹0"
    assert format_inr(0.0) == "₹0"

    # Fractional amounts
    assert format_inr(1400.5) == "₹1,400.50"
    assert format_inr(84400.5) == "₹84,400.50"
    assert format_inr(35599.5) == "₹35,599.50"
    assert format_inr(35600.0) == "₹35,600"

    # Large amounts (Crores)
    assert format_inr(10000000) == "₹1,00,00,000"

    # Negative and invalid
    assert format_inr(-500.5) == "-₹500.50"
    assert format_inr(None) == "₹0"
    assert format_inr(float("nan")) == "₹0"

def test_budget_engine_fractional_precision_no_contradiction():
    """Verify that fractional amounts in budget engine match warning strings without rounding contradiction."""
    # Target: 120,000, Total Estimated: 84,400.50 -> Remaining: 35,599.50
    breakdown = BudgetEngine.evaluate_itinerary_costs(
        total_budget=120000.0,
        transport_cost=26400.0,
        accommodation_cost=42000.0,
        food_cost=14600.0,
        activity_cost=1400.5,
        traveler_count=2,
        duration_days=5
    )

    assert breakdown.total_estimated == 84400.5
    assert breakdown.remaining_balance == 35599.5
    assert not breakdown.is_over_budget

    # The suggestion string must say ₹35,599.50 and NOT round to ₹35,600
    suggestion = breakdown.cost_saving_suggestions[0]
    assert "₹35,599.50" in suggestion
    assert "₹35,600" not in suggestion
