"""Authentication & Security Audit endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from pydantic import BaseModel, Field

from app.security.audit_logger import (
    get_client_ip,
    get_security_events,
    get_security_summary,
    log_security_event,
)
from app.security.auth import (
    SESSION_COOKIE_NAME,
    check_login_lockout,
    clear_failed_logins,
    clear_session_cookie,
    create_session_token,
    enforce_csrf_check,
    get_current_session,
    is_admin_auth_configured,
    record_failed_login,
    require_admin,
    revoke_session_token,
    set_session_cookie,
    verify_admin_secret,
)

router = APIRouter(tags=["Security & Auth"])


class AdminLoginRequest(BaseModel):
    access_key: str = Field(..., min_length=1, max_length=512)


@router.get("/api/auth/me")
def auth_status(request: Request):
    session = get_current_session(request)
    return {
        "authenticated": bool(session),
        "role": session.get("role") if session else "guest",
        "admin_auth_configured": is_admin_auth_configured(),
        "expires_at": session.get("exp") if session else None,
    }


@router.post("/api/auth/login")
def admin_login(payload: AdminLoginRequest, request: Request, response: Response):
    client_ip = get_client_ip(request)
    enforce_csrf_check(request)

    if not is_admin_auth_configured():
        raise HTTPException(
            status_code=503,
            detail="ยังไม่ได้ตั้งค่า ADMIN_ACCESS_KEY บนเซิร์ฟเวอร์ (กำหนดใน backend/.env หรือ Render Environment)",
        )

    lockout_remaining = check_login_lockout(client_ip)
    if lockout_remaining > 0:
        raise HTTPException(
            status_code=429,
            headers={"Retry-After": str(lockout_remaining)},
            detail=f"บัญชีถูกล็อกชั่วคราวเนื่องจากใส่รหัสผิดหลายครั้ง กรุณารอ {lockout_remaining} วินาที",
        )

    if not verify_admin_secret(payload.access_key):
        locked, info = record_failed_login(client_ip, request.url.path)
        if locked:
            raise HTTPException(
                status_code=429,
                headers={"Retry-After": str(info)},
                detail=f"ใส่รหัสผิดเกินจำนวนครั้งที่กำหนด ระบบล็อกชั่วคราว {info} วินาที",
            )
        raise HTTPException(
            status_code=401,
            detail=f"รหัสผู้ดูแลไม่ถูกต้อง (เหลือโอกาสอีก {info} ครั้งก่อนถูกล็อกชั่วคราว)",
        )

    clear_failed_logins(client_ip)
    token, session_payload = create_session_token(role="admin")
    set_session_cookie(response, request, token)

    log_security_event(
        event_type="auth_success",
        severity="low",
        endpoint=request.url.path,
        method="POST",
        client_ip=client_ip,
        message="Admin session established via HttpOnly cookie.",
    )

    return {
        "authenticated": True,
        "role": "admin",
        "expires_at": session_payload["exp"],
    }


@router.post("/api/auth/logout")
def admin_logout(request: Request, response: Response):
    enforce_csrf_check(request)
    token = request.cookies.get(SESSION_COOKIE_NAME)
    if token:
        revoke_session_token(token)
    clear_session_cookie(response, request)
    return {"authenticated": False, "role": "guest"}


@router.get("/api/security/events")
def security_events(
    limit: int = Query(default=50, ge=1, le=200),
    severity: str | None = Query(default=None),
    _admin: dict = Depends(require_admin),
):
    return {
        "summary": get_security_summary(),
        "events": get_security_events(limit=limit, severity=severity),
    }
