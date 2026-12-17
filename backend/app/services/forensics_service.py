"""Static digital file forensics: magic-byte detection, entropy, EOF trailing data, and hex viewer."""

from __future__ import annotations

import re
import struct
from typing import Any

from app.utils.file_security import (
    bytes_to_hex_preview,
    compute_hashes,
    compute_shannon_entropy,
    format_hex_rows,
    get_extension,
)

# Magic-byte signature rules: (offset, magic_bytes, format_name, mime_type, expected_extensions)
_SIGNATURES: list[tuple[int, bytes, str, str, tuple[str, ...]]] = [
    (0, b"\x89PNG\r\n\x1a\n", "PNG Image", "image/png", ("png",)),
    (0, b"\xff\xd8\xff", "JPEG Image", "image/jpeg", ("jpg", "jpeg", "jfif")),
    (0, b"GIF87a", "GIF Image (87a)", "image/gif", ("gif",)),
    (0, b"GIF89a", "GIF Image (89a)", "image/gif", ("gif",)),
    (0, b"BM", "BMP Image", "image/bmp", ("bmp",)),
    (0, b"II*\x00", "TIFF Image (Little-Endian)", "image/tiff", ("tif", "tiff")),
    (0, b"MM\x00*", "TIFF Image (Big-Endian)", "image/tiff", ("tif", "tiff")),
    (0, b"fLaC", "FLAC Audio", "audio/flac", ("flac",)),
    (0, b"OggS", "OGG Container", "audio/ogg", ("ogg", "oga", "ogv", "opus")),
    (0, b"ID3", "MP3 Audio (ID3v2)", "audio/mpeg", ("mp3",)),
    (0, b"\xff\xfb", "MP3 Audio (MPEG Frame)", "audio/mpeg", ("mp3",)),
    (0, b"\xff\xf3", "MP3 Audio (MPEG Frame)", "audio/mpeg", ("mp3",)),
    (0, b"\xff\xf2", "MP3 Audio (MPEG Frame)", "audio/mpeg", ("mp3",)),
    (0, b"%PDF-", "PDF Document", "application/pdf", ("pdf",)),
    (0, b"PK\x03\x04", "ZIP Archive / Office Container", "application/zip", ("zip", "docx", "xlsx", "pptx", "jar", "apk")),
    (0, b"PK\x05\x06", "ZIP Archive (Empty)", "application/zip", ("zip",)),
    (0, b"Rar!\x1a\x07\x00", "RAR Archive (v4)", "application/vnd.rar", ("rar",)),
    (0, b"Rar!\x1a\x07\x01\x00", "RAR Archive (v5)", "application/vnd.rar", ("rar",)),
    (0, b"7z\xbc\xaf\x27\x1c", "7-Zip Archive", "application/x-7z-compressed", ("7z",)),
    (0, b"\x1f\x8b\x08", "GZIP Compressed Data", "application/gzip", ("gz", "tgz")),
    (0, b"\x7fELF", "ELF Executable / Shared Object", "application/x-elf", ("elf", "so", "bin", "out")),
    (0, b"MZ", "Windows PE / DOS Executable", "application/vnd.microsoft.portable-executable", ("exe", "dll", "sys", "scr")),
    (0, b"SQLite format 3\x00", "SQLite 3 Database", "application/vnd.sqlite3", ("sqlite", "sqlite3", "db")),
    (4, b"ftyp", "ISO Base Media (MP4 / MOV)", "video/mp4", ("mp4", "m4a", "mov", "3gp")),
]

_STRINGS_RE = re.compile(rb"[\x20-\x7e]{6,120}")


def detect_file_signature(data: bytes) -> dict[str, Any]:
    """Identify true file format and MIME type purely from raw byte content."""
    # Handle RIFF containers specifically (WEBP vs WAVE vs AVI)
    if len(data) >= 12 and data[:4] == b"RIFF":
        subtype = data[8:12]
        if subtype == b"WEBP":
            return {
                "format": "WEBP Image",
                "mime_type": "image/webp",
                "matched_magic": "52 49 46 46 .. 57 45 42 50",
                "expected_extensions": ["webp"],
                "signature_key": "webp",
            }
        if subtype == b"WAVE":
            return {
                "format": "WAV Audio (RIFF)",
                "mime_type": "audio/wav",
                "matched_magic": "52 49 46 46 .. 57 41 56 45",
                "expected_extensions": ["wav"],
                "signature_key": "wav",
            }
        if subtype == b"AVI ":
            return {
                "format": "AVI Video (RIFF)",
                "mime_type": "video/x-msvideo",
                "matched_magic": "52 49 46 46 .. 41 56 49 20",
                "expected_extensions": ["avi"],
                "signature_key": "avi",
            }

    for offset, magic, fmt, mime, exts in _SIGNATURES:
        end = offset + len(magic)
        if len(data) >= end and data[offset:end] == magic:
            return {
                "format": fmt,
                "mime_type": mime,
                "matched_magic": " ".join(f"{b:02X}" for b in magic),
                "expected_extensions": list(exts),
                "signature_key": exts[0],
            }

    # Check if file is plain UTF-8 text (no NUL bytes, high printable ratio)
    sample = data[:4096]
    if b"\x00" not in sample:
        try:
            text = sample.decode("utf-8")
            printable = sum(1 for ch in text if ch.isprintable() or ch in "\r\n\t")
            if text and (printable / len(text)) >= 0.9:
                stripped = text.lstrip()
                if stripped.startswith("{") or stripped.startswith("["):
                    return {
                        "format": "JSON / Text Data",
                        "mime_type": "application/json",
                        "matched_magic": "UTF-8 Text Heuristic",
                        "expected_extensions": ["json", "txt"],
                        "signature_key": "text",
                    }
                if stripped.startswith("<"):
                    return {
                        "format": "XML / HTML Text",
                        "mime_type": "text/plain",
                        "matched_magic": "UTF-8 Markup Heuristic",
                        "expected_extensions": ["xml", "html", "htm", "svg", "txt"],
                        "signature_key": "text",
                    }
                return {
                    "format": "Plain Text (UTF-8)",
                    "mime_type": "text/plain",
                    "matched_magic": "UTF-8 Text Heuristic",
                    "expected_extensions": ["txt", "md", "csv", "log", "py", "js", "json", "yaml", "yml", "ini", "cfg"],
                    "signature_key": "text",
                }
        except UnicodeDecodeError:
            pass

    return {
        "format": "Unknown Binary Format",
        "mime_type": "application/octet-stream",
        "matched_magic": None,
        "expected_extensions": [],
        "signature_key": "unknown",
    }


def detect_appended_data(data: bytes, signature_key: str) -> dict[str, Any]:
    """Check for trailing bytes beyond format-specific EOF markers or declared size."""
    total_len = len(data)
    eof_offset: int | None = None
    marker_name: str | None = None

    if signature_key == "png":
        marker = b"IEND\xaeB`\x82"
        idx = data.find(marker)
        if idx != -1:
            eof_offset = idx + len(marker)
            marker_name = "PNG IEND + CRC (49 45 4E 44 AE 42 60 82)"

    elif signature_key == "jpg":
        # Find the first EOI after SOI or last EOI; check if trailing data exists after last FFD9
        idx = data.rfind(b"\xff\xd9")
        if idx != -1:
            eof_offset = idx + 2
            marker_name = "JPEG EOI (FF D9)"

    elif signature_key == "gif":
        idx = data.rfind(b"\x3b")
        if idx != -1:
            eof_offset = idx + 1
            marker_name = "GIF Trailer (3B)"

    elif signature_key == "pdf":
        idx = data.rfind(b"%%EOF")
        if idx != -1:
            end = idx + 5
            while end < total_len and data[end : end + 1] in {b"\r", b"\n", b" ", b"\t"}:
                end += 1
            eof_offset = end
            marker_name = "PDF %%EOF Marker"

    elif signature_key == "bmp" and total_len >= 6:
        declared_size = struct.unpack("<I", data[2:6])[0]
        if 54 <= declared_size <= total_len:
            eof_offset = declared_size
            marker_name = f"BMP Header Declared Size ({declared_size} bytes)"

    elif signature_key in {"wav", "webp", "avi"} and total_len >= 8:
        riff_chunk_size = struct.unpack("<I", data[4:8])[0]
        declared_total = riff_chunk_size + 8
        if 12 <= declared_total <= total_len:
            eof_offset = declared_total
            marker_name = f"RIFF Declared Chunk Size ({declared_total} bytes)"

    elif signature_key == "zip":
        idx = data.rfind(b"PK\x05\x06")
        if idx != -1 and idx + 22 <= total_len:
            comment_len = struct.unpack("<H", data[idx + 20 : idx + 22])[0]
            end = idx + 22 + comment_len
            if end <= total_len:
                eof_offset = end
                marker_name = "ZIP End of Central Directory (PK 05 06)"

    if eof_offset is None:
        return {
            "checked": False,
            "detected": False,
            "marker": None,
            "eof_offset": None,
            "trailing_bytes_count": 0,
            "trailing_preview": None,
            "embedded_signature": None,
            "note": "ยังไม่มีกฎเครื่องหมายจบไฟล์ (EOF) เฉพาะสำหรับรูปแบบไฟล์นี้",
        }

    trailing = data[eof_offset:]
    trailing_len = len(trailing)
    if trailing_len == 0:
        return {
            "checked": True,
            "detected": False,
            "marker": marker_name,
            "eof_offset": eof_offset,
            "trailing_bytes_count": 0,
            "trailing_preview": None,
            "embedded_signature": None,
            "note": f"ไฟล์สิ้นสุดอย่างถูกต้องที่ {marker_name} ไม่พบข้อมูลต่อท้าย",
        }

    embedded_sig = detect_file_signature(trailing)
    return {
        "checked": True,
        "detected": True,
        "marker": marker_name,
        "eof_offset": eof_offset,
        "trailing_bytes_count": trailing_len,
        "trailing_preview": bytes_to_hex_preview(trailing, 128),
        "embedded_signature": embedded_sig,
        "note": (
            f"ตรวจพบข้อมูลต่อท้าย {trailing_len} ไบต์ หลังตำแหน่ง {marker_name} "
            f"(ลักษณะข้อมูลต่อท้าย: {embedded_sig['format']})"
        ),
    }


def _extract_printable_strings(data: bytes, max_items: int = 30) -> list[str]:
    """Extract notable printable ASCII strings from raw bytes (bounded for safety)."""
    sample = data[:262_144]  # scan up to 256 KB
    seen: set[str] = set()
    results: list[str] = []
    for match in _STRINGS_RE.finditer(sample):
        text = match.group(0).decode("ascii", errors="ignore").strip()
        if len(text) >= 6 and text not in seen:
            seen.add(text)
            results.append(text)
            if len(results) >= max_items:
                break
    return results


def _interpret_entropy(entropy: float) -> str:
    if entropy >= 7.5:
        return "สูง (อาจเป็นข้อมูลที่บีบอัด เข้ารหัส หรือแพ็กไว้)"
    if entropy >= 5.5:
        return "ปานกลาง (โครงสร้างไบนารีหรือไฟล์สื่อทั่วไป)"
    return "ต่ำ (ข้อความธรรมดา หรือโครงสร้างข้อมูลที่มีความซ้ำสูง)"


def analyze_file_forensics(filename: str, data: bytes) -> dict[str, Any]:
    """Run full static digital forensics inspection on raw file bytes."""
    declared_ext = get_extension(filename)
    signature = detect_file_signature(data)
    hashes = compute_hashes(data)
    entropy = compute_shannon_entropy(data)

    expected_exts = signature["expected_extensions"]
    if not declared_ext:
        ext_validation = {
            "status": "no_extension",
            "declared_extension": None,
            "expected_extensions": expected_exts,
            "message": "ชื่อไฟล์ไม่มีนามสกุล แนะนำอ้างอิงจากลายเซ็น Magic Bytes ที่ตรวจพบ",
        }
    elif not expected_exts:
        ext_validation = {
            "status": "unknown_signature",
            "declared_extension": declared_ext,
            "expected_extensions": [],
            "message": f"นามสกุลไฟล์คือ '.{declared_ext}' แต่ไม่ตรงกับ Magic Bytes ในฐานข้อมูล",
        }
    elif declared_ext in expected_exts:
        ext_validation = {
            "status": "match",
            "declared_extension": declared_ext,
            "expected_extensions": expected_exts,
            "message": f"นามสกุล '.{declared_ext}' ตรงกับชนิดไฟล์จริง ({signature['format']})",
        }
    else:
        ext_validation = {
            "status": "mismatch",
            "declared_extension": declared_ext,
            "expected_extensions": expected_exts,
            "message": (
                f"นามสกุลไม่ตรงกัน: ชื่อไฟล์ระบุ '.{declared_ext}' "
                f"แต่ไบต์เนื้อหาจริงคือ {signature['format']} ({', '.join('.' + e for e in expected_exts)})"
            ),
        }

    appended = detect_appended_data(data, signature["signature_key"])

    return {
        "filename": filename,
        "file_size": len(data),
        "signature": signature,
        "extension_validation": ext_validation,
        "hashes": hashes,
        "entropy": {
            "value": entropy,
            "max": 8.0,
            "assessment": _interpret_entropy(entropy),
        },
        "header": bytes_to_hex_preview(data, 64),
        "footer": bytes_to_hex_preview(data[-64:], 64),
        "appended_data": appended,
        "hex_rows": format_hex_rows(data, max_bytes=2048),
        "hex_truncated": len(data) > 2048,
        "printable_strings": _extract_printable_strings(data),
    }
