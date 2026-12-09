import warnings
warnings.filterwarnings("ignore", category=FutureWarning, module="google.generativeai")

from fastapi import FastAPI, status
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.core.logging import setup_logging, logger
from app.core.errors import AppError, app_error_handler, global_exception_handler
from app.api.routes_auth import router as auth_router
from app.api.routes_preferences import router as preferences_router
from app.api.routes_trips import router as trips_router
from app.api.routes_itineraries import router as itineraries_router
from app.api.routes_companion import router as companion_router
from app.api.routes_stories import router as stories_router
from app.api.routes_rag import router as rag_router

from contextlib import asynccontextmanager

# Initialize structured logging
setup_logging()

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info(f"AI Travel Agent Backend started in {settings.ENVIRONMENT} mode.")
    logger.info(f"CORS origins allowed: {settings.cors_origins}")
    yield
    logger.info("AI Travel Agent Backend shutting down.")

app = FastAPI(
    title="AI Travel Agent API (Trip Buddy)",
    description="Production-grade AI Travel Companion powered by Google Gemini, LangGraph, and Supabase pgvector.",
    version="1.0.0",
    lifespan=lifespan
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register Centralized Error Handlers
app.add_exception_handler(AppError, app_error_handler)
app.add_exception_handler(Exception, global_exception_handler)

# Include API Routers
api_v1_prefix = "/api/v1"
app.include_router(auth_router, prefix=api_v1_prefix)
app.include_router(preferences_router, prefix=api_v1_prefix)
app.include_router(trips_router, prefix=api_v1_prefix)
app.include_router(itineraries_router, prefix=api_v1_prefix)
app.include_router(companion_router, prefix=api_v1_prefix)
app.include_router(stories_router, prefix=api_v1_prefix)
app.include_router(rag_router, prefix=api_v1_prefix)


@app.get("/api/health", status_code=status.HTTP_200_OK, tags=["System"])
async def health_check():
    """
    Public health check endpoint for monitoring and smoke testing.
    """
    return {
        "status": "healthy",
        "service": "ai-travel-agent-backend",
        "version": "1.0.0",
        "environment": settings.ENVIRONMENT,
        "supabase_configured": bool(settings.SUPABASE_URL and settings.SUPABASE_ANON_KEY),
        "gemini_configured": bool(settings.GEMINI_API_KEY)
    }

