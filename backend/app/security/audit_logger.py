"""Structured security event logging with strict secret redaction."""

from __future__ import annotations

import logging
import threading
import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import Request

logger = logging.getLogger("multidecode.security")

_lock = threading.Lock()
_events: list[dict[str, Any]] = []
_MAX_EVENTS = 300

_SENSITIVE_KEYS = {
    "password",
    "pass",
    "secret",
    "token",
    "cookie",
    "authorization",
    "apikey",
    "api_key",
    "access_key",
    "key",
    "jwt",
    "session",
}


def get_client_ip(request: Request | None) -> str:
    """Extract client IP safely (respecting single leftmost X-Forwarded-For behind trusted proxy)."""
    if request is None:
        return "internal"
    forwarded = request.headers.get("x-forwarded-for", "").strip()
    if forwarded:
        first_ip = forwarded.split(",")[0].strip()
        if first_ip:
            return first_ip[:64]
    if request.client and request.client.host:
        return str(request.client.host)[:64]
    return "unknown"


def _sanitize_details(details: dict[str, Any] | None) -> dict[str, Any]:
    """Never log passwords, tokens, cookies, or secret keys."""
    if not details:
        return {}
    safe: dict[str, Any] = {}
    for k, v in list(details.items())[:16]:
        key_lower = str(k).lower()
        if any(bad in key_lower for bad in _SENSITIVE_KEYS):
            safe[str(k)] = "[REDACTED]"
        elif isinstance(v, (int, float, bool)) or v is None:
            safe[str(k)] = v
        else:
            safe[str(k)] = str(v).replace("\n", " ").replace("\r", " ")[:200]
    return safe


def log_security_event(
    *,
    event_type: str,
    severity: str = "medium",
    endpoint: str = "",
    method: str = "",
    client_ip: str = "unknown",
    message: str = "",
    details: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Record a sanitized security event in memory and structured Python logger."""
    record = {
        "id": str(uuid.uuid4()),
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "event_type": str(event_type)[:64],
        "severity": severity if severity in {"low", "medium", "high", "critical"} else "medium",
        "client_ip": str(client_ip)[:64],
        "method": str(method)[:12],
        "endpoint": str(endpoint)[:180],
        "message": str(message).replace("\n", " ").replace("\r", " ")[:240],
        "details": _sanitize_details(details),
    }

    with _lock:
        _events.insert(0, record)
        del _events[_MAX_EVENTS:]

    log_level = (
        logging.ERROR
        if record["severity"] in {"high", "critical"}
        else logging.WARNING
    )
    logger.log(
        log_level,
        "SECURITY_EVENT type=%s severity=%s ip=%s %s %s msg=%s",
        record["event_type"],
        record["severity"],
        record["client_ip"],
        record["method"],
        record["endpoint"],
        record["message"],
    )
    return record


def get_security_events(limit: int = 50, severity: str | None = None) -> list[dict[str, Any]]:
    safe_limit = max(1, min(limit, 200))
    with _lock:
        items = list(_events)
    if severity:
        items = [e for e in items if e["severity"] == severity]
    return items[:safe_limit]


def get_security_summary() -> dict[str, Any]:
    with _lock:
        items = list(_events)
    counts = {"low": 0, "medium": 0, "high": 0, "critical": 0}
    for item in items:
        sev = item.get("severity", "medium")
        if sev in counts:
            counts[sev] += 1
    return {
        "total_events": len(items),
        "by_severity": counts,
    }


def clear_security_events() -> None:
    with _lock:
        _events.clear()
