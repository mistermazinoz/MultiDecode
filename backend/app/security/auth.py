"""Backend authentication, signed HttpOnly sessions, brute-force lockout, and CSRF defense."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import threading
import time
from typing import Any

from fastapi import HTTPException, Request, Response

from app.security.audit_logger import get_client_ip, log_security_event

SESSION_COOKIE_NAME = "multidecode_session"
SESSION_TTL_SECONDS = int(os.getenv("SESSION_TTL_SECONDS", str(8 * 3600)))

# Brute-force protection parameters
MAX_FAILED_LOGINS = int(os.getenv("MAX_FAILED_LOGINS", "5"))
LOCKOUT_SECONDS = int(os.getenv("LOGIN_LOCKOUT_SECONDS", "900"))  # 15 minutes
FAILURE_WINDOW_SECONDS = 600

# Ephemeral strong secret fallback if SESSION_SECRET is not set in env (never hardcoded!)
_EPHEMERAL_SECRET = secrets.token_bytes(32)

_auth_lock = threading.Lock()
_failed_attempts: dict[str, list[float]] = {}
_locked_until: dict[str, float] = {}
_revoked_jtis: dict[str, float] = {}


def reset_auth_security_state() -> None:
    """Clear login failure/lockout/revocation state (for automated tests)."""
    with _auth_lock:
        _failed_attempts.clear()
        _locked_until.clear()
        _revoked_jtis.clear()


def _get_signing_key() -> bytes:
    configured = os.getenv("SESSION_SECRET", "").strip()
    if configured:
        return hashlib.sha256(configured.encode("utf-8")).digest()
    return _EPHEMERAL_SECRET


def get_allowed_origins() -> list[str]:
    raw = os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    )
    return [o.strip().rstrip("/") for o in raw.split(",") if o.strip() and o.strip() != "*"]


def is_admin_auth_configured() -> bool:
    return bool(
        os.getenv("ADMIN_ACCESS_KEY", "").strip()
        or os.getenv("ADMIN_PASSWORD_HASH", "").strip()
    )


def verify_admin_secret(candidate: str) -> bool:
    """Constant-time verification against ADMIN_PASSWORD_HASH (PBKDF2) or ADMIN_ACCESS_KEY."""
    if not candidate or len(candidate) > 512:
        return False

    pbkdf2_spec = os.getenv("ADMIN_PASSWORD_HASH", "").strip()
    if pbkdf2_spec:
        # Expected format: pbkdf2_sha256$<iterations>$<salt_hex>$<hash_hex>
        parts = pbkdf2_spec.split("$")
        if len(parts) == 4 and parts[0] == "pbkdf2_sha256":
            try:
                iterations = int(parts[1])
                salt = bytes.fromhex(parts[2])
                expected = bytes.fromhex(parts[3])
                derived = hashlib.pbkdf2_hmac(
                    "sha256", candidate.encode("utf-8"), salt, iterations
                )
                return hmac.compare_digest(derived, expected)
            except ValueError:
                return False

    env_key = os.getenv("ADMIN_ACCESS_KEY", "").strip()
    if not env_key:
        return False

    # Compare SHA-256 digests via constant-time compare_digest to avoid length leaks
    cand_digest = hashlib.sha256(candidate.encode("utf-8")).digest()
    key_digest = hashlib.sha256(env_key.encode("utf-8")).digest()
    return hmac.compare_digest(cand_digest, key_digest)


def check_login_lockout(client_ip: str) -> int:
    """Return remaining lockout seconds if locked out, otherwise 0."""
    now = time.monotonic()
    with _auth_lock:
        until = _locked_until.get(client_ip, 0.0)
        if until > now:
            return max(1, int(until - now) + 1)
        if client_ip in _locked_until:
            del _locked_until[client_ip]
    return 0


def record_failed_login(client_ip: str, endpoint: str) -> tuple[bool, int]:
    """Track failed login attempt; returns (is_now_locked, remaining_attempts_or_cooldown)."""
    now = time.monotonic()
    with _auth_lock:
        recent = [
            ts for ts in _failed_attempts.get(client_ip, []) if now - ts <= FAILURE_WINDOW_SECONDS
        ]
        recent.append(now)
        _failed_attempts[client_ip] = recent

        if len(recent) >= MAX_FAILED_LOGINS:
            _locked_until[client_ip] = now + LOCKOUT_SECONDS
            _failed_attempts.pop(client_ip, None)
            log_security_event(
                event_type="auth_lockout",
                severity="high",
                endpoint=endpoint,
                method="POST",
                client_ip=client_ip,
                message=f"IP locked out for {LOCKOUT_SECONDS}s after {MAX_FAILED_LOGINS} failed logins.",
                details={"lockout_seconds": LOCKOUT_SECONDS},
            )
            return True, LOCKOUT_SECONDS

        remaining = MAX_FAILED_LOGINS - len(recent)
        log_security_event(
            event_type="auth_failed",
            severity="medium",
            endpoint=endpoint,
            method="POST",
            client_ip=client_ip,
            message="Failed admin login attempt.",
            details={"remaining_attempts": remaining},
        )
        return False, remaining


def clear_failed_logins(client_ip: str) -> None:
    with _auth_lock:
        _failed_attempts.pop(client_ip, None)
        _locked_until.pop(client_ip, None)


def create_session_token(role: str = "admin") -> tuple[str, dict[str, Any]]:
    now = int(time.time())
    payload = {
        "sub": "multidecode_operator",
        "role": role,
        "iat": now,
        "exp": now + SESSION_TTL_SECONDS,
        "jti": secrets.token_hex(16),
    }
    raw_json = json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    b64_payload = base64.urlsafe_b64encode(raw_json).decode("ascii").rstrip("=")
    sig = hmac.new(_get_signing_key(), b64_payload.encode("ascii"), hashlib.sha256).digest()
    b64_sig = base64.urlsafe_b64encode(sig).decode("ascii").rstrip("=")
    return f"{b64_payload}.{b64_sig}", payload


def verify_session_token(token: str | None) -> dict[str, Any] | None:
    if not token or "." not in token or len(token) > 1024:
        return None
    parts = token.split(".")
    if len(parts) != 2:
        return None
    b64_payload, b64_sig = parts

    expected_sig = hmac.new(
        _get_signing_key(), b64_payload.encode("ascii"), hashlib.sha256
    ).digest()
    expected_b64 = base64.urlsafe_b64encode(expected_sig).decode("ascii").rstrip("=")
    if not hmac.compare_digest(b64_sig, expected_b64):
        return None

    try:
        padded = b64_payload + "=" * (-len(b64_payload) % 4)
        payload = json.loads(base64.urlsafe_b64decode(padded).decode("utf-8"))
    except Exception:
        return None

    now = int(time.time())
    if not isinstance(payload, dict):
        return None
    if int(payload.get("exp", 0)) <= now:
        return None

    jti = str(payload.get("jti", ""))
    with _auth_lock:
        # Opportunistically prune expired revocations
        expired_keys = [k for k, exp_ts in _revoked_jtis.items() if exp_ts <= now]
        for k in expired_keys:
            del _revoked_jtis[k]
        if jti and jti in _revoked_jtis:
            return None

    return payload


def revoke_session_token(token: str | None) -> None:
    payload = verify_session_token(token)
    if not payload:
        return
    jti = str(payload.get("jti", ""))
    exp = float(payload.get("exp", time.time() + SESSION_TTL_SECONDS))
    if jti:
        with _auth_lock:
            _revoked_jtis[jti] = exp


def _cookie_security_flags(request: Request) -> tuple[bool, str]:
    """Use Secure + SameSite=None on HTTPS/production (for Vercel->Render), Lax on local HTTP."""
    is_prod = os.getenv("APP_ENV", "development").lower() == "production"
    proto = request.headers.get("x-forwarded-proto", request.url.scheme).lower()
    is_https = is_prod or proto == "https"
    if is_https:
        return True, "none"
    return False, "lax"


def set_session_cookie(response: Response, request: Request, token: str) -> None:
    secure_flag, samesite_val = _cookie_security_flags(request)
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        max_age=SESSION_TTL_SECONDS,
        httponly=True,
        secure=secure_flag,
        samesite=samesite_val,
        path="/",
    )


def clear_session_cookie(response: Response, request: Request) -> None:
    secure_flag, samesite_val = _cookie_security_flags(request)
    response.delete_cookie(
        key=SESSION_COOKIE_NAME,
        httponly=True,
        secure=secure_flag,
        samesite=samesite_val,
        path="/",
    )


def enforce_csrf_check(request: Request) -> None:
    """Validate Origin (if present) and require custom X-Requested-With header on state-changing routes."""
    if request.method in {"GET", "HEAD", "OPTIONS"}:
        return

    origin = request.headers.get("origin", "").strip().rstrip("/")
    allowed = get_allowed_origins()
    if origin and origin not in allowed:
        log_security_event(
            event_type="csrf_blocked",
            severity="high",
            endpoint=request.url.path,
            method=request.method,
            client_ip=get_client_ip(request),
            message="Blocked state-changing request from untrusted Origin.",
            details={"origin": origin},
        )
        raise HTTPException(
            status_code=403,
            detail="คำขอถูกปฏิเสธเนื่องจาก Origin ไม่ได้รับอนุญาต (CSRF Protection)",
        )

    # Require custom non-simple header when Origin is sent by a browser
    if origin and not request.headers.get("x-requested-with"):
        log_security_event(
            event_type="csrf_blocked",
            severity="high",
            endpoint=request.url.path,
            method=request.method,
            client_ip=get_client_ip(request),
            message="Missing X-Requested-With anti-CSRF header on cross-origin mutation.",
        )
        raise HTTPException(
            status_code=403,
            detail="คำขอขาดส่วนหัวป้องกัน CSRF (X-Requested-With)",
        )


def get_current_session(request: Request) -> dict[str, Any] | None:
    token = request.cookies.get(SESSION_COOKIE_NAME)
    return verify_session_token(token)


def require_admin(request: Request) -> dict[str, Any]:
    """FastAPI dependency enforcing authenticated Admin session & CSRF defense."""
    client_ip = get_client_ip(request)
    enforce_csrf_check(request)

    if not is_admin_auth_configured():
        log_security_event(
            event_type="unauthorized_access",
            severity="medium",
            endpoint=request.url.path,
            method=request.method,
            client_ip=client_ip,
            message="Protected action blocked: ADMIN_ACCESS_KEY not configured on server.",
        )
        raise HTTPException(
            status_code=403,
            detail="ระบบป้องกันการแก้ไข/ลบข้อมูลเปิดทำงานอยู่ กรุณาตั้งค่า ADMIN_ACCESS_KEY บนเซิร์ฟเวอร์และเข้าสู่ระบบผู้ดูแลก่อน",
        )

    session = get_current_session(request)
    if not session or session.get("role") != "admin":
        log_security_event(
            event_type="unauthorized_access",
            severity="high",
            endpoint=request.url.path,
            method=request.method,
            client_ip=client_ip,
            message="Unauthorized attempt to access protected admin endpoint.",
        )
        raise HTTPException(
            status_code=401,
            detail="ต้องเข้าสู่ระบบผู้ดูแล (Admin) ก่อนดำเนินการนี้",
        )
    return session
