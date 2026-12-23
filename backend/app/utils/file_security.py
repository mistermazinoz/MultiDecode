"""Security utilities for safe file upload validation, hashing, and temporary storage."""

from __future__ import annotations

import hashlib
import math
import os
import re
import tempfile
from collections import Counter
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator, Sequence

from fastapi import HTTPException, UploadFile

from app.security.audit_logger import log_security_event

DEFAULT_MAX_UPLOAD_MB = int(os.getenv("MAX_UPLOAD_SIZE_MB", "25"))
DEFAULT_PROCESSING_TIMEOUT_SEC = int(os.getenv("PROCESSING_TIMEOUT_SECONDS", "30"))

_SAFE_STEM_RE = re.compile(r"[^A-Za-z0-9._-]")
_SAFE_EXT_RE = re.compile(r"[^A-Za-z0-9]")


def sanitize_filename(raw_name: str | None) -> str:
    """Strip directory paths, null bytes, and unsafe chars while ALWAYS preserving extension."""
    if not raw_name:
        return "unnamed_file"
    normalized = raw_name.replace("\\", "/").replace("\x00", "").strip()
    base = Path(normalized).name.strip()
    if not base or base in {".", ".."}:
        return "unnamed_file"

    # Handle dotfile-like names such as ".png" cleanly without losing extension
    raw_stem, raw_suffix = os.path.splitext(base)
    if not raw_suffix and base.startswith(".") and base.count(".") == 1:
        raw_stem, raw_suffix = "", base

    clean_ext = _SAFE_EXT_RE.sub("", raw_suffix.lstrip(".")).lower()[:12]
    safe_suffix = f".{clean_ext}" if clean_ext else ""

    clean_stem = _SAFE_STEM_RE.sub("_", raw_stem).strip("._")
    if not clean_stem:
        clean_stem = "uploaded_file"

    max_stem_len = max(16, 180 - len(safe_suffix))
    return f"{clean_stem[:max_stem_len]}{safe_suffix}"


def get_extension(filename: str) -> str:
    """Return lowercase file extension without leading dot, or empty string."""
    suffix = Path(filename).suffix.lower()
    return suffix[1:] if suffix.startswith(".") else ""


def infer_extension_from_bytes(data: bytes) -> str:
    """Infer common multimedia extension from magic bytes when filename lacks an extension."""
    if len(data) >= 8 and data[:8] == b"\x89PNG\r\n\x1a\n":
        return "png"
    if len(data) >= 3 and data[:3] == b"\xff\xd8\xff":
        return "jpg"
    if len(data) >= 2 and data[:2] == b"BM":
        return "bmp"
    if len(data) >= 4 and data[:4] in {b"II*\x00", b"MM\x00*"}:
        return "tiff"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WAVE":
        return "wav"
    if len(data) >= 4 and data[:4] == b"fLaC":
        return "flac"
    if len(data) >= 4 and data[:4] == b"OggS":
        return "ogg"
    if len(data) >= 3 and (data[:3] == b"ID3" or data[:2] in {b"\xff\xfb", b"\xff\xf3", b"\xff\xf2"}):
        return "mp3"
    return ""


async def read_validated_upload(
    file: UploadFile,
    *,
    allowed_extensions: Sequence[str] | None = None,
    max_mb: int = DEFAULT_MAX_UPLOAD_MB,
) -> tuple[str, bytes]:
    """Read an UploadFile safely with extension, magic-byte fallback, and strict size limit."""
    raw_name = file.filename or ""
    if ".." in raw_name or "/" in raw_name or "\\" in raw_name:
        log_security_event(
            event_type="path_traversal_attempt",
            severity="high",
            endpoint="upload",
            method="POST",
            message="Sanitized path traversal pattern in uploaded filename.",
            details={"raw_filename_length": len(raw_name)},
        )

    safe_name = sanitize_filename(file.filename)
    ext = get_extension(safe_name)
    normalized_allowed = (
        {e.lower().lstrip(".") for e in allowed_extensions}
        if allowed_extensions is not None
        else None
    )

    # Reject explicitly disallowed extensions immediately (e.g. .exe, .sh) before reading body
    if normalized_allowed is not None and ext and ext not in normalized_allowed:
        await file.close()
        log_security_event(
            event_type="invalid_upload",
            severity="medium",
            endpoint="upload",
            method="POST",
            message=f"Rejected disallowed file extension '.{ext}'.",
            details={"extension": ext},
        )
        allowed_str = ", ".join(sorted(e.upper() for e in normalized_allowed))
        raise HTTPException(
            status_code=400,
            detail=f"ไม่รองรับนามสกุลไฟล์ '.{ext}' รูปแบบที่รองรับ: {allowed_str}",
        )

    max_bytes = max_mb * 1024 * 1024
    chunks: list[bytes] = []
    total_bytes = 0
    chunk_size = 64 * 1024

    try:
        while True:
            chunk = await file.read(chunk_size)
            if not chunk:
                break
            total_bytes += len(chunk)
            if total_bytes > max_bytes:
                raise HTTPException(
                    status_code=413,
                    detail=f"ขนาดไฟล์เกินขีดจำกัดสูงสุด {max_mb} MB",
                )
            chunks.append(chunk)
    finally:
        await file.close()

    if total_bytes == 0:
        raise HTTPException(status_code=400, detail="ไฟล์ที่อัปโหลดว่างเปล่า (0 ไบต์)")

    data = b"".join(chunks)

    # If filename had no extension, safely infer from actual magic bytes
    if normalized_allowed is not None and not ext:
        inferred = infer_extension_from_bytes(data)
        if inferred and inferred in normalized_allowed:
            safe_name = f"{safe_name}.{inferred}"
        else:
            allowed_str = ", ".join(sorted(e.upper() for e in normalized_allowed))
            raise HTTPException(
                status_code=400,
                detail=f"ไม่สามารถระบุนามสกุลไฟล์ที่รองรับได้ รูปแบบที่รองรับ: {allowed_str}",
            )

    return safe_name, data


@contextmanager
def managed_temp_file(data: bytes, suffix: str = "") -> Iterator[Path]:
    """Write bytes to an isolated temporary file and guarantee cleanup afterward."""
    safe_suffix = ""
    if suffix:
        cleaned = re.sub(r"[^A-Za-z0-9.]", "", suffix)
        if cleaned and not cleaned.startswith("."):
            cleaned = f".{cleaned}"
        safe_suffix = cleaned[:12]

    fd, tmp_path = tempfile.mkstemp(prefix="multidecode_", suffix=safe_suffix)
    path_obj = Path(tmp_path)
    try:
        with os.fdopen(fd, "wb") as handle:
            handle.write(data)
        yield path_obj
    finally:
        try:
            if path_obj.exists():
                path_obj.unlink()
        except OSError:
            pass


def compute_hashes(data: bytes) -> dict[str, str]:
    """Compute SHA-256 and MD5 hexadecimal digests."""
    return {
        "sha256": hashlib.sha256(data).hexdigest(),
        "md5": hashlib.md5(data).hexdigest(),
    }


def compute_shannon_entropy(data: bytes) -> float:
    """Compute Shannon entropy in bits per byte (range 0.0 - 8.0)."""
    if not data:
        return 0.0
    length = len(data)
    counts = Counter(data)
    entropy = 0.0
    for count in counts.values():
        p = count / length
        entropy -= p * math.log2(p)
    return round(entropy, 4)


def format_hex_rows(
    data: bytes,
    *,
    offset_start: int = 0,
    max_bytes: int = 2048,
    bytes_per_row: int = 16,
) -> list[dict[str, str]]:
    """Convert a slice of bytes into structured hex-viewer rows (offset, hex, ascii)."""
    subset = data[:max_bytes]
    rows: list[dict[str, str]] = []
    for idx in range(0, len(subset), bytes_per_row):
        chunk = subset[idx : idx + bytes_per_row]
        hex_str = " ".join(f"{b:02X}" for b in chunk)
        ascii_str = "".join(chr(b) if 32 <= b <= 126 else "." for b in chunk)
        rows.append(
            {
                "offset": f"{offset_start + idx:08X}",
                "hex": hex_str,
                "ascii": ascii_str,
            }
        )
    return rows


def bytes_to_hex_preview(data: bytes, max_bytes: int = 64) -> dict[str, str | int]:
    """Format a compact hex and ASCII preview for headers/footers."""
    subset = data[:max_bytes]
    return {
        "byte_count": len(subset),
        "hex": " ".join(f"{b:02X}" for b in subset),
        "ascii": "".join(chr(b) if 32 <= b <= 126 else "." for b in subset),
    }
