"""HTTP Security Headers, Search Engine No-Index, Request Size & Anti-Tampering Middleware."""

from __future__ import annotations

import os
import re
from urllib.parse import unquote

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse

from app.security.audit_logger import get_client_ip, log_security_event

_MAX_UPLOAD_MB = int(os.getenv("MAX_UPLOAD_SIZE_MB", "25"))
_MAX_MULTIPART_BYTES = (_MAX_UPLOAD_MB + 2) * 1024 * 1024
_MAX_JSON_BYTES = 1 * 1024 * 1024  # 1 MB ceiling for JSON payloads

_SUSPICIOUS_PATH_RE = re.compile(
    r"(\.\./|\.\.\\|%2e%2e|/\.env|/\.git|/etc/passwd|wp-admin|wp-login|phpmyadmin)",
    re.IGNORECASE,
)

_JSON_ONLY_PREFIXES = ("/api/cipher/", "/api/auth/login")


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Attach hardened HTTP security and Search Engine no-index headers to every response."""

    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        is_prod = os.getenv("APP_ENV", "development").lower() == "production"
        path = request.url.path

        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Permissions-Policy"] = (
            "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()"
        )
        response.headers["X-Robots-Tag"] = "noindex, nofollow, noarchive, nosnippet"
        response.headers["Cross-Origin-Resource-Policy"] = "same-site"

        # Allow Swagger UI assets only in non-production dev mode
        if not is_prod and path in {"/docs", "/redoc"}:
            response.headers["Content-Security-Policy"] = (
                "default-src 'self' https://cdn.jsdelivr.net; "
                "img-src 'self' data: https://fastapi.tiangolo.com; "
                "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; "
                "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; "
                "frame-ancestors 'none'"
            )
        else:
            response.headers["Content-Security-Policy"] = (
                "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
            )

        proto = request.headers.get("x-forwarded-proto", request.url.scheme).lower()
        if is_prod or proto == "https":
            response.headers["Strict-Transport-Security"] = (
                "max-age=31536000; includeSubDomains; preload"
            )

        if path.startswith(("/api/auth/", "/api/security/", "/api/history")):
            response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate"
            response.headers["Pragma"] = "no-cache"

        # Avoid revealing server implementation details
        if "server" in response.headers:
            del response.headers["server"]

        return response


class RequestProtectionMiddleware(BaseHTTPMiddleware):
    """Enforce request size limits, Content-Type validation, and suspicious path blocking."""

    async def dispatch(self, request: Request, call_next):
        raw_path = request.url.path
        decoded_path = unquote(raw_path)
        client_ip = get_client_ip(request)

        # 1. Block suspicious traversal / config-file probes immediately
        if _SUSPICIOUS_PATH_RE.search(raw_path) or _SUSPICIOUS_PATH_RE.search(decoded_path):
            log_security_event(
                event_type="path_traversal_attempt",
                severity="high",
                endpoint=raw_path,
                method=request.method,
                client_ip=client_ip,
                message="Blocked suspicious path traversal or sensitive config probe.",
            )
            return JSONResponse(
                status_code=403,
                content={"detail": "ไม่อนุญาตให้เข้าถึงเส้นทางที่ร้องขอ"},
            )

        # 2. Enforce strict Content-Length ceiling before reading body
        content_length_raw = request.headers.get("content-length")
        if content_length_raw is not None:
            try:
                content_length = int(content_length_raw)
            except ValueError:
                return JSONResponse(
                    status_code=400,
                    content={"detail": "Invalid Content-Length header."},
                )

            is_json_route = raw_path.startswith(_JSON_ONLY_PREFIXES)
            limit = _MAX_JSON_BYTES if is_json_route else _MAX_MULTIPART_BYTES
            if content_length > limit:
                log_security_event(
                    event_type="malformed_request",
                    severity="medium",
                    endpoint=raw_path,
                    method=request.method,
                    client_ip=client_ip,
                    message=f"Rejected oversized payload ({content_length} bytes > {limit} bytes).",
                )
                return JSONResponse(
                    status_code=413,
                    content={"detail": "ขนาดคำขอเกินขีดจำกัดความปลอดภัยที่เซิร์ฟเวอร์กำหนด"},
                )

        # 3. Validate Content-Type on JSON POST endpoints
        if request.method == "POST" and raw_path.startswith(_JSON_ONLY_PREFIXES):
            ct = request.headers.get("content-type", "").lower()
            if "application/json" not in ct:
                return JSONResponse(
                    status_code=415,
                    content={"detail": "Content-Type ต้องเป็น application/json"},
                )

        return await call_next(request)
