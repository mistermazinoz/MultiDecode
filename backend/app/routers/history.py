"""FastAPI router for Analysis History and Dashboard Analytics."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query

from app.services.history_service import (
    delete_history_record,
    get_dashboard_analytics,
    get_history_detail,
    list_history,
)

router = APIRouter(tags=["History & Dashboard"])


@router.get("/api/dashboard/stats")
def dashboard_stats():
    return get_dashboard_analytics()


@router.get("/api/history")
def get_history(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    analysis_type: str | None = Query(default=None),
    status: str | None = Query(default=None),
    search: str | None = Query(default=None),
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
    item = get_history_detail(record_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Analysis record not found.")
    return item


@router.delete("/api/history/{record_id}")
def remove_history_item(record_id: str):
    deleted = delete_history_record(record_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Analysis record not found.")
    return {"deleted": True, "id": record_id}
