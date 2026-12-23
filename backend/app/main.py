"""MultiDecode FastAPI Application Entrypoint (Security-Hardened)."""

from __future__ import annotations

import os
from datetime import datetime, timezone

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse

from app.database.session import check_database_connectivity
from app.routers import audio, auth, cipher, forensics, history, image, steganography
from app.security.audit_logger import get_client_ip, log_security_event
from app.security.auth import get_allowed_origins, is_admin_auth_configured
from app.security.middleware import RequestProtectionMiddleware, SecurityHeadersMiddleware
from app.security.rate_limit import RateLimitMiddleware

load_dotenv()

is_production = os.getenv("APP_ENV", "development").lower() == "production"
allowed_origins = get_allowed_origins()

# Disable interactive OpenAPI / Swagger docs in production to prevent API schema disclosure
app = FastAPI(
    title="MultiDecode API",
    description="Multimedia Digital Forensics & Decoder (Zero External AI API)",
    version="1.0.0",
    docs_url=None if is_production else "/docs",
    redoc_url=None if is_production else "/redoc",
    openapi_url=None if is_production else "/openapi.json",
)

# Middleware stack (added inner-to-outer; last added executes first on requests)
app.add_middleware(RateLimitMiddleware)
app.add_middleware(RequestProtectionMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Accept", "X-Requested-With", "X-CSRF-Token"],
    max_age=600,
)
app.add_middleware(SecurityHeadersMiddleware)


@app.exception_handler(Exception)
async def safe_global_exception_handler(request: Request, exc: Exception):
    """Prevent leaking internal stack traces or server paths in HTTP 500 responses."""
    log_security_event(
        event_type="unhandled_server_error",
        severity="medium",
        endpoint=request.url.path,
        method=request.method,
        client_ip=get_client_ip(request),
        message=f"Suppressed internal exception ({type(exc).__name__}).",
    )
    return JSONResponse(
        status_code=500,
        content={
            "detail": "เกิดข้อผิดพลาดภายในระหว่างการประมวลผล กรุณาลองใหม่อีกครั้ง",
        },
    )


# Register modular routers
app.include_router(auth.router)
app.include_router(cipher.router)
app.include_router(image.router)
app.include_router(audio.router)
app.include_router(steganography.router)
app.include_router(forensics.router)
app.include_router(history.router)


@app.get("/robots.txt", response_class=PlainTextResponse, include_in_schema=False)
def robots_txt():
    return "User-agent: *\nDisallow: /\n"


@app.get("/")
def root():
    return {
        "message": "Welcome to MultiDecode API",
        "status": "running",
        "version": "1.0.0",
    }


@app.get("/api/health")
def health():
    db_status = check_database_connectivity()
    return {
        "status": "healthy",
        "project": "MultiDecode",
        "version": "1.0.0",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "database_configured": db_status["configured"],
        "database_status": db_status["status"],
        "security": {
            "admin_auth_configured": is_admin_auth_configured(),
            "rate_limiting": "active",
            "security_headers": "active",
            "docs_exposed": not is_production,
            "search_indexing": "blocked",
        },
        "modules": {
            "core_api": "ready",
            "cipher_decoder": "ready",
            "image_analysis": "ready",
            "audio_analysis": "ready",
            "steganography": "ready",
            "file_forensics": "ready",
            "database": db_status["status"],
        },
    }
