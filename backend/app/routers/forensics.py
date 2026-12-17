"""FastAPI router for Digital File Forensics endpoints."""

from __future__ import annotations

from fastapi import APIRouter, File, UploadFile

from app.services.forensics_service import analyze_file_forensics
from app.services.history_service import record_analysis
from app.utils.file_security import compute_hashes, read_validated_upload

router = APIRouter(prefix="/api/forensics", tags=["File Forensics"])


@router.post("/analyze")
async def forensics_analyze(file: UploadFile = File(...)):
    safe_name, data = await read_validated_upload(file, allowed_extensions=None)
    result = analyze_file_forensics(safe_name, data)

    ext_mismatch = result["extension_validation"]["status"] == "mismatch"
    appended_found = bool(result["appended_data"]["detected"])
    flagged = ext_mismatch or appended_found

    decoded_items = []
    if appended_found:
        decoded_items.append(
            {
                "result_type": "appended_data",
                "result_content": result["appended_data"]["trailing_preview"]["ascii"]
                if result["appended_data"].get("trailing_preview")
                else None,
                "metadata": {
                    "trailing_bytes_count": result["appended_data"]["trailing_bytes_count"],
                    "eof_offset": result["appended_data"]["eof_offset"],
                    "embedded_signature": result["appended_data"]["embedded_signature"],
                },
            }
        )

    record = record_analysis(
        filename=safe_name,
        file_type=result["signature"]["mime_type"],
        file_size=result["file_size"],
        analysis_type="นิติวิทยาศาสตร์ไฟล์",
        status="signal_flagged" if flagged else "completed",
        sha256=result["hashes"]["sha256"],
        decoded_results=decoded_items,
        activity_description=(
            f"ตรวจสอบไฟล์ {safe_name} ({result['signature']['format']})"
            + (" — พบนามสกุลไม่ตรงหรือข้อมูลต่อท้ายไฟล์" if flagged else "")
        ),
    )
    result["history_id"] = record["id"]
    return result


@router.post("/hash")
async def forensics_hash(file: UploadFile = File(...)):
    safe_name, data = await read_validated_upload(file, allowed_extensions=None)
    return {
        "filename": safe_name,
        "file_size": len(data),
        "hashes": compute_hashes(data),
    }
