import json
from fastapi import APIRouter, Depends, status
from app.api.deps import get_current_user
from app.schemas.auth import UserClaims
from app.schemas.preferences import PreferencesCreate, PreferencesUpdate, PreferencesResponse
from app.database.supabase_client import get_supabase_admin_client
from app.core.logging import logger
from app.core.errors import DatabaseError

router = APIRouter(prefix="/preferences", tags=["Preferences"])

VALID_EXPERIENCE_PRIORITIES = {
    "Hidden gems",
    "Famous landmarks",
    "Local culture",
    "Photography spots",
    "Food experiences",
    "Nature and wildlife",
    "Adventure activities",
    "Shopping and markets"
}

def _get_table_columns(client) -> set:
    """Helper to detect available columns in traveler_preferences table."""
    try:
        sample = client.table("traveler_preferences").select("*").limit(1).execute()
        if sample.data and len(sample.data) > 0:
            return set(sample.data[0].keys())
    except Exception as e:
        logger.debug(f"Could not inspect traveler_preferences columns: {e}")
    return set()

def unpack_preferences_record(p: dict, user_id: str) -> dict:
    """
    Normalizes a Supabase traveler_preferences record into a clean dictionary
    handling both dedicated smart columns and pre-migration packed metadata.
    """
    daily_budget = p.get("preferred_daily_budget")
    custom_budget = p.get("custom_daily_budget")
    transportation = p.get("preferred_transportation")
    acc_style = p.get("accommodation_style") or p.get("accommodation_preferences") or "No preference"
    priorities = p.get("travel_experience_priorities")

    # Fallback extraction from pre-migration metadata if columns do not exist yet in DB
    raw_accessibility = p.get("accessibility_requirements") or ""
    cleaned_accessibility = raw_accessibility
    if "[META:" in raw_accessibility and "]" in raw_accessibility:
        try:
            meta_start = raw_accessibility.index("[META:") + 6
            meta_end = raw_accessibility.rindex("]")
            meta_json = json.loads(raw_accessibility[meta_start:meta_end])
            if not transportation:
                transportation = meta_json.get("transportation", [])
            if not daily_budget:
                daily_budget = meta_json.get("daily_budget")
            if custom_budget is None:
                custom_budget = meta_json.get("custom_budget")
            if priorities is None:
                priorities = meta_json.get("priorities")
            cleaned_accessibility = raw_accessibility[:raw_accessibility.index("[META:")].strip()
        except Exception as meta_err:
            logger.debug(f"Could not parse preferences meta tag: {meta_err}")

    # Filter to only valid experience priorities, default to empty list []
    # MUST NEVER fall back to activity_preferences or interests.
    clean_priorities = [
        item for item in (priorities or [])
        if isinstance(item, str) and item in VALID_EXPERIENCE_PRIORITIES
    ][:2]

    # If budget is still unparsed, derive from budget_preference column
    if not daily_budget:
        b_pref = p.get("budget_preference", "Moderate")
        if b_pref.startswith("Custom:"):
            daily_budget = "Custom"
            try:
                custom_budget = float(b_pref.split(":", 1)[1].strip())
            except Exception:
                pass
        elif b_pref in ["Budget-friendly", "Moderate", "Comfortable", "Premium"]:
            daily_budget = b_pref
        else:
            daily_budget = "Moderate"

    if not transportation:
        transportation = ["No preference"]

    return {
        "id": p.get("id", f"pref_{user_id}"),
        "user_id": user_id,
        "travel_style": p.get("travel_style", "Comfort"),
        "interests": p.get("interests", []),
        "food_preferences": p.get("food_preferences", []),
        "pace": p.get("pace", "Balanced"),
        "accommodation_preferences": p.get("accommodation_preferences", "Mid-range Hotel"),
        "activity_preferences": p.get("activity_preferences", []),
        "budget_preference": p.get("budget_preference", "Moderate"),
        "accessibility_requirements": cleaned_accessibility,
        "preferred_daily_budget": daily_budget,
        "custom_daily_budget": custom_budget,
        "preferred_transportation": transportation,
        "accommodation_style": acc_style,
        "travel_experience_priorities": clean_priorities,
        "created_at": p.get("created_at"),
        "updated_at": p.get("updated_at")
    }

@router.get("", response_model=PreferencesResponse)
async def get_preferences(current_user: UserClaims = Depends(get_current_user)):
    """
    Retrieves the authenticated user's travel preferences, including smart preferences.
    """
    supabase = get_supabase_admin_client()
    if supabase:
        try:
            res = supabase.table("traveler_preferences").select("*").eq("user_id", current_user.user_id).execute()
            if res.data and len(res.data) > 0:
                data = unpack_preferences_record(res.data[0], current_user.user_id)
                return PreferencesResponse(**data)
        except Exception as e:
            logger.warning(f"Error fetching preferences: {str(e)}")

    # Return default preferences if not yet configured in DB
    return PreferencesResponse(
        id=f"pref_{current_user.user_id}",
        user_id=current_user.user_id,
        travel_style="Comfort",
        interests=["Nature", "Food", "Culture"],
        food_preferences=["Vegetarian", "Local Food"],
        pace="Balanced",
        accommodation_preferences="Mid-range Hotel",
        activity_preferences=["Nature", "Food", "Culture"],
        budget_preference="Moderate",
        accessibility_requirements="",
        preferred_daily_budget="Moderate",
        custom_daily_budget=None,
        preferred_transportation=["No preference"],
        accommodation_style="No preference",
        travel_experience_priorities=[]
    )

@router.post("", response_model=PreferencesResponse)
async def save_preferences(
    prefs: PreferencesCreate,
    current_user: UserClaims = Depends(get_current_user)
):
    """
    Creates or updates the authenticated user's travel preferences.
    Works seamlessly whether the new SQL migration has been applied or not.
    Also automatically marks onboarding_completed = True in profile.
    """
    supabase = get_supabase_admin_client()
    raw_data = prefs.model_dump()
    raw_data["user_id"] = current_user.user_id

    # Sync accommodation_style with accommodation_preferences
    if prefs.accommodation_style and prefs.accommodation_style != "No preference":
        raw_data["accommodation_preferences"] = prefs.accommodation_style
    elif prefs.accommodation_preferences:
        raw_data["accommodation_style"] = prefs.accommodation_preferences

    # Ensure experience priorities limit is respected (max 2) and contains only valid options
    clean_priorities = [
        item for item in (prefs.travel_experience_priorities or [])
        if isinstance(item, str) and item in VALID_EXPERIENCE_PRIORITIES
    ][:2]
    raw_data["travel_experience_priorities"] = clean_priorities

    if supabase:
        try:
            available_cols = _get_table_columns(supabase)
            data_to_save = {}

            has_dedicated_cols = "preferred_daily_budget" in available_cols

            if has_dedicated_cols:
                # Save directly into dedicated schema columns
                for k, v in raw_data.items():
                    if k in available_cols:
                        data_to_save[k] = v
            else:
                # Compatibility packing for pre-migration table
                data_to_save = {
                    "user_id": current_user.user_id,
                    "travel_style": prefs.travel_style,
                    "interests": prefs.interests,
                    "food_preferences": prefs.food_preferences,
                    "pace": prefs.pace,
                    "accommodation_preferences": prefs.accommodation_style if prefs.accommodation_style and prefs.accommodation_style != "No preference" else prefs.accommodation_preferences,
                    "activity_preferences": prefs.activity_preferences or prefs.interests or [],
                    "budget_preference": f"Custom: {prefs.custom_daily_budget:.0f}" if prefs.preferred_daily_budget == "Custom" and prefs.custom_daily_budget else (prefs.preferred_daily_budget or prefs.budget_preference)
                }

                # Encode transportation & smart preferences safely in accessibility metadata
                meta_dict = {
                    "transportation": prefs.preferred_transportation or [],
                    "daily_budget": prefs.preferred_daily_budget,
                    "custom_budget": prefs.custom_daily_budget,
                    "priorities": clean_priorities
                }
                base_acc = (prefs.accessibility_requirements or "").strip()
                data_to_save["accessibility_requirements"] = f"{base_acc} [META:{json.dumps(meta_dict)}]".strip()

                # Filter only columns present in DB
                data_to_save = {k: v for k, v in data_to_save.items() if k in available_cols}

            res = supabase.table("traveler_preferences").upsert(
                data_to_save, on_conflict="user_id"
            ).execute()
            
            # Also mark onboarding complete on profile
            try:
                supabase.table("profiles").update({"onboarding_completed": True}).eq("id", current_user.user_id).execute()
            except Exception as prof_err:
                logger.debug(f"Could not update profile onboarding status: {prof_err}")

            saved_record = res.data[0] if (res.data and len(res.data) > 0) else data_to_save
            return PreferencesResponse(
                id=saved_record.get("id", f"pref_{current_user.user_id}"),
                user_id=current_user.user_id,
                travel_style=prefs.travel_style,
                interests=prefs.interests,
                food_preferences=prefs.food_preferences,
                pace=prefs.pace,
                accommodation_preferences=prefs.accommodation_preferences,
                activity_preferences=prefs.activity_preferences,
                budget_preference=prefs.budget_preference,
                accessibility_requirements=prefs.accessibility_requirements,
                preferred_daily_budget=prefs.preferred_daily_budget,
                custom_daily_budget=prefs.custom_daily_budget,
                preferred_transportation=prefs.preferred_transportation,
                accommodation_style=prefs.accommodation_style,
                travel_experience_priorities=clean_priorities,
                created_at=saved_record.get("created_at"),
                updated_at=saved_record.get("updated_at")
            )
        except Exception as e:
            logger.error(f"Error saving preferences: {str(e)}")
            raise DatabaseError(f"Database error saving preferences: {str(e)}")

    return PreferencesResponse(
        id=f"pref_{current_user.user_id}",
        user_id=current_user.user_id,
        **prefs.model_dump()
    )
