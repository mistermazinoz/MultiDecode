"""MultiDecode FastAPI Application Entrypoint."""

from __future__ import annotations

import os
from datetime import datetime, timezone

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.database.session import check_database_connectivity
from app.routers import audio, cipher, forensics, history, image, steganography

load_dotenv()

raw_origins = os.getenv(
    "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
)
allowed_origins = [
    origin.strip() for origin in raw_origins.split(",") if origin.strip()
]

app = FastAPI(
    title="MultiDecode API",
    description="Multimedia Digital Forensics & Decoder (Zero External AI API)",
    version="1.0.0",
)

# Frontend CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def safe_global_exception_handler(request: Request, exc: Exception):
    """Prevent leaking internal stack traces or server paths in HTTP 500 responses."""
    return JSONResponse(
        status_code=500,
        content={
            "detail": "An internal processing error occurred while analyzing the payload.",
        },
    )


# Register modular routers
app.include_router(cipher.router)
app.include_router(image.router)
app.include_router(audio.router)
app.include_router(steganography.router)
app.include_router(forensics.router)
app.include_router(history.router)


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
