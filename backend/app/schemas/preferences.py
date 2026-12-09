from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime

class PreferencesBase(BaseModel):
    travel_style: str = "Comfort" # 'Budget', 'Comfort', 'Luxury'
    interests: List[str] = []
    food_preferences: List[str] = [] # 'Vegetarian', 'Non-vegetarian', 'Vegan', 'Local Food', etc.
    pace: str = "Balanced" # 'Relaxed', 'Balanced', 'Packed'
    accommodation_preferences: str = "Mid-range Hotel"
    activity_preferences: List[str] = []
    budget_preference: str = "Moderate"
    accessibility_requirements: Optional[str] = ""
    
    # 4 Smart Travel Preferences:
    preferred_daily_budget: Optional[str] = "Moderate" # 'Budget-friendly', 'Moderate', 'Comfortable', 'Premium', 'Custom'
    custom_daily_budget: Optional[float] = None
    preferred_transportation: Optional[List[str]] = Field(default_factory=list) # e.g. ['Public transport', 'Walking'] or ['No preference']
    accommodation_style: Optional[str] = "No preference" # 'Budget hotel', 'Homestay', 'Hostel', 'Resort', 'Luxury hotel', 'No preference'
    travel_experience_priorities: Optional[List[str]] = Field(default_factory=list) # Up to 2 choices

class PreferencesCreate(PreferencesBase):
    pass

class PreferencesUpdate(BaseModel):
    travel_style: Optional[str] = None
    interests: Optional[List[str]] = None
    food_preferences: Optional[List[str]] = None
    pace: Optional[str] = None
    accommodation_preferences: Optional[str] = None
    activity_preferences: Optional[List[str]] = None
    budget_preference: Optional[str] = None
    accessibility_requirements: Optional[str] = None
    preferred_daily_budget: Optional[str] = None
    custom_daily_budget: Optional[float] = None
    preferred_transportation: Optional[List[str]] = None
    accommodation_style: Optional[str] = None
    travel_experience_priorities: Optional[List[str]] = None

class PreferencesResponse(PreferencesBase):
    id: str
    user_id: str
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
