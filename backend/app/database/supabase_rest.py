"""Backend-only Supabase PostgREST adapter for MultiDecode tables."""

from __future__ import annotations

from typing import Any

import requests

from app.database.config import get_supabase_secret_key, get_supabase_url


def _headers(extra: dict[str, str] | None = None) -> dict[str, str]:
    key = get_supabase_secret_key() or ""
    base = {
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
        "Accept": "application/json",
    }
    if extra:
        base.update(extra)
    return base


def _rest_url(table: str) -> str:
    base = get_supabase_url() or ""
    return f"{base}/rest/v1/{table}"


def probe_supabase_rest() -> dict[str, Any]:
    """Check if Supabase REST is reachable and required MultiDecode tables exist."""
    if not (get_supabase_url() and get_supabase_secret_key()):
        return {"configured": False, "connected": False, "status": "not_configured"}

    try:
        resp = requests.get(
            _rest_url("analysis_history"),
            params={"select": "id", "limit": "1"},
            headers=_headers(),
            timeout=5,
        )
        if resp.status_code == 200:
            return {"configured": True, "connected": True, "status": "connected"}
        # 404 or PGRST205 means project reachable & key valid, but SQL migration not run yet
        body_text = resp.text or ""
        if resp.status_code == 404 or "PGRST205" in body_text or "relation" in body_text.lower():
            return {
                "configured": True,
                "connected": False,
                "status": "migration_required",
            }
        if resp.status_code in {401, 403}:
            return {"configured": True, "connected": False, "status": "auth_error"}
        return {"configured": True, "connected": False, "status": "connection_error"}
    except Exception:
        return {"configured": True, "connected": False, "status": "connection_error"}


def rest_insert_analysis(
    history_payload: dict[str, Any],
    decoded_items: list[dict[str, Any]],
    activity_payload: dict[str, Any],
) -> dict[str, Any]:
    """Insert analysis_history, decoded_results, and activity_logs via Supabase REST."""
    resp = requests.post(
        _rest_url("analysis_history"),
        headers=_headers({"Prefer": "return=representation"}),
        json=history_payload,
        timeout=8,
    )
    resp.raise_for_status()
    rows = resp.json()
    if not rows:
        raise RuntimeError("No row returned from analysis_history insert.")
    created = rows[0]
    analysis_id = created["id"]

    created_results: list[dict[str, Any]] = []
    if decoded_items:
        formatted = [
            {
                "analysis_id": analysis_id,
                "result_type": str(item.get("result_type", "summary"))[:64],
                "result_content": item.get("result_content"),
                "metadata": item.get("metadata") or {},
            }
            for item in decoded_items
        ]
        r_res = requests.post(
            _rest_url("decoded_results"),
            headers=_headers({"Prefer": "return=representation"}),
            json=formatted,
            timeout=8,
        )
        r_res.raise_for_status()
        created_results = r_res.json()

    r_act = requests.post(
        _rest_url("activity_logs"),
        headers=_headers({"Prefer": "return=minimal"}),
        json=activity_payload,
        timeout=8,
    )
    r_act.raise_for_status()

    created["decoded_results"] = created_results
    return created


def rest_list_history(limit: int = 200) -> list[dict[str, Any]]:
    resp = requests.get(
        _rest_url("analysis_history"),
        params={
            "select": "id,filename,file_type,file_size,analysis_type,status,sha256,created_at",
            "order": "created_at.desc",
            "limit": str(limit),
        },
        headers=_headers(),
        timeout=8,
    )
    resp.raise_for_status()
    return resp.json()


def rest_get_history_detail(record_id: str) -> dict[str, Any] | None:
    resp = requests.get(
        _rest_url("analysis_history"),
        params={
            "id": f"eq.{record_id}",
            "select": "id,filename,file_type,file_size,analysis_type,status,sha256,created_at,decoded_results(id,analysis_id,result_type,result_content,metadata,created_at)",
        },
        headers=_headers(),
        timeout=8,
    )
    resp.raise_for_status()
    rows = resp.json()
    return rows[0] if rows else None


def rest_delete_history(record_id: str) -> bool:
    resp = requests.delete(
        _rest_url("analysis_history"),
        params={"id": f"eq.{record_id}"},
        headers=_headers({"Prefer": "return=representation"}),
        timeout=8,
    )
    resp.raise_for_status()
    deleted_rows = resp.json()
    return len(deleted_rows) > 0


def rest_list_activities(limit: int = 12) -> list[dict[str, Any]]:
    resp = requests.get(
        _rest_url("activity_logs"),
        params={
            "select": "id,activity_type,description,created_at",
            "order": "created_at.desc",
            "limit": str(limit),
        },
        headers=_headers(),
        timeout=8,
    )
    resp.raise_for_status()
    return resp.json()
