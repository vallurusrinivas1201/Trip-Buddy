from fastapi import APIRouter, Depends, status
from typing import List
from datetime import date
from uuid import uuid4
from app.api.deps import get_current_user, verify_trip_ownership
from app.schemas.auth import UserClaims
from app.schemas.trip import (
    TripCreate, TripUpdate, TripResponse, TripWithDetailsResponse,
    TravelerCreate, TravelerResponse
)
from app.database.supabase_client import get_supabase_admin_client
from app.core.errors import NotFoundError, ForbiddenError, DatabaseError
from app.core.logging import logger

router = APIRouter(prefix="/trips", tags=["Trips"])

def _get_trips_columns(client) -> set:
    """Helper to detect available columns in trips table."""
    try:
        sample = client.table("trips").select("*").limit(1).execute()
        if sample.data and len(sample.data) > 0:
            return set(sample.data[0].keys())
    except Exception as e:
        logger.debug(f"Could not inspect trips columns: {e}")
    return set()

@router.get("", response_model=List[TripResponse])
async def list_trips(current_user: UserClaims = Depends(get_current_user)):
    """
    Lists all trips owned by the currently authenticated user with accurate saved state.
    Strict data isolation: User A will never see User B's trips.
    """
    supabase = get_supabase_admin_client()
    if not supabase:
        return []

    try:
        res = supabase.table("trips").select("*").eq("user_id", current_user.user_id).order("created_at", desc=True).execute()
        raw_trips = res.data or []
        if not raw_trips:
            return []

        # Find which trips already have an itinerary generated in Supabase
        trip_ids = [t["id"] for t in raw_trips]
        itin_trip_ids = set()
        if trip_ids:
            try:
                i_res = supabase.table("itineraries").select("trip_id").in_("trip_id", trip_ids).execute()
                if i_res.data:
                    itin_trip_ids = {row["trip_id"] for row in i_res.data}
            except Exception as e:
                logger.debug(f"Could not batch check itineraries: {e}")

        today = date.today()
        computed_trips = []
        for t in raw_trips:
            has_itin = t["id"] in itin_trip_ids
            t["has_itinerary"] = has_itin

            # Evaluate dates accurately
            try:
                end_d = date.fromisoformat(str(t["end_date"]))
                start_d = date.fromisoformat(str(t["start_date"]))
            except Exception:
                end_d = None
                start_d = None

            current_status = (t.get("status") or "planning").lower()
            if end_d and end_d < today:
                actual_status = "completed"
            elif start_d and end_d and start_d <= today <= end_d:
                actual_status = "in_progress"
            elif has_itin or current_status in ["ready", "confirmed", "itinerary_ready"]:
                actual_status = "ready"
            else:
                actual_status = "planning"

            t["status"] = actual_status
            if "starting_point" not in t:
                t["starting_point"] = ""
            if "preferred_transportation" not in t:
                t["preferred_transportation"] = ""

            computed_trips.append(TripResponse(**t))

        return computed_trips
    except Exception as e:
        logger.error(f"Error fetching trips: {str(e)}")
        raise DatabaseError(f"Database error fetching trips: {str(e)}")

@router.post("", response_model=TripWithDetailsResponse, status_code=status.HTTP_201_CREATED)
async def create_trip(
    trip_data: TripCreate,
    current_user: UserClaims = Depends(get_current_user)
):
    """
    Creates a new trip and saves its group travelers.
    Associates the trip strictly with current_user.user_id.
    """
    supabase = get_supabase_admin_client()
    duration_days = (trip_data.end_date - trip_data.start_date).days + 1
    
    trip_id = str(uuid4())
    record = {
        "id": trip_id,
        "user_id": current_user.user_id,
        "destination": trip_data.destination,
        "starting_point": trip_data.starting_point or "",
        "start_date": trip_data.start_date.isoformat(),
        "end_date": trip_data.end_date.isoformat(),
        "duration_days": duration_days,
        "budget": float(trip_data.budget),
        "currency": trip_data.currency,
        "travel_style": trip_data.travel_style,
        "preferred_transportation": trip_data.preferred_transportation or "",
        "status": trip_data.status or "planning"
    }

    saved_travelers = []
    if supabase:
        try:
            available_cols = _get_trips_columns(supabase)
            if available_cols:
                insert_record = {k: v for k, v in record.items() if k in available_cols}
            else:
                insert_record = record

            supabase.table("trips").insert(insert_record).execute()
            
            # Insert travelers
            if trip_data.travelers:
                for t in trip_data.travelers:
                    traveler_record = {
                        "id": str(uuid4()),
                        "trip_id": trip_id,
                        "display_name": t.display_name,
                        "age_group": t.age_group,
                        "interests": t.interests,
                        "food_preferences": t.food_preferences,
                        "activity_preferences": t.activity_preferences,
                        "travel_style": t.travel_style,
                        "special_requirements": t.special_requirements or ""
                    }
                    t_res = supabase.table("travelers").insert(traveler_record).execute()
                    if t_res.data:
                        saved_travelers.append(TravelerResponse(**t_res.data[0]))
        except Exception as e:
            logger.error(f"Error creating trip in database: {str(e)}")
            raise DatabaseError(f"Database error creating trip: {str(e)}")

    if not saved_travelers and trip_data.travelers:
        saved_travelers = [
            TravelerResponse(id=str(uuid4()), trip_id=trip_id, **t.model_dump())
            for t in trip_data.travelers
        ]

    return TripWithDetailsResponse(
        id=trip_id,
        user_id=current_user.user_id,
        destination=trip_data.destination,
        starting_point=trip_data.starting_point or "",
        start_date=trip_data.start_date,
        end_date=trip_data.end_date,
        duration_days=duration_days,
        budget=trip_data.budget,
        currency=trip_data.currency,
        travel_style=trip_data.travel_style,
        preferred_transportation=trip_data.preferred_transportation or "",
        status=trip_data.status or "planning",
        travelers=saved_travelers
    )

@router.get("/{trip_id}", response_model=TripWithDetailsResponse)
async def get_trip(
    trip: dict = Depends(verify_trip_ownership),
    current_user: UserClaims = Depends(get_current_user)
):
    """
    Retrieves full details of a trip, its travelers, and its latest itinerary.
    Protected by verify_trip_ownership.
    """
    supabase = get_supabase_admin_client()
    travelers = []
    latest_itinerary = None

    if supabase:
        try:
            t_res = supabase.table("travelers").select("*").eq("trip_id", trip["id"]).execute()
            travelers = [TravelerResponse(**item) for item in (t_res.data or [])]

            i_res = supabase.table("itineraries").select("*").eq("trip_id", trip["id"]).order("version", desc=True).limit(1).execute()
            if i_res.data and len(i_res.data) > 0:
                latest_itinerary = i_res.data[0]
        except Exception as e:
            logger.error(f"Error fetching trip details: {str(e)}")

    return TripWithDetailsResponse(
        id=trip["id"],
        user_id=trip["user_id"],
        destination=trip["destination"],
        starting_point=trip.get("starting_point") or "",
        start_date=trip["start_date"],
        end_date=trip["end_date"],
        duration_days=trip.get("duration_days", 1),
        budget=float(trip["budget"]),
        currency=trip.get("currency", "INR"),
        travel_style=trip.get("travel_style", "Comfort"),
        preferred_transportation=trip.get("preferred_transportation") or "",
        status=trip.get("status", "planning"),
        travelers=travelers,
        latest_itinerary=latest_itinerary
    )

@router.delete("/{trip_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_trip(
    trip: dict = Depends(verify_trip_ownership),
    current_user: UserClaims = Depends(get_current_user)
):
    """
    Deletes a trip and cascades to travelers, itineraries, and stories.
    Protected by verify_trip_ownership.
    """
    supabase = get_supabase_admin_client()
    if supabase:
        supabase.table("trips").delete().eq("id", trip["id"]).execute()
    return None
