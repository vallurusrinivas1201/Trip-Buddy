from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from datetime import date, datetime

class ActivityItem(BaseModel):
    time_slot: str  # 'Morning', 'Afternoon', 'Evening', 'Night'
    activity: str
    location: str
    estimated_cost: float = 0.0
    notes: Optional[str] = ""
    is_budget_friendly: Optional[bool] = False
    duration_hours: Optional[str] = None  # e.g. "1.5 - 2 hrs"
    opening_hours: Optional[str] = None  # e.g. "9:00 AM - 6:00 PM (Check locally)"
    travel_time_from_previous: Optional[str] = None  # e.g. "15 mins via metro / taxi"
    booking_required: Optional[bool] = False
    booking_advice: Optional[str] = None  # e.g. "Advance booking recommended"
    accessibility_notes: Optional[str] = None

class MealItem(BaseModel):
    meal_type: str  # 'Breakfast', 'Lunch', 'Dinner'
    suggestion: str
    cuisine_type: str = "Local"
    is_vegetarian: bool = False
    estimated_cost: float = 0.0
    suitable_for: Optional[str] = None  # e.g. "Suitable for Alex — Vegetarian" or "Suitable for all travelers"
    dietary_tags: List[str] = []
    notes: Optional[str] = ""
    restaurant_name: Optional[str] = None
    location: Optional[str] = None
    address: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None

class DayPlan(BaseModel):
    day_number: int
    date: str
    title: str
    theme: Optional[str] = ""
    activities: List[ActivityItem] = []
    meals: List[MealItem] = []
    daily_estimated_cost: float = 0.0
    practical_tips: Optional[str] = ""

class BudgetBreakdown(BaseModel):
    transportation: float = 0.0
    accommodation: float = 0.0
    food: float = 0.0
    activities: float = 0.0
    buffer: float = 0.0
    total_estimated: float = 0.0
    total_budget: float = 0.0
    remaining_balance: float = 0.0
    is_over_budget: bool = False
    cost_saving_suggestions: List[str] = []

class ItineraryContent(BaseModel):
    trip_summary: str
    destination: str
    duration_days: int
    traveler_count: int
    accommodation_recommendations: List[str] = []
    transportation_recommendations: List[str] = []
    days: List[DayPlan] = []
    budget_breakdown: BudgetBreakdown
    retrieved_sources: List[Dict[str, Any]] = []

class ItineraryResponse(BaseModel):
    id: str
    trip_id: str
    version: int
    summary: str
    budget_estimate: Dict[str, Any]
    structured_content: Dict[str, Any]
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

class ItineraryModifyRequest(BaseModel):
    instruction: str = Field(..., min_length=2, max_length=1000)
