"""Repository & analytics service for analysis_history, decoded_results, and activity_logs."""

from __future__ import annotations

import threading
import uuid
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any

from sqlalchemy import desc, select

from app.database.config import (
    is_database_configured,
    is_sqlalchemy_configured,
    is_supabase_api_configured,
)
from app.database.models import ActivityLog, AnalysisHistory, DecodedResult
from app.database.session import get_db_session
from app.database.supabase_rest import (
    rest_delete_history,
    rest_get_history_detail,
    rest_insert_analysis,
    rest_list_activities,
    rest_list_history,
)

# Thread-safe in-memory store used ONLY when Supabase/PostgreSQL is not configured or tables not yet created.
# Starts completely empty (never seeded with synthetic/demo records).
_lock = threading.Lock()
_session_history: list[dict[str, Any]] = []
_session_activities: list[dict[str, Any]] = []
_MAX_SESSION_ITEMS = 200


def _serialize_db_history(
    row: AnalysisHistory, include_results: bool = False
) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "id": str(row.id),
        "filename": row.filename,
        "file_type": row.file_type,
        "file_size": row.file_size,
        "analysis_type": row.analysis_type,
        "status": row.status,
        "sha256": row.sha256,
        "created_at": row.created_at.isoformat(),
    }
    if include_results:
        payload["decoded_results"] = [
            {
                "id": str(res.id),
                "analysis_id": str(res.analysis_id),
                "result_type": res.result_type,
                "result_content": res.result_content,
                "metadata": res.result_metadata or {},
                "created_at": res.created_at.isoformat(),
            }
            for res in (row.decoded_results or [])
        ]
    return payload


def record_analysis(
    *,
    filename: str,
    file_type: str,
    file_size: int,
    analysis_type: str,
    status: str,
    sha256: str,
    decoded_results: list[dict[str, Any]] | None = None,
    activity_description: str | None = None,
) -> dict[str, Any]:
    """Persist an analysis event to Supabase (SQLAlchemy or REST) or session memory."""
    now = datetime.now(timezone.utc)
    results_input = decoded_results or []
    desc_text = activity_description or f"วิเคราะห์ {filename} ({analysis_type}) เสร็จสิ้น"

    if is_sqlalchemy_configured():
        try:
            with get_db_session() as db:
                if db is not None:
                    entry = AnalysisHistory(
                        filename=filename[:255],
                        file_type=file_type[:120],
                        file_size=max(0, int(file_size)),
                        analysis_type=analysis_type[:64],
                        status=status[:32],
                        sha256=sha256[:64],
                        created_at=now,
                    )
                    db.add(entry)
                    db.flush()

                    for item in results_input:
                        db.add(
                            DecodedResult(
                                analysis_id=entry.id,
                                result_type=str(item.get("result_type", "summary"))[:64],
                                result_content=item.get("result_content"),
                                result_metadata=item.get("metadata") or {},
                                created_at=now,
                            )
                        )

                    db.add(
                        ActivityLog(
                            activity_type=analysis_type[:64],
                            description=desc_text,
                            created_at=now,
                        )
                    )
                    db.flush()
                    return _serialize_db_history(entry, include_results=True)
        except Exception:
            pass

    if is_supabase_api_configured():
        try:
            return rest_insert_analysis(
                history_payload={
                    "filename": filename[:255],
                    "file_type": file_type[:120],
                    "file_size": max(0, int(file_size)),
                    "analysis_type": analysis_type[:64],
                    "status": status[:32],
                    "sha256": sha256[:64],
                },
                decoded_items=results_input,
                activity_payload={
                    "activity_type": analysis_type[:64],
                    "description": desc_text,
                },
            )
        except Exception:
            pass

    record_id = str(uuid.uuid4())
    serialized_results = [
        {
            "id": str(uuid.uuid4()),
            "analysis_id": record_id,
            "result_type": str(item.get("result_type", "summary"))[:64],
            "result_content": item.get("result_content"),
            "metadata": item.get("metadata") or {},
            "created_at": now.isoformat(),
        }
        for item in results_input
    ]

    record = {
        "id": record_id,
        "filename": filename[:255],
        "file_type": file_type[:120],
        "file_size": max(0, int(file_size)),
        "analysis_type": analysis_type[:64],
        "status": status[:32],
        "sha256": sha256[:64],
        "created_at": now.isoformat(),
        "decoded_results": serialized_results,
    }
    activity = {
        "id": str(uuid.uuid4()),
        "activity_type": analysis_type[:64],
        "description": desc_text,
        "severity": "warning" if status == "signal_flagged" else "success",
        "created_at": now.isoformat(),
    }

    with _lock:
        _session_history.insert(0, record)
        del _session_history[_MAX_SESSION_ITEMS:]
        _session_activities.insert(0, activity)
        del _session_activities[_MAX_SESSION_ITEMS:]

    return record


def _filter_history_rows(
    items: list[dict[str, Any]],
    *,
    analysis_type: str | None,
    status: str | None,
    search: str | None,
) -> list[dict[str, Any]]:
    filtered = items
    if analysis_type:
        filtered = [r for r in filtered if r.get("analysis_type") == analysis_type]
    if status:
        filtered = [r for r in filtered if r.get("status") == status]
    if search:
        q = search.lower()
        filtered = [
            r
            for r in filtered
            if q in str(r.get("filename", "")).lower()
            or q in str(r.get("sha256", "")).lower()
            or q in str(r.get("file_type", "")).lower()
        ]
    return filtered


def list_history(
    *,
    limit: int = 50,
    offset: int = 0,
    analysis_type: str | None = None,
    status: str | None = None,
    search: str | None = None,
) -> dict[str, Any]:
    """List analysis history records from Supabase or session memory."""
    safe_limit = max(1, min(limit, 200))
    safe_offset = max(0, offset)

    if is_sqlalchemy_configured():
        try:
            with get_db_session() as db:
                if db is not None:
                    stmt = select(AnalysisHistory).order_by(desc(AnalysisHistory.created_at))
                    rows = [_serialize_db_history(r) for r in db.scalars(stmt).all()]
                    filtered = _filter_history_rows(
                        rows, analysis_type=analysis_type, status=status, search=search
                    )
                    return {
                        "source": "supabase_postgresql",
                        "database_configured": True,
                        "total": len(filtered),
                        "items": filtered[safe_offset : safe_offset + safe_limit],
                    }
        except Exception:
            pass

    if is_supabase_api_configured():
        try:
            rows = rest_list_history(limit=200)
            filtered = _filter_history_rows(
                rows, analysis_type=analysis_type, status=status, search=search
            )
            return {
                "source": "supabase_postgresql",
                "database_configured": True,
                "total": len(filtered),
                "items": filtered[safe_offset : safe_offset + safe_limit],
            }
        except Exception:
            pass

    with _lock:
        items = [
            {k: v for k, v in item.items() if k != "decoded_results"}
            for item in _session_history
        ]

    filtered = _filter_history_rows(
        items, analysis_type=analysis_type, status=status, search=search
    )
    return {
        "source": "session_memory",
        "database_configured": is_database_configured(),
        "total": len(filtered),
        "items": filtered[safe_offset : safe_offset + safe_limit],
    }


def get_history_detail(record_id: str) -> dict[str, Any] | None:
    """Retrieve a single analysis record and its decoded_results."""
    if is_sqlalchemy_configured():
        try:
            uid = uuid.UUID(record_id)
            with get_db_session() as db:
                if db is not None:
                    row = db.get(AnalysisHistory, uid)
                    if row is None:
                        return None
                    return _serialize_db_history(row, include_results=True)
        except (ValueError, Exception):
            pass

    if is_supabase_api_configured():
        try:
            uuid.UUID(record_id)
            return rest_get_history_detail(record_id)
        except ValueError:
            return None
        except Exception:
            pass

    with _lock:
        for item in _session_history:
            if item["id"] == record_id:
                return dict(item)
    return None


def delete_history_record(record_id: str) -> bool:
    """Delete a record by ID from Supabase or session memory."""
    if is_sqlalchemy_configured():
        try:
            uid = uuid.UUID(record_id)
            with get_db_session() as db:
                if db is not None:
                    row = db.get(AnalysisHistory, uid)
                    if row is None:
                        return False
                    db.delete(row)
                    return True
        except (ValueError, Exception):
            pass

    if is_supabase_api_configured():
        try:
            uuid.UUID(record_id)
            return rest_delete_history(record_id)
        except ValueError:
            return False
        except Exception:
            pass

    with _lock:
        for idx, item in enumerate(_session_history):
            if item["id"] == record_id:
                del _session_history[idx]
                return True
    return False


def get_dashboard_analytics() -> dict[str, Any]:
    """Compute real analytics for the Overview Dashboard."""
    source = "session_memory"
    records: list[dict[str, Any]] = []
    activities: list[dict[str, Any]] = []

    if is_sqlalchemy_configured():
        try:
            with get_db_session() as db:
                if db is not None:
                    source = "supabase_postgresql"
                    rows = list(
                        db.scalars(
                            select(AnalysisHistory)
                            .order_by(desc(AnalysisHistory.created_at))
                            .limit(500)
                        ).all()
                    )
                    records = [_serialize_db_history(r) for r in rows]
                    act_rows = list(
                        db.scalars(
                            select(ActivityLog)
                            .order_by(desc(ActivityLog.created_at))
                            .limit(12)
                        ).all()
                    )
                    activities = [
                        {
                            "id": str(a.id),
                            "activity_type": a.activity_type,
                            "description": a.description,
                            "severity": "info",
                            "created_at": a.created_at.isoformat(),
                        }
                        for a in act_rows
                    ]
        except Exception:
            source = "session_memory"

    if source == "session_memory" and is_supabase_api_configured():
        try:
            records = rest_list_history(limit=500)
            raw_acts = rest_list_activities(limit=12)
            activities = [
                {
                    "id": a["id"],
                    "activity_type": a["activity_type"],
                    "description": a["description"],
                    "severity": "info",
                    "created_at": a["created_at"],
                }
                for a in raw_acts
            ]
            source = "supabase_postgresql"
        except Exception:
            source = "session_memory"

    if source == "session_memory":
        with _lock:
            records = [
                {k: v for k, v in item.items() if k != "decoded_results"}
                for item in _session_history
            ]
            activities = list(_session_activities[:12])

    total_files = len(records)
    images_analyzed = sum(
        1
        for r in records
        if r["file_type"].startswith("image/")
        or "image" in r["analysis_type"].lower()
        or "ภาพ" in r["analysis_type"]
    )
    audio_analyzed = sum(
        1
        for r in records
        if r["file_type"].startswith("audio/")
        or "audio" in r["analysis_type"].lower()
        or "เสียง" in r["analysis_type"]
    )
    signals_flagged = sum(1 for r in records if r["status"] == "signal_flagged")
    forensics_count = sum(
        1
        for r in records
        if "forensics" in r["analysis_type"].lower()
        or "นิติวิทยาศาสตร์" in r["analysis_type"]
    )
    stego_count = sum(
        1
        for r in records
        if "stego" in r["analysis_type"].lower()
        or "ข้อมูลซ่อน" in r["analysis_type"]
    )

    today = datetime.now(timezone.utc).date()
    day_buckets: dict[str, dict[str, int]] = {}
    day_labels: list[tuple[str, str]] = []
    for delta in range(6, -1, -1):
        d = today - timedelta(days=delta)
        key = d.isoformat()
        day_labels.append((key, d.strftime("%a")))
        day_buckets[key] = {"images": 0, "audio": 0, "forensics": 0, "other": 0}

    for r in records:
        created_day = str(r["created_at"])[:10]
        if created_day in day_buckets:
            atype = r["analysis_type"].lower()
            if "image" in atype or "ภาพ" in r["analysis_type"] or r["file_type"].startswith("image/"):
                day_buckets[created_day]["images"] += 1
            elif "audio" in atype or "เสียง" in r["analysis_type"] or r["file_type"].startswith("audio/"):
                day_buckets[created_day]["audio"] += 1
            elif "forensics" in atype or "นิติวิทยาศาสตร์" in r["analysis_type"]:
                day_buckets[created_day]["forensics"] += 1
            else:
                day_buckets[created_day]["other"] += 1

    timeline_7d = [
        {"day": label, **day_buckets[key]} for key, label in day_labels
    ]

    dist_counts: dict[str, int] = defaultdict(int)
    for r in records:
        ft = r["file_type"].lower()
        at = r["analysis_type"].lower()
        if "stego" in at or "ข้อมูลซ่อน" in r["analysis_type"]:
            dist_counts["ตรวจข้อมูลซ่อน (Stego)"] += 1
        elif ft.startswith("image/") or "image" in at or "ภาพ" in r["analysis_type"]:
            dist_counts["ไฟล์ภาพ"] += 1
        elif ft.startswith("audio/") or "audio" in at or "เสียง" in r["analysis_type"]:
            dist_counts["ไฟล์เสียง"] += 1
        elif "cipher" in at or "ถอดรหัส" in r["analysis_type"]:
            dist_counts["ถอดรหัสข้อความ"] += 1
        else:
            dist_counts["ไบนารี / ตรวจไฟล์เชิงลึก"] += 1

    color_map = {
        "ไฟล์ภาพ": "#38BDF8",
        "ไฟล์เสียง": "#8B5CF6",
        "ไบนารี / ตรวจไฟล์เชิงลึก": "#22C55E",
        "ตรวจข้อมูลซ่อน (Stego)": "#F59E0B",
        "ถอดรหัสข้อความ": "#EC4899",
    }
    file_distribution = [
        {"name": name, "value": count, "color": color_map.get(name, "#94A3B8")}
        for name, count in dist_counts.items()
        if count > 0
    ]

    return {
        "source": source,
        "database_configured": is_database_configured(),
        "stats": {
            "total_files": total_files,
            "images_analyzed": images_analyzed,
            "audio_analyzed": audio_analyzed,
            "hidden_signals_flagged": signals_flagged,
            "forensics_analyzed": forensics_count,
            "stego_analyzed": stego_count,
        },
        "timeline_7d": timeline_7d,
        "file_distribution": file_distribution,
        "recent_history": records[:10],
        "recent_activities": activities[:8],
    }
