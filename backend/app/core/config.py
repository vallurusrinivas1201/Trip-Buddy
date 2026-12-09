import os
from typing import List, Optional
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field

# Determine path to backend/.env if running from workspace root
_base_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
_backend_env = os.path.join(_base_dir, ".env")

class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(_backend_env, ".env"),
        extra="ignore"
    )

    ENVIRONMENT: str = Field(default="development")
    PORT: int = Field(default=8000)
    LOG_LEVEL: str = Field(default="INFO")
    FRONTEND_ORIGINS: str = Field(default="http://localhost:5173,http://localhost:3000")

    # AI (Gemini)
    GEMINI_API_KEY: str = Field(default="")
    GEMINI_MODEL: str = Field(default="gemini-flash-lite-latest")
    GEMINI_EMBEDDING_MODEL: str = Field(default="models/gemini-embedding-001")

    # Supabase Credentials
    SUPABASE_URL: str = Field(default="")
    SUPABASE_ANON_KEY: str = Field(default="")
    SUPABASE_SERVICE_ROLE_KEY: str = Field(default="")
    SUPABASE_JWT_SECRET: str = Field(default="")

    # Supabase JWT Verification Settings
    SUPABASE_JWKS_URL: Optional[str] = Field(default=None)
    SUPABASE_JWT_ISSUER: Optional[str] = Field(default=None)
    SUPABASE_JWT_AUDIENCE: str = Field(default="authenticated")
    ALLOW_LEGACY_HS256: bool = Field(default=True)
    JWT_LEEWAY_SECONDS: int = Field(default=60)

    @property
    def jwks_url(self) -> Optional[str]:
        if self.SUPABASE_JWKS_URL:
            return self.SUPABASE_JWKS_URL
        if self.SUPABASE_URL:
            return f"{self.SUPABASE_URL.rstrip('/')}/auth/v1/.well-known/jwks.json"
        return None

    @property
    def expected_issuer(self) -> Optional[str]:
        if self.SUPABASE_JWT_ISSUER:
            return self.SUPABASE_JWT_ISSUER
        if self.SUPABASE_URL:
            return f"{self.SUPABASE_URL.rstrip('/')}/auth/v1"
        return None

    @property
    def cors_origins(self) -> List[str]:
        return [origin.strip().rstrip("/") for origin in self.FRONTEND_ORIGINS.split(",") if origin.strip()]

settings = Settings()
