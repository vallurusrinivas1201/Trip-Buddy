from fastapi import APIRouter, Depends, status
from uuid import uuid4
from typing import Optional, List, Dict, Any
from datetime import datetime, timedelta
from app.api.deps import get_current_user, verify_trip_ownership
from app.schemas.auth import UserClaims
from app.schemas.itinerary import ItineraryResponse, ItineraryModifyRequest, ItineraryContent
from app.database.supabase_client import get_supabase_admin_client
from app.agent.workflow import travel_agent_app
from app.services.gemini_service import GeminiTravelService
from app.api.routes_preferences import unpack_preferences_record
from app.core.errors import NotFoundError, AppError
from app.core.logging import logger

router = APIRouter(prefix="/trips/{trip_id}/itinerary", tags=["Itineraries"])

@router.post("/generate", response_model=ItineraryResponse, status_code=status.HTTP_201_CREATED)
async def generate_itinerary(
    trip: dict = Depends(verify_trip_ownership),
    current_user: UserClaims = Depends(get_current_user)
):
    """
    Executes LangGraph workflow to generate a personalized, RAG-grounded itinerary.
    Strictly verifies user ownership and persists generated itinerary.
    """
    supabase = get_supabase_admin_client()
    
    # 1. Fetch trip travelers
    travelers = []
    if supabase:
        try:
            t_res = supabase.table("travelers").select("*").eq("trip_id", trip["id"]).execute()
            travelers = t_res.data or []
        except Exception as e:
            logger.warning(f"Failed to fetch travelers: {str(e)}")

    if not travelers:
        travelers = [{
            "display_name": "Traveler 1",
            "age_group": "Adult",
            "interests": ["Nature", "Food"],
            "food_preferences": ["Local Food"]
        }]

    # 2. Fetch user preferences
    user_prefs = {}
    if supabase:
        try:
            p_res = supabase.table("traveler_preferences").select("*").eq("user_id", current_user.user_id).execute()
            if p_res.data and len(p_res.data) > 0:
                user_prefs = unpack_preferences_record(p_res.data[0], current_user.user_id)
            # Update trip status to ready
            try:
                supabase.table("trips").update({"status": "ready"}).eq("id", trip["id"]).execute()
            except Exception as upd_err:
                logger.debug(f"Could not update trip status to ready: {upd_err}")
        except Exception as e:
            logger.warning(f"Failed to fetch preferences: {str(e)}")

    # 3. Run LangGraph workflow
    initial_state = {
        "user_id": current_user.user_id,
        "trip_id": trip["id"],
        "destination": trip["destination"],
        "starting_point": trip.get("starting_point") or "",
        "start_date": str(trip["start_date"]),
        "end_date": str(trip["end_date"]),
        "duration_days": int(trip.get("duration_days", 1)),
        "budget": float(trip["budget"]),
        "currency": trip.get("currency", "INR"),
        "travel_style": trip.get("travel_style") or "Comfort",
        "preferred_transportation": trip.get("preferred_transportation") or "",
        "travelers": travelers,
        "user_preferences": user_prefs,
        "query_instruction": "",
        "retrieved_docs": [],
        "itinerary": None,
        "error": None
    }

    result = travel_agent_app.invoke(initial_state)
    itinerary_content: ItineraryContent = result["itinerary"]

    # 4. Persist to Supabase
    itinerary_id = str(uuid4())
    version = 1

    if supabase:
        try:
            # Check existing max version
            v_res = supabase.table("itineraries").select("version").eq("trip_id", trip["id"]).order("version", desc=True).limit(1).execute()
            if v_res.data and len(v_res.data) > 0:
                version = int(v_res.data[0]["version"]) + 1

            record = {
                "id": itinerary_id,
                "trip_id": trip["id"],
                "version": version,
                "summary": itinerary_content.trip_summary,
                "budget_estimate": itinerary_content.budget_breakdown.model_dump(),
                "structured_content": itinerary_content.model_dump()
            }
            supabase.table("itineraries").insert(record).execute()

            # Insert days
            for d in itinerary_content.days:
                supabase.table("itinerary_days").insert({
                    "id": str(uuid4()),
                    "itinerary_id": itinerary_id,
                    "day_number": d.day_number,
                    "date": d.date,
                    "title": d.title,
                    "activities": [a.model_dump() for a in d.activities],
                    "meals": [m.model_dump() for m in d.meals],
                    "notes": d.practical_tips or ""
                }).execute()
            # Update trip status to ready
            try:
                supabase.table("trips").update({"status": "ready"}).eq("id", trip["id"]).execute()
            except Exception as upd_err:
                logger.debug(f"Could not update trip status to ready: {upd_err}")
        except Exception as e:
            logger.error(f"Failed to persist itinerary to database: {str(e)}")

    return ItineraryResponse(
        id=itinerary_id,
        trip_id=trip["id"],
        version=version,
        summary=itinerary_content.trip_summary,
        budget_estimate=itinerary_content.budget_breakdown.model_dump(),
        structured_content=itinerary_content.model_dump()
    )

@router.get("", response_model=ItineraryResponse)
async def get_latest_itinerary(
    trip: dict = Depends(verify_trip_ownership),
    current_user: UserClaims = Depends(get_current_user)
):
    """
    Returns the latest saved itinerary for the trip.
    """
    supabase = get_supabase_admin_client()
    if supabase:
        try:
            res = supabase.table("itineraries").select("*").eq("trip_id", trip["id"]).order("version", desc=True).limit(1).execute()
            if res.data and len(res.data) > 0:
                item = res.data[0]
                return ItineraryResponse(**item)
        except Exception as e:
            logger.error(f"Error fetching itinerary: {str(e)}")

    # If no itinerary exists yet, generate one on the fly
    return await generate_itinerary(trip=trip, current_user=current_user)

@router.post("/modify", response_model=ItineraryResponse)
async def modify_itinerary(
    modify_req: ItineraryModifyRequest,
    trip: dict = Depends(verify_trip_ownership),
    current_user: UserClaims = Depends(get_current_user)
):
    """
    Conversational Itinerary Modification.
    Accepts user instructions (e.g. 'Make it cheaper', 'Remove adventure activities',
    'Make my five-day Dubai trip a three-day trip and keep it under my budget'),
    modifies targeted days/activities, updates duration & dates if requested,
    recalculates budget, and persists new version.
    """
    supabase = get_supabase_admin_client()

    # Fetch travelers for personalization
    travelers = []
    if supabase:
        try:
            t_res = supabase.table("travelers").select("*").eq("trip_id", trip["id"]).execute()
            travelers = t_res.data or []
        except Exception as e:
            logger.warning(f"Failed to fetch travelers for modify: {str(e)}")

    latest = await get_latest_itinerary(trip=trip, current_user=current_user)
    existing_content = ItineraryContent(**latest.structured_content)

    # Apply conversational modification
    updated_content = GeminiTravelService.modify_itinerary(
        existing=existing_content,
        instruction=modify_req.instruction,
        total_budget=float(trip["budget"]),
        travelers=travelers
    )

    new_itinerary_id = str(uuid4())
    new_version = latest.version + 1

    if supabase:
        try:
            # If duration changed, update the trips record in Supabase
            if updated_content.duration_days != trip.get("duration_days"):
                start_dt = datetime.fromisoformat(str(trip["start_date"]))
                new_end_date = (start_dt + timedelta(days=updated_content.duration_days - 1)).strftime("%Y-%m-%d")
                supabase.table("trips").update({
                    "duration_days": updated_content.duration_days,
                    "end_date": new_end_date
                }).eq("id", trip["id"]).execute()
                trip["duration_days"] = updated_content.duration_days
                trip["end_date"] = new_end_date

            # 1. Save new itinerary version
            supabase.table("itineraries").insert({
                "id": new_itinerary_id,
                "trip_id": trip["id"],
                "version": new_version,
                "summary": updated_content.trip_summary,
                "budget_estimate": updated_content.budget_breakdown.model_dump(),
                "structured_content": updated_content.model_dump()
            }).execute()

            # 2. Insert days into itinerary_days
            for d in updated_content.days:
                supabase.table("itinerary_days").insert({
                    "id": str(uuid4()),
                    "itinerary_id": new_itinerary_id,
                    "day_number": d.day_number,
                    "date": d.date,
                    "title": d.title,
                    "activities": [a.model_dump() for a in d.activities],
                    "meals": [m.model_dump() for m in d.meals],
                    "notes": d.practical_tips or ""
                }).execute()

            # 3. Record conversational messages
            supabase.table("messages").insert([
                {
                    "id": str(uuid4()),
                    "trip_id": trip["id"],
                    "user_id": current_user.user_id,
                    "role": "user",
                    "content": modify_req.instruction
                },
                {
                    "id": str(uuid4()),
                    "trip_id": trip["id"],
                    "user_id": current_user.user_id,
                    "role": "assistant",
                    "content": f"Updated itinerary version {new_version} based on: '{modify_req.instruction}'."
                }
            ]).execute()
        except Exception as e:
            logger.error(f"Failed to persist modified itinerary: {str(e)}")

    return ItineraryResponse(
        id=new_itinerary_id,
        trip_id=trip["id"],
        version=new_version,
        summary=updated_content.trip_summary,
        budget_estimate=updated_content.budget_breakdown.model_dump(),
        structured_content=updated_content.model_dump()
    )


@router.post("/optimize", response_model=ItineraryResponse)
async def optimize_budget(
    trip: dict = Depends(verify_trip_ownership),
    current_user: UserClaims = Depends(get_current_user)
):
    """
    Actionable AI Budget Optimization.
    Rebalances costs, swaps expensive activities with high-value authentic experiences,
    and brings total estimated cost strictly within the user's target budget.
    """
    supabase = get_supabase_admin_client()

    travelers = []
    if supabase:
        try:
            t_res = supabase.table("travelers").select("*").eq("trip_id", trip["id"]).execute()
            travelers = t_res.data or []
        except Exception as e:
            logger.warning(f"Failed to fetch travelers for optimize: {str(e)}")

    latest = await get_latest_itinerary(trip=trip, current_user=current_user)
    existing_content = ItineraryContent(**latest.structured_content)

    updated_content = GeminiTravelService.optimize_budget(
        existing=existing_content,
        total_budget=float(trip["budget"]),
        travelers=travelers
    )

    new_itinerary_id = str(uuid4())
    new_version = latest.version + 1

    if supabase:
        try:
            # 1. Save new itinerary version
            supabase.table("itineraries").insert({
                "id": new_itinerary_id,
                "trip_id": trip["id"],
                "version": new_version,
                "summary": updated_content.trip_summary,
                "budget_estimate": updated_content.budget_breakdown.model_dump(),
                "structured_content": updated_content.model_dump()
            }).execute()

            # 2. Insert days into itinerary_days
            for d in updated_content.days:
                supabase.table("itinerary_days").insert({
                    "id": str(uuid4()),
                    "itinerary_id": new_itinerary_id,
                    "day_number": d.day_number,
                    "date": d.date,
                    "title": d.title,
                    "activities": [a.model_dump() for a in d.activities],
                    "meals": [m.model_dump() for m in d.meals],
                    "notes": d.practical_tips or ""
                }).execute()

            # 3. Record conversational messages
            supabase.table("messages").insert([
                {
                    "id": str(uuid4()),
                    "trip_id": trip["id"],
                    "user_id": current_user.user_id,
                    "role": "user",
                    "content": "Optimize my itinerary budget to stay strictly within target budget."
                },
                {
                    "id": str(uuid4()),
                    "trip_id": trip["id"],
                    "user_id": current_user.user_id,
                    "role": "assistant",
                    "content": f"Budget successfully optimized in Version {new_version}. Estimated costs are now fully within your ₹{float(trip['budget']):,.0f} budget."
                }
            ]).execute()
        except Exception as e:
            logger.error(f"Failed to persist optimized itinerary: {str(e)}")

    return ItineraryResponse(
        id=new_itinerary_id,
        trip_id=trip["id"],
        version=new_version,
        summary=updated_content.trip_summary,
        budget_estimate=updated_content.budget_breakdown.model_dump(),
        structured_content=updated_content.model_dump()
    )
