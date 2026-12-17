"""FastAPI router for dedicated Image & Audio Steganography extraction."""

from __future__ import annotations

from fastapi import APIRouter, File, Form, UploadFile

from app.services.audio_service import ALLOWED_AUDIO_EXTENSIONS, extract_audio_lsb_only
from app.services.history_service import record_analysis
from app.services.image_service import ALLOWED_IMAGE_EXTENSIONS, extract_image_lsb_only
from app.utils.file_security import read_validated_upload

router = APIRouter(prefix="/api/steganography", tags=["Steganography"])


@router.post("/image/extract")
async def extract_image_stego(
    file: UploadFile = File(...),
    channels: str = Form(default="R,G,B"),
    bits_per_channel: int = Form(default=1),
    bit_order: str = Form(default="msb-first"),
    stop_at_null: bool = Form(default=True),
):
    safe_name, data = await read_validated_upload(
        file, allowed_extensions=ALLOWED_IMAGE_EXTENSIONS
    )
    channel_list = [c.strip().upper() for c in channels.split(",") if c.strip()]
    result = extract_image_lsb_only(
        safe_name,
        data,
        channels=channel_list,
        bits_per_channel=bits_per_channel,
        bit_order=bit_order,
        stop_at_null=stop_at_null,
    )

    flagged = result["lsb"]["detection_assessment"]["status"] == "candidate_signal"
    record = record_analysis(
        filename=safe_name,
        file_type=f"image/{result['format'].lower()}",
        file_size=len(data),
        analysis_type="ตรวจข้อมูลซ่อน (ภาพ)",
        status="signal_flagged" if flagged else "clean_no_match",
        sha256=result["hashes"]["sha256"],
        decoded_results=[
            {
                "result_type": "image_stego_lsb",
                "result_content": result["lsb"]["extracted_text"][:1000]
                if flagged
                else None,
                "metadata": {
                    "channels": result["lsb"]["channels_used"],
                    "bits_per_channel": bits_per_channel,
                    "bit_order": bit_order,
                },
            }
        ],
        activity_description=f"สแกนบิต LSB ภาพ {safe_name} (ช่องสี {channels})",
    )
    result["history_id"] = record["id"]
    return result


@router.post("/audio/extract")
async def extract_audio_stego(
    file: UploadFile = File(...),
    bit_order: str = Form(default="msb-first"),
    stop_at_null: bool = Form(default=True),
):
    safe_name, data = await read_validated_upload(
        file, allowed_extensions=ALLOWED_AUDIO_EXTENSIONS
    )
    result = extract_audio_lsb_only(
        safe_name,
        data,
        bit_order=bit_order,
        stop_at_null=stop_at_null,
    )

    flagged = result["lsb"]["detection_assessment"]["status"] == "candidate_signal"
    record = record_analysis(
        filename=safe_name,
        file_type="audio/pcm",
        file_size=len(data),
        analysis_type="ตรวจข้อมูลซ่อน (เสียง)",
        status="signal_flagged" if flagged else "clean_no_match",
        sha256=result["hashes"]["sha256"],
        decoded_results=[
            {
                "result_type": "audio_stego_lsb",
                "result_content": result["lsb"]["extracted_text"][:1000]
                if flagged
                else None,
                "metadata": result["lsb"]["sample_lsb_stats"],
            }
        ],
        activity_description=f"สแกนบิต PCM LSB เสียง {safe_name}",
    )
    result["history_id"] = record["id"]
    return result
