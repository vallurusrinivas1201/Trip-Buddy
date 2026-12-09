from pydantic import BaseModel, Field, model_validator
from typing import List, Optional
from datetime import date, datetime
from decimal import Decimal

class TravelerBase(BaseModel):
    display_name: str = Field(..., min_length=1, max_length=100)
    age_group: str = "Adult" # 'Adult', 'Child', 'Senior'
    interests: List[str] = []
    food_preferences: List[str] = []
    activity_preferences: List[str] = []
    travel_style: str = "Comfort"
    special_requirements: Optional[str] = ""

class TravelerCreate(TravelerBase):
    pass

class TravelerResponse(TravelerBase):
    id: str
    trip_id: str
    created_at: Optional[datetime] = None

class TripBase(BaseModel):
    destination: str = Field(..., min_length=2, max_length=150)
    starting_point: Optional[str] = Field(default="", max_length=150)
    start_date: date
    end_date: date
    budget: float = Field(..., ge=0)
    currency: str = "INR"
    travel_style: Optional[str] = "Comfort"
    preferred_transportation: Optional[str] = Field(default="", max_length=100)
    status: Optional[str] = "planning"

    @model_validator(mode="after")
    def validate_dates(self):
        if self.end_date < self.start_date:
            raise ValueError("End date cannot be earlier than start date")
        return self

class TripCreate(TripBase):
    travelers: Optional[List[TravelerCreate]] = []

class TripUpdate(BaseModel):
    destination: Optional[str] = None
    starting_point: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    budget: Optional[float] = Field(default=None, ge=0)
    currency: Optional[str] = None
    travel_style: Optional[str] = None
    preferred_transportation: Optional[str] = None
    status: Optional[str] = None

class TripResponse(TripBase):
    id: str
    user_id: str
    duration_days: int
    has_itinerary: Optional[bool] = False
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

class TripWithDetailsResponse(TripResponse):
    travelers: List[TravelerResponse] = []
    latest_itinerary: Optional[dict] = None
