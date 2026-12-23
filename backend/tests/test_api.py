"""Comprehensive automated API & security test suite for MultiDecode backend."""

from __future__ import annotations

import io
import wave

import numpy as np
import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.main import app
from app.security.auth import reset_auth_security_state
from app.security.rate_limit import reset_rate_limiter
from app.services.cipher_service import MORSE_ENCODE_MAP

client = TestClient(app)


@pytest.fixture(autouse=True)
def isolate_from_live_database(monkeypatch):
    """Ensure automated unit tests never write test rows to live Supabase tables."""
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.delenv("SUPABASE_URL", raising=False)
    monkeypatch.delenv("SUPABASE_SECRET_KEY", raising=False)
    monkeypatch.setenv("ADMIN_ACCESS_KEY", "unit-test-admin-secret-2026")
    reset_rate_limiter()
    reset_auth_security_state()
    client.cookies.clear()


def _make_lsb_png(secret_message: str) -> bytes:
    """Create a real RGB PNG image with secret_message embedded in 1-bit RGB LSBs."""
    rng = np.random.default_rng(42)
    arr = rng.integers(40, 200, size=(64, 64, 3), dtype=np.uint8)
    arr = arr & np.uint8(0xFE)  # clear LSBs

    payload = secret_message.encode("utf-8") + b"\x00"
    bits = np.unpackbits(np.frombuffer(payload, dtype=np.uint8))

    flat = arr.reshape(-1)
    flat[: bits.size] |= bits
    img = Image.fromarray(flat.reshape(64, 64, 3), mode="RGB")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _make_morse_wav(message: str, sr: int = 16000, freq: float = 800.0, unit_sec: float = 0.06) -> bytes:
    """Synthesize a clean 16-bit PCM WAV encoding message in International Morse."""
    unit = int(sr * unit_sec)
    t_dot = np.arange(unit) / sr
    t_dash = np.arange(unit * 3) / sr

    dot_wave = 0.75 * np.sin(2 * np.pi * freq * t_dot)
    dash_wave = 0.75 * np.sin(2 * np.pi * freq * t_dash)
    intra_gap = np.zeros(unit)
    char_gap = np.zeros(unit * 3)
    word_gap = np.zeros(unit * 7)

    segments = [np.zeros(unit * 2)]
    words = message.upper().split()
    for w_idx, word in enumerate(words):
        for c_idx, ch in enumerate(word):
            code = MORSE_ENCODE_MAP[ch]
            for s_idx, sym in enumerate(code):
                segments.append(dot_wave if sym == "." else dash_wave)
                if s_idx < len(code) - 1:
                    segments.append(intra_gap)
            if c_idx < len(word) - 1:
                segments.append(char_gap)
        if w_idx < len(words) - 1:
            segments.append(word_gap)
    segments.append(np.zeros(unit * 2))

    signal = np.concatenate(segments)
    pcm = np.clip(np.round(signal * 32767), -32768, 32767).astype(np.int16)

    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())
    return buf.getvalue()


def _make_lsb_wav(secret_message: str, sr: int = 16000) -> bytes:
    """Create a 16-bit PCM WAV with secret_message hidden in 1-bit sample LSBs."""
    t = np.arange(sr) / sr
    pcm = (np.sin(2 * np.pi * 440.0 * t) * 16000).astype(np.int16)
    pcm = pcm & np.int16(-2)  # clear LSB

    payload = secret_message.encode("utf-8") + b"\x00"
    bits = np.unpackbits(np.frombuffer(payload, dtype=np.uint8)).astype(np.int16)
    pcm[: bits.size] |= bits

    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())
    return buf.getvalue()


def test_root_and_health():
    r_root = client.get("/")
    assert r_root.status_code == 200
    assert r_root.json()["status"] == "running"

    r_health = client.get("/api/health")
    assert r_health.status_code == 200
    body = r_health.json()
    assert body["status"] == "healthy"
    assert body["project"] == "MultiDecode"
    assert body["modules"]["cipher_decoder"] == "ready"
    assert body["modules"]["image_analysis"] == "ready"
    assert body["modules"]["audio_analysis"] == "ready"
    assert body["modules"]["file_forensics"] == "ready"


@pytest.mark.parametrize(
    "algorithm,plaintext,options",
    [
        ("base64", "MultiDecode สวัสดี 2026!", {}),
        ("binary", "FLAG{bin}", {}),
        ("hex", "Forensics ไทย", {}),
        ("ascii", "CTF-2026", {}),
        ("rot13", "Hello MultiDecode!", {}),
        ("caesar", "CyberSecurity", {"shift": 7}),
        ("xor", "secret-payload-ไทย", {"key": "k3y!"}),
        ("url", "flag{a b & c=1}", {}),
        ("morse", "SOS MULTIDECODE", {}),
    ],
)
def test_cipher_roundtrips(algorithm, plaintext, options):
    enc = client.post(
        "/api/cipher/encode",
        json={"algorithm": algorithm, "text": plaintext, "options": options},
    )
    assert enc.status_code == 200, enc.text
    encoded = enc.json()["result"]

    dec = client.post(
        "/api/cipher/decode",
        json={"algorithm": algorithm, "text": encoded, "options": options},
    )
    assert dec.status_code == 200, dec.text
    expected = plaintext.upper() if algorithm == "morse" else plaintext
    assert dec.json()["result"] == expected


def test_cipher_bruteforce_and_error_handling():
    bf = client.post("/api/cipher/caesar/bruteforce", json={"text": "FBEHU"})
    assert bf.status_code == 200
    cands = bf.json()["candidates"]
    assert len(cands) == 25
    assert any(c["shift"] == 3 and c["result"] == "CYBER" for c in cands)

    bad_hex = client.post(
        "/api/cipher/decode", json={"algorithm": "hex", "text": "ZZZ"}
    )
    assert bad_hex.status_code == 400


def test_image_analysis_and_stego_lsb_extraction():
    secret = "FLAG{multidecode_lsb_verified}"
    png_bytes = _make_lsb_png(secret)

    resp = client.post(
        "/api/image/analyze",
        files={"file": ("challenge.png", png_bytes, "image/png")},
        data={"channels": "R,G,B", "bits_per_channel": "1", "bit_order": "msb-first"},
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()
    assert data["format"] == "PNG"
    assert data["dimensions"] == {"width": 64, "height": 64}
    assert len(data["hashes"]["sha256"]) == 64
    assert len(data["hashes"]["md5"]) == 32
    assert data["lsb"]["extracted_text"] == secret
    assert data["lsb"]["detection_assessment"]["status"] == "candidate_signal"
    assert "history_id" in data

    # Dedicated steganography image endpoint
    stego = client.post(
        "/api/steganography/image/extract",
        files={"file": ("challenge.png", png_bytes, "image/png")},
        data={"channels": "R,G,B"},
    )
    assert stego.status_code == 200
    assert stego.json()["lsb"]["extracted_text"] == secret


def test_image_security_rejects_corrupted_and_invalid_extension():
    bad_ext = client.post(
        "/api/image/analyze",
        files={"file": ("payload.exe", b"MZ\x90\x00", "application/octet-stream")},
    )
    assert bad_ext.status_code == 400

    corrupt = client.post(
        "/api/image/analyze",
        files={"file": ("fake.png", b"not_a_real_png_file", "image/png")},
    )
    assert corrupt.status_code == 400


def test_image_long_thai_and_extensionless_filenames():
    png_bytes = _make_lsb_png("FLAG{filename_edge_cases}")

    # 1. Very long filename (> 180 chars) must NOT slice off .png
    long_name = ("a" * 220) + ".png"
    r_long = client.post(
        "/api/image/analyze",
        files={"file": (long_name, png_bytes, "image/png")},
    )
    assert r_long.status_code == 200, r_long.text
    assert r_long.json()["filename"].endswith(".png")

    # 2. Pure Thai filename
    r_thai = client.post(
        "/api/image/analyze",
        files={"file": ("ภาพถ่ายหน้าจอทดสอบ.png", png_bytes, "image/png")},
    )
    assert r_thai.status_code == 200, r_thai.text
    assert r_thai.json()["lsb"]["extracted_text"] == "FLAG{filename_edge_cases}"

    # 3. Real PNG without filename extension (inferred safely via magic bytes)
    r_noext = client.post(
        "/api/image/analyze",
        files={"file": ("screenshot_no_ext", png_bytes, "image/png")},
    )
    assert r_noext.status_code == 200, r_noext.text
    assert r_noext.json()["format"] == "PNG"


def test_audio_morse_spectrogram_and_lsb():
    morse_wav = _make_morse_wav("SOS")
    resp = client.post(
        "/api/audio/analyze",
        files={"file": ("beacon.wav", morse_wav, "audio/wav")},
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()
    assert data["metadata"]["sample_rate"] == 16000
    assert data["metadata"]["channels"] == 1
    assert data["metadata"]["bit_depth"] == 16
    assert data["spectrogram"]["image_data_url"].startswith("data:image/png;base64,")
    assert data["morse"]["signal_found"] is True
    assert data["morse"]["decoded_text"] == "SOS"
    assert 700 <= data["morse"]["detected_frequency_hz"] <= 900

    # Audio PCM LSB extraction
    secret = "AUDIO_LSB_SECRET_99"
    lsb_wav = _make_lsb_wav(secret)
    stego = client.post(
        "/api/steganography/audio/extract",
        files={"file": ("carrier.wav", lsb_wav, "audio/wav")},
    )
    assert stego.status_code == 200, stego.text
    assert stego.json()["lsb"]["extracted_text"] == secret
    assert stego.json()["lsb"]["detection_assessment"]["status"] == "candidate_signal"

    # Corrupted audio safely handled
    bad_wav = client.post(
        "/api/audio/analyze",
        files={"file": ("broken.wav", b"not_valid_audio_bytes", "audio/wav")},
    )
    assert bad_wav.status_code == 400


def test_file_forensics_signature_mismatch_path_sanitization_and_appended_data():
    png_bytes = _make_lsb_png("clean")
    trailing = b"FLAG{appended_after_png_iend}"
    polyglot = png_bytes + trailing

    # Upload with path traversal filename & spoofed .pdf extension
    resp = client.post(
        "/api/forensics/analyze",
        files={"file": ("../../spoofed_report.pdf", polyglot, "application/pdf")},
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()

    assert data["filename"] == "spoofed_report.pdf"  # Path traversal stripped
    assert data["signature"]["mime_type"] == "image/png"
    assert data["extension_validation"]["status"] == "mismatch"
    assert data["appended_data"]["detected"] is True
    assert data["appended_data"]["trailing_bytes_count"] == len(trailing)
    assert "FLAG{appended_after_png_iend}" in data["appended_data"]["trailing_preview"]["ascii"]
    assert 0.0 <= data["entropy"]["value"] <= 8.0


def test_history_and_dashboard_lifecycle():
    stats = client.get("/api/dashboard/stats")
    assert stats.status_code == 200
    assert stats.json()["stats"]["total_files"] >= 1

    hist = client.get("/api/history")
    assert hist.status_code == 200
    items = hist.json()["items"]
    assert len(items) >= 1

    first_id = items[0]["id"]
    detail = client.get(f"/api/history/{first_id}")
    assert detail.status_code == 200
    assert detail.json()["id"] == first_id

    # Unauthenticated delete must be blocked (401)
    unauth_delete = client.delete(f"/api/history/{first_id}")
    assert unauth_delete.status_code == 401

    # Authenticate as Admin via HttpOnly session cookie
    login = client.post(
        "/api/auth/login",
        json={"access_key": "unit-test-admin-secret-2026"},
    )
    assert login.status_code == 200

    deleted = client.delete(f"/api/history/{first_id}")
    assert deleted.status_code == 200
    assert deleted.json()["deleted"] is True

    missing = client.get(f"/api/history/{first_id}")
    assert missing.status_code == 404
