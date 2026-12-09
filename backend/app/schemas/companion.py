from pydantic import BaseModel, Field, model_validator
from typing import List, Optional, Dict, Any
from datetime import datetime

class CompanionHistoryItem(BaseModel):
    role: str
    content: str

class CompanionQueryRequest(BaseModel):
    query: Optional[str] = None
    instruction: Optional[str] = None
    message: Optional[str] = None
    current_day: Optional[int] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    history: Optional[List[CompanionHistoryItem]] = None

    @model_validator(mode="after")
    def resolve_query(self):
        text = self.query or self.instruction or self.message or ""
        if not text.strip():
            raise ValueError("Query text cannot be empty.")
        self.query = text.strip()
        return self

class CompanionResponse(BaseModel):
    response: str
    trip_id: str
    current_day: Optional[int] = None
    trip_lifecycle: Optional[str] = None
    active_destination: Optional[str] = None
    suggestions: List[str] = []
    sources: List[Dict[str, Any]] = []
    created_at: datetime = Field(default_factory=datetime.utcnow)

class StorySlide(BaseModel):
    day_number: int
    title: str
    location: str
    caption: str
    image_url: str
    highlights: List[str] = []

class StoryResponse(BaseModel):
    id: str
    trip_id: str
    narration_text: str
    audio_reference: Optional[str] = None
    slides: List[StorySlide] = []
    created_at: Optional[datetime] = None

class StoryCreateRequest(BaseModel):
    include_audio: bool = True
