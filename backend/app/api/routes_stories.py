from fastapi import APIRouter, Depends, status
from uuid import uuid4
from typing import List, Dict
from app.api.deps import get_current_user, verify_trip_ownership
from app.schemas.auth import UserClaims
from app.schemas.companion import StoryResponse, StorySlide, StoryCreateRequest
from app.database.supabase_client import get_supabase_admin_client
from app.core.config import settings
from app.core.logging import logger

router = APIRouter(prefix="/trips/{trip_id}/stories", tags=["Travel Stories"])

# Centralized deployment-safe destination images mapped to local static assets
DESTINATION_IMAGES: Dict[str, List[str]] = {
    "hyderabad": [
        "/images/travel/hyderabad.jpg"
    ],
    "dubai": [
        "/images/travel/dubai.jpg"
    ],
    "kerala": [
        "/images/travel/kerala.jpg"
    ],
    "goa": [
        "/images/travel/goa.jpg"
    ],
    "mumbai": [
        "/images/travel/mumbai.jpg"
    ],
    "delhi": [
        "/images/travel/delhi.jpg"
    ],
    "manali": [
        "/images/travel/manali.jpg"
    ],
    "rajasthan": [
        "/images/travel/rajasthan.jpg"
    ],
    "paris": [
        "/images/travel/paris.jpg"
    ],
    "london": [
        "/images/travel/london.jpg"
    ],
    "tokyo": [
        "/images/travel/tokyo.jpg"
    ],
    "singapore": [
        "/images/travel/singapore.jpg"
    ],
    "bali": [
        "/images/travel/bali.jpg"
    ],
    "bengaluru": [
        "/images/travel/bengaluru.jpg"
    ],
    "ooty": [
        "/images/travel/ooty.jpg"
    ],
    "default": [
        "/images/travel/default-travel.jpg"
    ]
}

DESTINATION_ALIASES: Dict[str, List[str]] = {
    "hyderabad": ["hyderabad", "secunderabad", "telangana", "charminar", "golconda"],
    "dubai": ["dubai", "uae", "united arab emirates", "burj khalifa", "marina", "sharjah", "abu dhabi"],
    "kerala": ["kerala", "alleppey", "alappuzha", "munnar", "kochi", "cochin", "kumarakom", "varkala", "wayanad", "kovalam"],
    "goa": ["goa", "panaji", "calangute", "baga", "anjuna"],
    "mumbai": ["mumbai", "bombay", "marine drive"],
    "delhi": ["delhi", "new delhi", "ncr", "chandni chowk"],
    "rajasthan": ["rajasthan", "jaipur", "udaipur", "jodhpur", "jaisalmer"],
    "manali": ["manali", "solang", "himachal", "kullu"],
    "paris": ["paris", "france", "eiffel", "louvre"],
    "london": ["london", "united kingdom", "uk", "england", "thames"],
    "tokyo": ["tokyo", "japan", "shibuya", "ginza", "kyoto"],
    "singapore": ["singapore", "changi", "marina bay"],
    "bali": ["bali", "indonesia", "ubud", "denpasar"],
    "bengaluru": ["bengaluru", "bangalore", "karnataka"],
    "ooty": ["ooty", "nilgiri"]
}

def resolve_destination_key(destination: str) -> str:
    """
    Safely normalizes destination string, punctuation, and aliases
    to return the exact destination asset key or 'default'.
    """
    if not destination or not isinstance(destination, str):
        return "default"
    
    clean = destination.lower().strip().replace("-", " ").replace("_", " ").replace(",", " ")
    
    # 1. Exact match
    if clean in DESTINATION_IMAGES:
        return clean
    
    # 2. Alias lookup
    for key, aliases in DESTINATION_ALIASES.items():
        for alias in aliases:
            if alias in clean or clean in alias:
                return key
                
    # 3. Substring check
    for key in DESTINATION_IMAGES:
        if key in clean:
            return key
            
    return "default"

@router.get("", response_model=StoryResponse)
async def get_travel_story(
    trip: dict = Depends(verify_trip_ownership),
    current_user: UserClaims = Depends(get_current_user)
):
    """
    Generates or retrieves a multimedia visual travel story and day-wise audio narration
    based directly on the user's saved trip itinerary.
    """
    supabase = get_supabase_admin_client()
    destination = trip.get("destination", "India")
    dest_key = resolve_destination_key(destination)
    images_pool = DESTINATION_IMAGES.get(dest_key, DESTINATION_IMAGES["default"])
    destination_img = images_pool[0] if images_pool else DESTINATION_IMAGES["default"][0]

    # Fetch latest itinerary
    latest_itinerary = None
    if supabase:
        try:
            i_res = supabase.table("itineraries").select("*").eq("trip_id", trip["id"]).order("version", desc=True).limit(1).execute()
            if i_res.data and len(i_res.data) > 0:
                latest_itinerary = i_res.data[0]
        except Exception as e:
            logger.warning(f"Error fetching itinerary for story: {str(e)}")

    slides: List[StorySlide] = []
    duration_days = trip.get("duration_days") or 1

    narration_parts = [
        f"Welcome to your personalized travel story for {destination}. Spanning {duration_days} days, this journey weaves together memorable sights, authentic culture, and regional dining."
    ]

    if latest_itinerary and "structured_content" in latest_itinerary:
        days = latest_itinerary["structured_content"].get("days", [])
        for idx, d in enumerate(days):
            day_num = d.get("day_number", idx + 1)
            title = d.get("title", f"Day {day_num} Exploration")
            activities = [a.get("activity") for a in d.get("activities", []) if a.get("activity")]
            meals = [m.get("suggestion") for m in d.get("meals", []) if m.get("suggestion")]
            
            act_text = ", and ".join(activities[:2]) if len(activities) >= 2 else (activities[0] if activities else "local exploration")
            meal_text = meals[0] if meals else "local culinary specialties"
            
            # Use single consistent destination image across all slides of this destination
            img = destination_img
            
            caption = f"Day {day_num}: {title}. Featuring {act_text}."
            
            # Varied, natural day-wise narration
            if idx == 0:
                narration_parts.append(
                    f"Day 1 begins with {title}. You will experience {act_text}, followed by sampling {meal_text}."
                )
            elif idx == 1:
                narration_parts.append(
                    f"On Day 2, your journey focuses on {title}. The highlights include {act_text}, with dining featuring {meal_text}."
                )
            elif idx == 2:
                narration_parts.append(
                    f"Day 3 brings {title}. You'll discover {act_text}, savoring {meal_text} for dinner."
                )
            else:
                narration_parts.append(
                    f"Moving into Day {day_num}, the adventure continues with {title}, highlighted by {act_text}."
                )

            slides.append(StorySlide(
                day_number=day_num,
                title=title,
                location=destination,
                caption=caption,
                image_url=img,
                highlights=activities[:3]
            ))

    if not slides:
        slides.append(StorySlide(
            day_number=1,
            title=f"Welcome to {destination}",
            location=destination,
            caption=f"Your {destination} adventure unfolds across heritage monuments, scenic vistas, and warm hospitality.",
            image_url=images_pool[0],
            highlights=["Arrival & Hotel Check-in", "Sunset Heritage Walk", "Welcome Regional Dinner"]
        ))
        narration_parts.append(f"Your itinerary is designed to give you a wonderful experience in {destination}.")

    narration_parts.append(f"From iconic landmarks to local flavors, your {destination} itinerary offers an unforgettable travel experience.")

    full_narration = " ".join(narration_parts)

    return StoryResponse(
        id=str(uuid4()),
        trip_id=trip["id"],
        narration_text=full_narration,
        audio_reference="web_speech_api_synthesis",
        slides=slides
    )
