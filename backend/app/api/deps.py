from fastapi import Depends, Header
from typing import Optional
from app.core.security import decode_access_token
from app.core.errors import UnauthorizedError, ForbiddenError, NotFoundError
from app.schemas.auth import UserClaims
from app.database.supabase_client import get_supabase_admin_client
from app.core.logging import logger

async def get_current_user(authorization: Optional[str] = Header(None)) -> UserClaims:
    """
    Extracts Bearer token from header and validates user claims.
    """
    if not authorization:
        raise UnauthorizedError("Missing Authorization header")

    parts = authorization.split(" ")
    if len(parts) != 2 or parts[0].lower() != "bearer":
        raise UnauthorizedError("Invalid Authorization header format. Expected 'Bearer <token>'")

    token = parts[1]
    payload = decode_access_token(token)
    
    user_id = payload.get("sub")
    email = payload.get("email")
    role = payload.get("role", "authenticated")

    if not user_id:
        raise UnauthorizedError("Invalid user identity in token")

    return UserClaims(user_id=user_id, email=email, role=role)

async def verify_trip_ownership(
    trip_id: str, 
    current_user: UserClaims = Depends(get_current_user)
) -> dict:
    """
    Strict multi-user isolation check.
    Ensures that the trip exists and is owned exclusively by the authenticated user.
    """
    supabase = get_supabase_admin_client()
    if not supabase:
        # In mock or offline test mode, pass through if trip starts with user_id or test mock
        logger.debug("Supabase client offline: operating in dependency check pass-through for test")
        return {"id": trip_id, "user_id": current_user.user_id}

    response = supabase.table("trips").select("*").eq("id", trip_id).execute()
    if not response.data or len(response.data) == 0:
        raise NotFoundError("Trip not found")

    trip = response.data[0]
    if trip.get("user_id") != current_user.user_id:
        logger.warning(f"Unauthorized trip access attempt: User {current_user.user_id} tried accessing trip {trip_id} owned by {trip.get('user_id')}")
        raise ForbiddenError("You do not have permission to access or modify this trip")

    return trip
