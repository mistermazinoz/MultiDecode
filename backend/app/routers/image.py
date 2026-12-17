"""FastAPI router for Image Analysis endpoints."""

from __future__ import annotations

from fastapi import APIRouter, File, Form, UploadFile

from app.services.history_service import record_analysis
from app.services.image_service import (
    ALLOWED_IMAGE_EXTENSIONS,
    analyze_image_bytes,
    extract_image_lsb_only,
    get_image_metadata_only,
)
from app.utils.file_security import compute_hashes, read_validated_upload

router = APIRouter(prefix="/api/image", tags=["Image Analysis"])


def _parse_channels(raw: str) -> list[str]:
    return [part.strip().upper() for part in raw.split(",") if part.strip()]


@router.post("/analyze")
async def analyze_image(
    file: UploadFile = File(...),
    channels: str = Form(default="R,G,B"),
    bits_per_channel: int = Form(default=1),
    bit_order: str = Form(default="msb-first"),
    stop_at_null: bool = Form(default=True),
):
    safe_name, data = await read_validated_upload(
        file, allowed_extensions=ALLOWED_IMAGE_EXTENSIONS
    )
    result = analyze_image_bytes(
        safe_name,
        data,
        channels=_parse_channels(channels),
        bits_per_channel=bits_per_channel,
        bit_order=bit_order,
        stop_at_null=stop_at_null,
    )

    signal_flagged = (
        result["lsb"]["detection_assessment"]["status"] == "candidate_signal"
    )
    record = record_analysis(
        filename=safe_name,
        file_type=result["mime_type"],
        file_size=result["file_size"],
        analysis_type="วิเคราะห์ไฟล์ภาพ",
        status="signal_flagged" if signal_flagged else "completed",
        sha256=result["hashes"]["sha256"],
        decoded_results=[
            {
                "result_type": "image_lsb",
                "result_content": result["lsb"]["extracted_text"][:1000]
                if signal_flagged
                else None,
                "metadata": {
                    "dimensions": result["dimensions"],
                    "format": result["format"],
                    "color_mode": result["color_mode"],
                    "exif_count": len(result["exif"]),
                    "lsb_status": result["lsb"]["detection_assessment"]["status"],
                },
            }
        ],
        activity_description=(
            f"วิเคราะห์ภาพ {safe_name} ({result['dimensions']['width']}x{result['dimensions']['height']} {result['format']})"
            + (" — พบสัญญาณบิต LSB ต้องสงสัย" if signal_flagged else "")
        ),
    )
    result["history_id"] = record["id"]
    return result


@router.post("/metadata")
async def image_metadata(file: UploadFile = File(...)):
    safe_name, data = await read_validated_upload(
        file, allowed_extensions=ALLOWED_IMAGE_EXTENSIONS
    )
    return get_image_metadata_only(safe_name, data)


@router.post("/hash")
async def image_hash(file: UploadFile = File(...)):
    safe_name, data = await read_validated_upload(
        file, allowed_extensions=ALLOWED_IMAGE_EXTENSIONS
    )
    return {
        "filename": safe_name,
        "file_size": len(data),
        "hashes": compute_hashes(data),
    }


@router.post("/lsb/extract")
async def image_lsb_extract(
    file: UploadFile = File(...),
    channels: str = Form(default="R,G,B"),
    bits_per_channel: int = Form(default=1),
    bit_order: str = Form(default="msb-first"),
    stop_at_null: bool = Form(default=True),
):
    safe_name, data = await read_validated_upload(
        file, allowed_extensions=ALLOWED_IMAGE_EXTENSIONS
    )
    return extract_image_lsb_only(
        safe_name,
        data,
        channels=_parse_channels(channels),
        bits_per_channel=bits_per_channel,
        bit_order=bit_order,
        stop_at_null=stop_at_null,
    )
