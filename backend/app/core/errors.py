from fastapi import Request, status
from fastapi.responses import JSONResponse
from app.core.logging import logger

class AppError(Exception):
    def __init__(self, message: str, status_code: int = status.HTTP_400_BAD_REQUEST, error_code: str = "BAD_REQUEST"):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.error_code = error_code

class UnauthorizedError(AppError):
    def __init__(self, message: str = "Authentication required or token expired"):
        super().__init__(message, status_code=status.HTTP_401_UNAUTHORIZED, error_code="UNAUTHORIZED")

class ForbiddenError(AppError):
    def __init__(self, message: str = "You do not have permission to access this resource"):
        super().__init__(message, status_code=status.HTTP_403_FORBIDDEN, error_code="FORBIDDEN")

class NotFoundError(AppError):
    def __init__(self, message: str = "Requested resource was not found"):
        super().__init__(message, status_code=status.HTTP_404_NOT_FOUND, error_code="NOT_FOUND")

class ServiceUnavailableError(AppError):
    def __init__(self, message: str = "External service is currently unavailable"):
        super().__init__(message, status_code=status.HTTP_503_SERVICE_UNAVAILABLE, error_code="SERVICE_UNAVAILABLE")

class DatabaseError(AppError):
    def __init__(self, message: str = "Database operation failed"):
        super().__init__(message, status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, error_code="DATABASE_ERROR")

async def app_error_handler(request: Request, exc: AppError):
    logger.warning(f"Handled app error: {exc.error_code} - {exc.message} on {request.url.path}")
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": {"code": exc.error_code, "message": exc.message}}
    )

async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled server error on {request.url.path}: {str(exc)}", exc_info=True)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"error": {"code": "INTERNAL_SERVER_ERROR", "message": "An unexpected error occurred. Please try again later."}}
    )
