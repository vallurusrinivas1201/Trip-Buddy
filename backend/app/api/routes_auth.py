from fastapi import APIRouter, Depends, status
from app.api.deps import get_current_user
from app.schemas.auth import UserClaims, UserInfoResponse, ProfileResponse, ProfileUpdate
from app.database.supabase_client import get_supabase_admin_client
from app.core.logging import logger
from app.core.errors import NotFoundError, DatabaseError

router = APIRouter(prefix="/auth", tags=["Authentication"])

@router.get("/me", response_model=UserInfoResponse)
async def get_my_profile(current_user: UserClaims = Depends(get_current_user)):
    """
    Returns the currently authenticated user's profile and onboarding state.
    """
    supabase = get_supabase_admin_client()
    profile_data = None

    if supabase:
        try:
            res = supabase.table("profiles").select("*").eq("id", current_user.user_id).execute()
            if res.data and len(res.data) > 0:
                p = res.data[0]
                profile_data = ProfileResponse(
                    id=p["id"],
                    full_name=p.get("full_name", ""),
                    avatar_url=p.get("avatar_url", ""),
                    onboarding_completed=p.get("onboarding_completed", False),
                    created_at=p.get("created_at"),
                    updated_at=p.get("updated_at")
                )
        except Exception as e:
            logger.warning(f"Could not load profile from Supabase: {str(e)}")

    if not profile_data:
        # Fallback profile if DB trigger has not fired yet or in local offline mode
        profile_data = ProfileResponse(
            id=current_user.user_id,
            full_name=current_user.email.split("@")[0] if current_user.email else "Traveler",
            avatar_url="",
            onboarding_completed=False
        )

    return UserInfoResponse(
        user_id=current_user.user_id,
        email=current_user.email,
        profile=profile_data
    )

@router.put("/profile", response_model=ProfileResponse)
async def update_my_profile(
    update_data: ProfileUpdate,
    current_user: UserClaims = Depends(get_current_user)
):
    """
    Updates the authenticated user's profile details.
    """
    supabase = get_supabase_admin_client()
    update_dict = {k: v for k, v in update_data.model_dump().items() if v is not None}
    
    if supabase and update_dict:
        try:
            res = supabase.table("profiles").upsert({
                "id": current_user.user_id,
                **update_dict
            }).execute()
            if res.data and len(res.data) > 0:
                p = res.data[0]
                return ProfileResponse(
                    id=p["id"],
                    full_name=p.get("full_name", ""),
                    avatar_url=p.get("avatar_url", ""),
                    onboarding_completed=p.get("onboarding_completed", False)
                )
            raise DatabaseError("Profile updated but no record returned by database")
        except Exception as e:
            logger.error(f"Failed to update profile: {str(e)}")
            raise DatabaseError(f"Database error updating profile: {str(e)}")

    return ProfileResponse(
        id=current_user.user_id,
        full_name=update_data.full_name or "Traveler",
        avatar_url=update_data.avatar_url or "",
        onboarding_completed=update_data.onboarding_completed if update_data.onboarding_completed is not None else False
    )
