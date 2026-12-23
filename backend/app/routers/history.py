"""FastAPI router for Analysis History and Dashboard Analytics (Access-Controlled)."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request

from app.security.audit_logger import get_client_ip, log_security_event
from app.security.auth import require_admin
from app.services.history_service import (
    delete_history_record,
    get_dashboard_analytics,
    get_history_detail,
    list_history,
)

router = APIRouter(tags=["History & Dashboard"])


def _validate_uuid(record_id: str) -> str:
    try:
        return str(uuid.UUID(record_id))
    except ValueError as exc:
        raise HTTPException(
            status_code=400, detail="รูปแบบรหัสรายการ (UUID) ไม่ถูกต้อง"
        ) from exc


@router.get("/api/dashboard/stats")
def dashboard_stats():
    return get_dashboard_analytics()


@router.get("/api/history")
def get_history(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    analysis_type: str | None = Query(default=None, max_length=64),
    status: str | None = Query(default=None, max_length=32),
    search: str | None = Query(default=None, max_length=100),
):
    return list_history(
        limit=limit,
        offset=offset,
        analysis_type=analysis_type,
        status=status,
        search=search,
    )


@router.get("/api/history/{record_id}")
def get_history_item(record_id: str):
    safe_id = _validate_uuid(record_id)
    item = get_history_detail(safe_id)
    if item is None:
        raise HTTPException(status_code=404, detail="ไม่พบรายการประวัติที่ระบุ")
    return item


@router.delete("/api/history/{record_id}")
def remove_history_item(
    record_id: str,
    request: Request,
    _admin: dict = Depends(require_admin),
):
    """Destructive record deletion requires authenticated Admin session + CSRF check."""
    safe_id = _validate_uuid(record_id)
    deleted = delete_history_record(safe_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="ไม่พบรายการประวัติที่ระบุ")

    log_security_event(
        event_type="record_deleted",
        severity="low",
        endpoint=f"/api/history/{safe_id}",
        method="DELETE",
        client_ip=get_client_ip(request),
        message=f"Admin deleted analysis record {safe_id}.",
        details={"record_id": safe_id},
    )
    return {"deleted": True, "id": safe_id}
