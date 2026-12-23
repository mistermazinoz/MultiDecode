"""Image digital forensics and deterministic LSB steganography extraction service."""

from __future__ import annotations

import re
from typing import Any

import numpy as np
from fastapi import HTTPException
from PIL import ExifTags, Image, UnidentifiedImageError

from app.utils.file_security import (
    bytes_to_hex_preview,
    compute_hashes,
    format_hex_rows,
    get_extension,
    managed_temp_file,
)

ALLOWED_IMAGE_EXTENSIONS = ("png", "jpg", "jpeg", "bmp", "tiff", "webp")
ALLOWED_PILLOW_FORMATS = {"PNG", "JPEG", "BMP", "TIFF", "WEBP"}

# Guard against decompression bomb / pixel-flood DoS attacks (max 25 megapixels)
Image.MAX_IMAGE_PIXELS = 25_000_000

_PRINTABLE_SEQ_RE = re.compile(r"[\x20-\x7e\t\r\n]{6,}")


def _sanitize_meta_value(value: Any) -> Any:
    """Convert EXIF/Pillow metadata values into safe JSON-serializable representations."""
    if value is None or isinstance(value, (bool, int, float)):
        return value
    if isinstance(value, bytes):
        try:
            decoded = value.decode("utf-8").strip("\x00")
            return decoded[:500]
        except UnicodeDecodeError:
            return f"<{len(value)} bytes: {value[:24].hex()}>"
    if isinstance(value, str):
        return value.replace("\x00", "")[:1000]
    if isinstance(value, (list, tuple)):
        return [_sanitize_meta_value(v) for v in value[:32]]
    if isinstance(value, dict):
        return {str(k): _sanitize_meta_value(v) for k, v in list(value.items())[:64]}
    # Pillow IFDRational and similar numeric types
    try:
        return round(float(value), 6)
    except Exception:
        return str(value)[:500]


def _extract_exif_and_chunks(img: Image.Image) -> tuple[dict[str, Any], dict[str, Any]]:
    exif_dict: dict[str, Any] = {}
    try:
        raw_exif = img.getexif()
        if raw_exif:
            for tag_id, val in raw_exif.items():
                tag_name = ExifTags.TAGS.get(tag_id, f"Tag_{tag_id}")
                if tag_name == "GPSInfo" and isinstance(val, dict):
                    gps_data = {
                        ExifTags.GPSTAGS.get(k, str(k)): _sanitize_meta_value(v)
                        for k, v in val.items()
                    }
                    exif_dict["GPSInfo"] = gps_data
                else:
                    exif_dict[str(tag_name)] = _sanitize_meta_value(val)
    except Exception:
        pass

    text_chunks: dict[str, Any] = {}
    for key, val in (img.info or {}).items():
        if key in {"exif", "icc_profile", "photoshop", "xmp"}:
            if isinstance(val, (bytes, bytearray)):
                text_chunks[key] = f"<{len(val)} bytes binary profile>"
            else:
                text_chunks[key] = _sanitize_meta_value(val)
        else:
            text_chunks[str(key)] = _sanitize_meta_value(val)

    return exif_dict, text_chunks


def _open_verified_image(data: bytes, ext: str) -> tuple[Image.Image, dict[str, Any]]:
    """Open image via temporary file and verify format & integrity safely."""
    with managed_temp_file(data, suffix=f".{ext}" if ext else "") as tmp_path:
        try:
            with Image.open(tmp_path) as opened:
                img_format = (opened.format or "").upper()
                if img_format not in ALLOWED_PILLOW_FORMATS:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Unsupported or mismatched image format '{img_format or 'unknown'}'.",
                    )
                opened.load()
                exif, info_chunks = _extract_exif_and_chunks(opened)
                # Copy into memory so temp file can be deleted immediately
                copied = opened.copy()
                meta = {
                    "width": opened.width,
                    "height": opened.height,
                    "format": img_format,
                    "mode": opened.mode,
                    "has_alpha": "A" in opened.getbands(),
                    "bands": list(opened.getbands()),
                    "pixel_count": opened.width * opened.height,
                    "exif": exif,
                    "info_chunks": info_chunks,
                }
                return copied, meta
        except HTTPException:
            raise
        except Image.DecompressionBombError as exc:
            raise HTTPException(
                status_code=400,
                detail="ขนาดพิกเซลของภาพสูงเกินขีดจำกัดความปลอดภัย (ป้องกัน Decompression Bomb)",
            ) from exc
        except (UnidentifiedImageError, OSError, ValueError) as exc:
            raise HTTPException(
                status_code=400,
                detail="File is not a valid or readable image (corrupted or unsupported encoding).",
            ) from exc


def extract_image_lsb_from_pil(
    img: Image.Image,
    *,
    channels: list[str] | None = None,
    bits_per_channel: int = 1,
    bit_order: str = "msb-first",
    stop_at_null: bool = True,
    max_bytes: int = 4096,
) -> dict[str, Any]:
    """Deterministic LSB bit-plane extraction across selected RGBA channels."""
    req_channels = [c.upper() for c in (channels or ["R", "G", "B"])]
    valid_channels = [c for c in req_channels if c in {"R", "G", "B", "A"}]
    if not valid_channels:
        raise HTTPException(
            status_code=400,
            detail="Select at least one valid color channel (R, G, B, or A).",
        )

    if bits_per_channel not in {1, 2}:
        raise HTTPException(status_code=400, detail="bits_per_channel must be 1 or 2.")

    if bit_order not in {"msb-first", "lsb-first"}:
        raise HTTPException(
            status_code=400, detail="bit_order must be 'msb-first' or 'lsb-first'."
        )

    has_alpha = "A" in img.getbands()
    rgba = img.convert("RGBA")
    arr = np.asarray(rgba, dtype=np.uint8)  # shape: (H, W, 4)

    channel_index = {"R": 0, "G": 1, "B": 2, "A": 3}

    # Per-channel LSB bit-balance analysis across full image (fast vectorized)
    channel_stats: dict[str, dict[str, Any]] = {}
    for ch_name, idx in channel_index.items():
        if ch_name == "A" and not has_alpha:
            channel_stats[ch_name] = {
                "present": False,
                "lsb_zero_ratio": None,
                "lsb_one_ratio": None,
            }
            continue
        lsb_plane = arr[:, :, idx] & 1
        ones = int(np.count_nonzero(lsb_plane))
        total = int(lsb_plane.size)
        one_ratio = round(ones / total, 4) if total else 0.0
        channel_stats[ch_name] = {
            "present": True,
            "lsb_zero_ratio": round(1.0 - one_ratio, 4),
            "lsb_one_ratio": one_ratio,
        }

    # Drop A if image doesn't genuinely have an alpha channel and user didn't force only A
    active_channels = [
        ch for ch in valid_channels if (ch != "A" or has_alpha or valid_channels == ["A"])
    ]
    selected_indices = [channel_index[ch] for ch in active_channels]

    # Flatten only as many pixels as needed for max_bytes (prevents slow processing on huge images)
    flat_pixels = arr.reshape(-1, 4)[:, selected_indices].reshape(-1)
    bits_needed = max_bytes * 8
    values_needed = (bits_needed + bits_per_channel - 1) // bits_per_channel
    sample_vals = flat_pixels[:values_needed]

    if bits_per_channel == 1:
        bits = (sample_vals & 1).astype(np.uint8)
    else:
        # Extract 2 LSBs per channel sample: bit 1 then bit 0
        b1 = ((sample_vals >> 1) & 1).astype(np.uint8)
        b0 = (sample_vals & 1).astype(np.uint8)
        bits = np.empty(sample_vals.size * 2, dtype=np.uint8)
        bits[0::2] = b1
        bits[1::2] = b0

    usable_len = (bits.size // 8) * 8
    bits = bits[:usable_len]

    pack_order = "big" if bit_order == "msb-first" else "little"
    extracted_bytes = np.packbits(bits, bitorder=pack_order).tobytes()

    # Locate null terminator if configured
    null_index = extracted_bytes.find(b"\x00")
    if stop_at_null and null_index != -1:
        text_slice = extracted_bytes[:null_index]
        stopped_at_null = True
    else:
        text_slice = extracted_bytes[:1024]
        stopped_at_null = False

    try:
        decoded_text = text_slice.decode("utf-8")
        text_encoding_used = "utf-8"
    except UnicodeDecodeError:
        decoded_text = "".join(
            chr(b) if (32 <= b <= 126 or b in (9, 10, 13)) else "."
            for b in text_slice
        )
        text_encoding_used = "ascii-printable-fallback"

    # Evaluate heuristic signal strength transparently (never claim certainty)
    printable_prefix_count = sum(
        1 for b in text_slice[:128] if (32 <= b <= 126 or b in (9, 10, 13))
    )
    prefix_len = min(len(text_slice), 128)
    printable_ratio = round(printable_prefix_count / prefix_len, 4) if prefix_len else 0.0

    # Find longest printable ASCII runs inside full extracted slice
    ascii_view = "".join(chr(b) if 32 <= b <= 126 else "\x00" for b in extracted_bytes[:2048])
    printable_sequences = sorted(
        {m.group(0).strip() for m in _PRINTABLE_SEQ_RE.finditer(ascii_view) if len(m.group(0).strip()) >= 6},
        key=len,
        reverse=True,
    )[:10]

    candidate_detected = (
        (stopped_at_null and len(text_slice) >= 4 and printable_ratio >= 0.85)
        or (len(text_slice) >= 12 and printable_ratio >= 0.9)
    )

    binary_preview = "".join(str(int(b)) for b in bits[:256])
    hex_preview = " ".join(f"{b:02X}" for b in extracted_bytes[:128])

    return {
        "methodology": (
            f"ดึงบิต LSB ขนาด {bits_per_channel} บิตเรียงตามแถว จากช่องสี "
            f"[{', '.join(active_channels)}] ประกอบไบต์แบบ {bit_order}"
        ),
        "channels_used": active_channels,
        "bits_per_channel": bits_per_channel,
        "bit_order": bit_order,
        "stop_at_null": stop_at_null,
        "null_terminator_found": stopped_at_null,
        "bytes_extracted": len(extracted_bytes),
        "text_encoding_used": text_encoding_used,
        "extracted_text": decoded_text[:2048],
        "printable_ratio": printable_ratio,
        "printable_sequences": printable_sequences,
        "binary_preview": binary_preview,
        "hex_preview": hex_preview,
        "channel_stats": channel_stats,
        "detection_assessment": {
            "status": "candidate_signal" if candidate_detected else "no_clear_plaintext",
            "confidence_note": (
                "ตรวจพบชุดข้อความที่อ่านได้ในบิต LSB ควรตรวจสอบเนื้อหาที่ดึงได้ด้วยตนเองเพื่อยืนยัน"
                if candidate_detected
                else "ไม่พบรูปแบบข้อความเรียงลำดับที่ชัดเจนภายใต้พารามิเตอร์ LSB ที่เลือก"
            ),
            "limitation_notice": (
                "ข้อจำกัด: การตรวจ LSB ตรวจสอบเฉพาะรูปแบบช่องสีและลำดับบิตที่กำหนดเท่านั้น "
                "ข้อมูลที่ถูกเข้ารหัส บีบอัด หรือภาพที่ผ่านการบีบอัดแบบ Lossy อาจไม่ปรากฏเป็นข้อความที่อ่านได้"
            ),
        },
    }


def analyze_image_bytes(
    filename: str,
    data: bytes,
    *,
    channels: list[str] | None = None,
    bits_per_channel: int = 1,
    bit_order: str = "msb-first",
    stop_at_null: bool = True,
) -> dict[str, Any]:
    """Full image forensics pipeline: metadata, EXIF, hashes, LSB, and hex."""
    ext = get_extension(filename)
    img, meta = _open_verified_image(data, ext)
    hashes = compute_hashes(data)
    lsb = extract_image_lsb_from_pil(
        img,
        channels=channels,
        bits_per_channel=bits_per_channel,
        bit_order=bit_order,
        stop_at_null=stop_at_null,
    )

    mime_map = {
        "PNG": "image/png",
        "JPEG": "image/jpeg",
        "BMP": "image/bmp",
        "TIFF": "image/tiff",
        "WEBP": "image/webp",
    }
    detected_mime = mime_map.get(meta["format"], "application/octet-stream")

    return {
        "filename": filename,
        "file_size": len(data),
        "mime_type": detected_mime,
        "dimensions": {"width": meta["width"], "height": meta["height"]},
        "format": meta["format"],
        "color_mode": meta["mode"],
        "bands": meta["bands"],
        "has_alpha": meta["has_alpha"],
        "pixel_count": meta["pixel_count"],
        "hashes": hashes,
        "exif": meta["exif"],
        "info_chunks": meta["info_chunks"],
        "lsb": lsb,
        "header_preview": bytes_to_hex_preview(data, 64),
        "footer_preview": bytes_to_hex_preview(data[-64:], 64),
        "hex_rows": format_hex_rows(data, max_bytes=1024),
    }


def get_image_metadata_only(filename: str, data: bytes) -> dict[str, Any]:
    ext = get_extension(filename)
    _, meta = _open_verified_image(data, ext)
    return {
        "filename": filename,
        "file_size": len(data),
        "dimensions": {"width": meta["width"], "height": meta["height"]},
        "format": meta["format"],
        "color_mode": meta["mode"],
        "bands": meta["bands"],
        "has_alpha": meta["has_alpha"],
        "exif": meta["exif"],
        "info_chunks": meta["info_chunks"],
    }


def extract_image_lsb_only(
    filename: str,
    data: bytes,
    *,
    channels: list[str] | None = None,
    bits_per_channel: int = 1,
    bit_order: str = "msb-first",
    stop_at_null: bool = True,
) -> dict[str, Any]:
    ext = get_extension(filename)
    img, meta = _open_verified_image(data, ext)
    lsb = extract_image_lsb_from_pil(
        img,
        channels=channels,
        bits_per_channel=bits_per_channel,
        bit_order=bit_order,
        stop_at_null=stop_at_null,
    )
    return {
        "filename": filename,
        "format": meta["format"],
        "dimensions": {"width": meta["width"], "height": meta["height"]},
        "color_mode": meta["mode"],
        "hashes": compute_hashes(data),
        "lsb": lsb,
    }
