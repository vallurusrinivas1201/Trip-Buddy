from typing import Optional
from supabase import create_client, Client
from app.core.config import settings
from app.core.logging import logger

_admin_client: Optional[Client] = None

def get_supabase_admin_client() -> Optional[Client]:
    """
    Returns a Supabase client configured with the service role key.
    Used for trusted backend operations, migrations, and vector ingestion.
    """
    global _admin_client
    if _admin_client is not None:
        return _admin_client

    if not settings.SUPABASE_URL or not (settings.SUPABASE_SERVICE_ROLE_KEY or settings.SUPABASE_ANON_KEY):
        logger.warning("Supabase credentials not configured. Direct Supabase operations will be unavailable.")
        return None

    key = settings.SUPABASE_SERVICE_ROLE_KEY or settings.SUPABASE_ANON_KEY
    try:
        _admin_client = create_client(settings.SUPABASE_URL, key)
        return _admin_client
    except Exception as e:
        logger.error(f"Failed to initialize Supabase client: {str(e)}")
        return None

def get_supabase_user_client(access_token: str) -> Optional[Client]:
    """
    Returns a Supabase client authenticated on behalf of a specific user.
    Enforces Row Level Security (RLS) according to the user's access token.
    """
    if not settings.SUPABASE_URL or not settings.SUPABASE_ANON_KEY:
        return None

    try:
        client = create_client(settings.SUPABASE_URL, settings.SUPABASE_ANON_KEY)
        client.postgrest.auth(access_token)
        return client
    except Exception as e:
        logger.error(f"Failed to create user-authenticated Supabase client: {str(e)}")
        return None
