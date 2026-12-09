import math
from typing import Dict, Any, List, Optional
from app.schemas.itinerary import BudgetBreakdown, DayPlan

def format_inr(amount: Optional[float]) -> str:
    """
    Format currency in Indian numbering system (Lakhs, Crores) with appropriate decimals.
    - Whole numbers: ₹1,20,000, ₹42,000, ₹0
    - Fractional numbers: ₹1,400.50, ₹35,599.50 (2 decimal places)
    - Safely handles None, NaN, and Inf by returning '₹0'.
    - Handles negative amounts with a leading minus: -₹500.50.
    """
    if amount is None:
        return "₹0"
    try:
        val = float(amount)
        if math.isnan(val) or math.isinf(val):
            return "₹0"
    except (ValueError, TypeError):
        return "₹0"

    is_negative = val < 0
    abs_val = abs(val)
    has_fraction = round(abs_val % 1, 4) != 0

    if has_fraction:
        int_part = int(abs_val)
        dec_part = f"{abs_val - int_part:.2f}"[1:]
    else:
        int_part = int(round(abs_val))
        dec_part = ""

    s = str(int_part)
    if len(s) <= 3:
        formatted_int = s
    else:
        last3 = s[-3:]
        rest = s[:-3]
        groups = []
        while len(rest) > 2:
            groups.insert(0, rest[-2:])
            rest = rest[:-2]
        if rest:
            groups.insert(0, rest)
        formatted_int = ",".join(groups) + "," + last3

    res = f"₹{formatted_int}{dec_part}"
    return f"-{res}" if is_negative else res

class BudgetEngine:
    """
    Dedicated engine for calculating, validating, and optimizing travel budgets.
    Maintains currency consistency (INR), calculates per-person allocations,
    and ensures mathematical consistency across category totals and estimated totals.
    """

    DEFAULT_ALLOCATION_WEIGHTS = {
        "transportation": 0.25,
        "accommodation": 0.35,
        "food": 0.20,
        "activities": 0.15,
        "buffer": 0.05,
    }

    @classmethod
    def calculate_balanced_budget(
        cls, 
        total_budget: float, 
        duration_days: int, 
        traveler_count: int,
        travel_style: str = "Comfort"
    ) -> BudgetBreakdown:
        """
        Calculates suggested budget breakdown across categories based on travel style.
        Total estimated strictly equals the sum of all categories.
        """
        total_budget = max(1000.0, float(total_budget))
        traveler_count = max(1, int(traveler_count))
        duration_days = max(1, int(duration_days))

        # Adjust weights based on style
        weights = cls.DEFAULT_ALLOCATION_WEIGHTS.copy()
        if travel_style.lower() == "budget":
            weights["accommodation"] = 0.25
            weights["transportation"] = 0.25
            weights["food"] = 0.25
            weights["activities"] = 0.25
            weights["buffer"] = 0.0
        elif travel_style.lower() == "luxury":
            weights["accommodation"] = 0.45
            weights["transportation"] = 0.25
            weights["food"] = 0.15
            weights["activities"] = 0.15
            weights["buffer"] = 0.0

        transport = round(total_budget * weights["transportation"], 2)
        accommodation = round(total_budget * weights["accommodation"], 2)
        food = round(total_budget * weights["food"], 2)
        activities = round(total_budget * weights["activities"], 2)
        buffer = round(total_budget * weights.get("buffer", 0.0), 2)

        # Ensure exact balance: total_estimated = sum of all categories
        total_est = round(transport + accommodation + food + activities + buffer, 2)
        remaining = round(total_budget - total_est, 2)

        return BudgetBreakdown(
            transportation=transport,
            accommodation=accommodation,
            food=food,
            activities=activities,
            buffer=buffer,
            total_estimated=total_est,
            total_budget=round(total_budget, 2),
            remaining_balance=remaining,
            is_over_budget=total_est > total_budget,
            cost_saving_suggestions=[]
        )

    @classmethod
    def evaluate_itinerary_costs(
        cls,
        total_budget: float,
        transport_cost: float,
        accommodation_cost: float,
        food_cost: float,
        activity_cost: float,
        traveler_count: int = 1,
        duration_days: int = 1,
        buffer: float = 0.0,
        user_preferences: Optional[Dict[str, Any]] = None
    ) -> BudgetBreakdown:
        """
        Evaluates actual estimated costs generated in itinerary against user's budget.
        Total estimated strictly equals the sum of defined categories.
        """
        total_budget = max(0.0, round(float(total_budget), 2))
        transport_cost = max(0.0, round(float(transport_cost), 2))
        accommodation_cost = max(0.0, round(float(accommodation_cost), 2))
        food_cost = max(0.0, round(float(food_cost), 2))
        activity_cost = max(0.0, round(float(activity_cost), 2))
        buffer = max(0.0, round(float(buffer), 2))

        # Total estimated cost strictly equals the sum of categories
        total_estimated = round(transport_cost + accommodation_cost + food_cost + activity_cost + buffer, 2)
        remaining = round(total_budget - total_estimated, 2)
        is_over = total_estimated > total_budget

        suggestions: List[str] = []
        if is_over:
            shortfall = abs(remaining)
            suggestions.append(f"Itinerary is currently {format_inr(shortfall)} over target budget.")
            if accommodation_cost > (total_budget * 0.40):
                suggestions.append("Switch from high-end hotels to top-rated boutique homestays (saves ~25-30%).")
            if transport_cost > (total_budget * 0.30):
                suggestions.append("Opt for local metro or pre-booked point-to-point transit instead of full-day private chauffeurs.")
            if activity_cost > (total_budget * 0.25):
                suggestions.append("Swap commercial excursions with self-guided heritage trails and scenic viewpoints.")
        else:
            suggestions.append(f"Itinerary is within budget, with {format_inr(remaining)} remaining.")

        # Check for trade-offs between preferred daily budget and total trip budget
        if user_preferences:
            daily_pref = user_preferences.get("preferred_daily_budget")
            custom_daily = user_preferences.get("custom_daily_budget")
            total_person_days = max(duration_days, 1) * max(traveler_count, 1)
            allowed_daily_per_person = total_budget / total_person_days if total_person_days > 0 else total_budget

            if daily_pref == "Custom" and custom_daily and custom_daily > 0:
                if custom_daily > (allowed_daily_per_person * 1.3):
                    suggestions.append(
                        f"Target daily budget ({format_inr(custom_daily)}/person/day) exceeds total trip budget capacity (~{format_inr(allowed_daily_per_person)}/person/day). We balanced activity costs to avoid group overspending."
                    )
            elif daily_pref in ["Comfortable", "Premium"] and allowed_daily_per_person < 2500:
                suggestions.append(
                    f"Trip budget allows ~{format_inr(allowed_daily_per_person)}/person/day, which is lower than your '{daily_pref}' target. We optimized with high-value local stays and smart transit to protect your key experience priorities."
                )

        return BudgetBreakdown(
            transportation=transport_cost,
            accommodation=accommodation_cost,
            food=food_cost,
            activities=activity_cost,
            buffer=buffer,
            total_estimated=total_estimated,
            total_budget=total_budget,
            remaining_balance=remaining,
            is_over_budget=is_over,
            cost_saving_suggestions=suggestions
        )

    @classmethod
    def recalculate_from_days(
        cls,
        days: List[DayPlan],
        total_budget: float,
        accommodation_cost: Optional[float] = None,
        transport_cost: Optional[float] = None,
        traveler_count: int = 1,
        duration_days: Optional[int] = None,
        buffer: float = 0.0,
        user_preferences: Optional[Dict[str, Any]] = None
    ) -> BudgetBreakdown:
        """
        Recalculates actual budget categories from day-by-day activities and meals.
        Ensures exact synchronization between schedule items and budget engine summary.
        """
        computed_duration = duration_days or len(days) or 1
        
        # Calculate actual activities cost from all days
        actual_activity_cost = round(
            sum(max(0.0, float(a.estimated_cost)) for d in days for a in d.activities), 2
        )
        
        # Calculate actual food cost from all days
        actual_food_cost = round(
            sum(max(0.0, float(m.estimated_cost)) for d in days for m in d.meals), 2
        )

        # Accommodation: default to proportional duration share if not specified
        if accommodation_cost is None or accommodation_cost <= 0:
            per_night_budget = (total_budget * 0.35) / max(computed_duration, 1)
            accommodation_cost = round(per_night_budget * max(computed_duration, 1), 2)
        else:
            accommodation_cost = round(float(accommodation_cost), 2)

        # Transport: default to 25% of total budget if not specified
        if transport_cost is None or transport_cost <= 0:
            transport_cost = round(total_budget * 0.25, 2)
        else:
            transport_cost = round(float(transport_cost), 2)

        return cls.evaluate_itinerary_costs(
            total_budget=total_budget,
            transport_cost=transport_cost,
            accommodation_cost=accommodation_cost,
            food_cost=actual_food_cost,
            activity_cost=actual_activity_cost,
            traveler_count=traveler_count,
            duration_days=computed_duration,
            buffer=buffer,
            user_preferences=user_preferences
        )
