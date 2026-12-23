"""Sliding-window per-IP rate limiting middleware for API & brute-force protection."""

from __future__ import annotations

import os
import threading
import time
from collections import defaultdict, deque

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse

from app.security.audit_logger import get_client_ip, log_security_event

_lock = threading.Lock()
_buckets: dict[str, deque[float]] = defaultdict(deque)


def _get_limit_rule(path: str, method: str) -> tuple[str, int, int] | None:
    """Return (bucket_name, max_requests, window_seconds) for the given route."""
    if method == "OPTIONS" or path in {"/", "/robots.txt"}:
        return None
    if path == "/api/auth/login":
        return ("auth_login", int(os.getenv("RATE_LIMIT_LOGIN_PER_MIN", "8")), 60)
    if path.startswith(
        ("/api/image/", "/api/audio/", "/api/steganography/", "/api/forensics/")
    ):
        return ("heavy_media", int(os.getenv("RATE_LIMIT_MEDIA_PER_MIN", "30")), 60)
    if path.startswith("/api/"):
        return ("api_general", int(os.getenv("RATE_LIMIT_API_PER_MIN", "120")), 60)
    return None


def reset_rate_limiter() -> None:
    """Clear in-memory rate-limit counters (used by automated tests)."""
    with _lock:
        _buckets.clear()


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Per-IP sliding-window rate limiter with standard 429 + Retry-After."""

    async def dispatch(self, request: Request, call_next):
        rule = _get_limit_rule(request.url.path, request.method)
        if rule is None:
            return await call_next(request)

        bucket_name, max_requests, window_sec = rule
        client_ip = get_client_ip(request)
        key = f"{bucket_name}:{client_ip}"
        now = time.monotonic()
        cutoff = now - window_sec

        with _lock:
            dq = _buckets[key]
            while dq and dq[0] <= cutoff:
                dq.popleft()

            if len(dq) >= max_requests:
                retry_after = max(1, int(window_sec - (now - dq[0])) + 1)
                log_security_event(
                    event_type="rate_limited",
                    severity="high" if bucket_name == "auth_login" else "medium",
                    endpoint=request.url.path,
                    method=request.method,
                    client_ip=client_ip,
                    message=f"Rate limit exceeded on bucket '{bucket_name}' ({max_requests}/{window_sec}s).",
                    details={"bucket": bucket_name, "retry_after": retry_after},
                )
                return JSONResponse(
                    status_code=429,
                    headers={"Retry-After": str(retry_after)},
                    content={
                        "detail": f"คำขอถี่เกินกำหนด กรุณารอ {retry_after} วินาทีแล้วลองใหม่อีกครั้ง",
                        "retry_after": retry_after,
                    },
                )

            dq.append(now)
            remaining = max(0, max_requests - len(dq))

        response = await call_next(request)
        response.headers["X-RateLimit-Limit"] = str(max_requests)
        response.headers["X-RateLimit-Remaining"] = str(remaining)
        return response
