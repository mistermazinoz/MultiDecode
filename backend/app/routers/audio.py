"""FastAPI router for Audio Analysis endpoints."""

from __future__ import annotations

from fastapi import APIRouter, File, UploadFile

from app.services.audio_service import (
    ALLOWED_AUDIO_EXTENSIONS,
    analyze_audio_bytes,
    decode_audio_morse_only,
    get_audio_spectrogram_only,
)
from app.services.history_service import record_analysis
from app.utils.file_security import read_validated_upload

router = APIRouter(prefix="/api/audio", tags=["Audio Analysis"])


@router.post("/analyze")
async def analyze_audio(file: UploadFile = File(...)):
    safe_name, data = await read_validated_upload(
        file, allowed_extensions=ALLOWED_AUDIO_EXTENSIONS
    )
    result = analyze_audio_bytes(safe_name, data)

    morse_found = bool(result["morse"].get("signal_found"))
    lsb_flagged = (
        result["lsb"]["detection_assessment"]["status"] == "candidate_signal"
    )
    signal_flagged = morse_found or lsb_flagged

    decoded_items = []
    if morse_found:
        decoded_items.append(
            {
                "result_type": "audio_morse",
                "result_content": result["morse"].get("decoded_text"),
                "metadata": {
                    "frequency_hz": result["morse"].get("detected_frequency_hz"),
                    "wpm": result["morse"].get("estimated_wpm"),
                    "morse_sequence": result["morse"].get("morse_sequence"),
                },
            }
        )
    if lsb_flagged:
        decoded_items.append(
            {
                "result_type": "audio_lsb",
                "result_content": result["lsb"]["extracted_text"][:1000],
                "metadata": result["lsb"]["sample_lsb_stats"],
            }
        )

    record = record_analysis(
        filename=safe_name,
        file_type=result["mime_type"],
        file_size=result["file_size"],
        analysis_type="วิเคราะห์ไฟล์เสียง",
        status="signal_flagged" if signal_flagged else "completed",
        sha256=result["hashes"]["sha256"],
        decoded_results=decoded_items,
        activity_description=(
            f"วิเคราะห์เสียง {safe_name} ({result['metadata'].get('duration')} วินาที @ "
            f"{result['metadata'].get('sample_rate')}Hz)"
            + (" — ตรวจพบสัญญาณมอร์สหรือ LSB" if signal_flagged else "")
        ),
    )
    result["history_id"] = record["id"]
    return result


@router.post("/spectrogram")
async def audio_spectrogram(file: UploadFile = File(...)):
    safe_name, data = await read_validated_upload(
        file, allowed_extensions=ALLOWED_AUDIO_EXTENSIONS
    )
    return get_audio_spectrogram_only(safe_name, data)


@router.post("/morse/decode")
async def audio_morse_decode(file: UploadFile = File(...)):
    safe_name, data = await read_validated_upload(
        file, allowed_extensions=ALLOWED_AUDIO_EXTENSIONS
    )
    return decode_audio_morse_only(safe_name, data)
