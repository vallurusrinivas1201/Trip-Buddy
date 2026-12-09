from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime

class UserClaims(BaseModel):
    user_id: str
    email: Optional[str] = None
    role: Optional[str] = None

class ProfileBase(BaseModel):
    full_name: str = ""
    avatar_url: Optional[str] = ""
    onboarding_completed: bool = False

class ProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    avatar_url: Optional[str] = None
    onboarding_completed: Optional[bool] = None

class ProfileResponse(ProfileBase):
    id: str
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

class UserInfoResponse(BaseModel):
    user_id: str
    email: Optional[str] = None
    profile: Optional[ProfileResponse] = None
