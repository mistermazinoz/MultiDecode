"""Audio digital forensics: metadata, waveform, spectrogram, Morse decoder, and PCM LSB."""

from __future__ import annotations

import base64
import io
import re
from pathlib import Path
from typing import Any

import librosa
import numpy as np
import soundfile as sf
from fastapi import HTTPException
from PIL import Image
from scipy.signal import butter, sosfiltfilt

from app.services.cipher_service import MORSE_DECODE_MAP
from app.utils.file_security import compute_hashes, get_extension, managed_temp_file

ALLOWED_AUDIO_EXTENSIONS = ("wav", "mp3", "flac", "ogg")

_SUBTYPE_BIT_DEPTH: dict[str, int | str] = {
    "PCM_S8": 8,
    "PCM_U8": 8,
    "PCM_16": 16,
    "PCM_24": 24,
    "PCM_32": 32,
    "FLOAT": "32-bit float",
    "DOUBLE": "64-bit float",
    "ALAW": 8,
    "ULAW": 8,
}

_PRINTABLE_SEQ_RE = re.compile(r"[\x20-\x7e\t\r\n]{6,}")


def _build_spectrogram_colormap() -> np.ndarray:
    """Create a 256x3 RGB forensic dark-to-cyan-to-amber lookup table."""
    stops = np.array(
        [
            [0.0, 11, 15, 25],       # #0B0F19 deep background
            [0.25, 23, 37, 84],      # deep navy
            [0.50, 139, 92, 246],    # #8B5CF6 violet
            [0.75, 56, 189, 248],    # #38BDF8 sky cyan
            [0.92, 245, 158, 11],    # #F59E0B amber peak
            [1.0, 248, 250, 252],    # #F8FAFC white hot
        ],
        dtype=np.float32,
    )
    x = np.linspace(0.0, 1.0, 256, dtype=np.float32)
    lut = np.zeros((256, 3), dtype=np.uint8)
    for c in range(3):
        lut[:, c] = np.clip(np.interp(x, stops[:, 0], stops[:, c + 1]), 0, 255).astype(
            np.uint8
        )
    return lut


_SPECTROGRAM_LUT = _build_spectrogram_colormap()


def _load_audio_from_path(tmp_path: Path) -> tuple[np.ndarray, int, dict[str, Any]]:
    """Read mono float signal + metadata safely via SoundFile with Librosa fallback."""
    meta: dict[str, Any] = {
        "format": None,
        "subtype": None,
        "bit_depth": None,
        "channels": None,
        "sample_rate": None,
        "duration": None,
        "frames": None,
        "extra_tags": {},
    }

    try:
        info = sf.info(str(tmp_path))
        meta["format"] = info.format
        meta["subtype"] = info.subtype
        meta["bit_depth"] = _SUBTYPE_BIT_DEPTH.get(info.subtype)
        meta["channels"] = int(info.channels)
        meta["sample_rate"] = int(info.samplerate)
        meta["duration"] = round(float(info.duration), 4)
        meta["frames"] = int(info.frames)
        # Parse readable lines from extra_info safely
        extra: dict[str, str] = {}
        for line in (info.extra_info or "").splitlines():
            if ":" in line:
                k, v = line.split(":", 1)
                k_clean, v_clean = k.strip(), v.strip()
                if k_clean and v_clean and len(extra) < 20:
                    extra[k_clean] = v_clean[:200]
        meta["extra_tags"] = extra

        audio_data, sr = sf.read(str(tmp_path), dtype="float32", always_2d=True)
        mono = np.mean(audio_data, axis=1).astype(np.float32)
        return mono, int(sr), meta
    except Exception:
        # Fallback to librosa for containers soundfile cannot open directly
        try:
            y, sr = librosa.load(str(tmp_path), sr=None, mono=False)
            if y.ndim == 1:
                channels = 1
                mono = y.astype(np.float32)
                frames = int(y.shape[0])
            else:
                channels = int(y.shape[0])
                mono = np.mean(y, axis=0).astype(np.float32)
                frames = int(y.shape[1])
            meta["channels"] = channels
            meta["sample_rate"] = int(sr)
            meta["frames"] = frames
            meta["duration"] = round(frames / float(sr), 4) if sr else 0.0
            meta["format"] = get_extension(tmp_path.name).upper() or "AUDIO"
            return mono, int(sr), meta
        except Exception as exc:
            raise HTTPException(
                status_code=400,
                detail="Audio file is corrupted, malformed, or uses an unsupported codec.",
            ) from exc


def _extract_waveform_points(
    mono: np.ndarray, sr: int, buckets: int = 180
) -> list[dict[str, float]]:
    if mono.size == 0 or sr <= 0:
        return []
    n_buckets = min(buckets, mono.size)
    splits = np.array_split(mono, n_buckets)
    duration = mono.size / float(sr)
    points: list[dict[str, float]] = []
    for idx, chunk in enumerate(splits):
        if chunk.size == 0:
            continue
        t = round((idx / max(1, n_buckets - 1)) * duration, 3)
        rms = float(np.sqrt(np.mean(np.square(chunk))))
        points.append(
            {
                "time": t,
                "min": round(float(np.min(chunk)), 4),
                "max": round(float(np.max(chunk)), 4),
                "rms": round(rms, 4),
            }
        )
    return points


def generate_spectrogram_payload(mono: np.ndarray, sr: int) -> dict[str, Any]:
    """Render an STFT dB spectrogram into a base64 PNG data URL."""
    if mono.size < 64 or sr <= 0:
        raise HTTPException(
            status_code=400,
            detail="Audio clip is too short to compute a spectrogram.",
        )

    # Cap analyzed duration at 120s for spectrogram rendering performance
    max_samples = sr * 120
    clipped = mono[:max_samples]

    n_fft = 1024 if clipped.size >= 1024 else 256
    hop_length = max(64, n_fft // 4)
    stft = librosa.stft(clipped, n_fft=n_fft, hop_length=hop_length)
    mag = np.abs(stft)
    db = librosa.amplitude_to_db(mag, ref=np.max)  # range approx [-80, 0]

    # Normalize [-80, 0] dB -> [0, 255]
    norm = np.clip((db + 80.0) / 80.0, 0.0, 1.0)
    indices = (norm * 255.0).astype(np.uint8)
    # Flip vertically so 0 Hz is at the bottom
    indices = np.flipud(indices)

    rgb = _SPECTROGRAM_LUT[indices]
    img = Image.fromarray(rgb, mode="RGB")
    img = img.resize((900, 300), Image.Resampling.BILINEAR)

    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")

    return {
        "image_data_url": f"data:image/png;base64,{b64}",
        "width": 900,
        "height": 300,
        "sample_rate": sr,
        "max_frequency_hz": sr // 2,
        "duration_analyzed_sec": round(clipped.size / float(sr), 3),
        "n_fft": n_fft,
        "hop_length": hop_length,
    }


def decode_audio_morse_signal(mono: np.ndarray, sr: int) -> dict[str, Any]:
    """Detect tonal Morse code carrier, segment dots/dashes, and decode to text."""
    if mono.size < int(sr * 0.1) or sr <= 0:
        return {
            "signal_found": False,
            "detected_frequency_hz": None,
            "estimated_unit_ms": None,
            "estimated_wpm": None,
            "morse_sequence": "",
            "decoded_text": "",
            "note": "Audio clip is too short for Morse cadence detection.",
        }

    # Cap to first 90s for deterministic latency
    signal = mono[: sr * 90].astype(np.float64)
    peak = float(np.max(np.abs(signal)))
    if peak < 1e-4:
        return {
            "signal_found": False,
            "detected_frequency_hz": None,
            "estimated_unit_ms": None,
            "estimated_wpm": None,
            "morse_sequence": "",
            "decoded_text": "",
            "note": "Audio signal is silent or near zero amplitude.",
        }
    signal = signal / peak

    # Dominant carrier frequency detection using FFT (200 Hz - 4000 Hz)
    fft_len = min(signal.size, sr * 10)
    spectrum = np.abs(np.fft.rfft(signal[:fft_len]))
    freqs = np.fft.rfftfreq(fft_len, d=1.0 / sr)
    band_mask = (freqs >= 200.0) & (freqs <= min(4000.0, sr * 0.45))
    if not np.any(band_mask):
        return {
            "signal_found": False,
            "detected_frequency_hz": None,
            "estimated_unit_ms": None,
            "estimated_wpm": None,
            "morse_sequence": "",
            "decoded_text": "",
            "note": "Sample rate too low for standard tonal Morse frequencies.",
        }

    band_spec = spectrum[band_mask]
    band_freqs = freqs[band_mask]
    dom_idx = int(np.argmax(band_spec))
    dom_freq = float(band_freqs[dom_idx])

    # Band-pass filter around dominant frequency (+/- 120 Hz)
    nyq = 0.5 * sr
    low = max(100.0, dom_freq - 120.0) / nyq
    high = min(nyq * 0.95, dom_freq + 120.0) / nyq
    if low < high < 1.0:
        sos = butter(4, [low, high], btype="bandpass", output="sos")
        filtered = sosfiltfilt(sos, signal)
    else:
        filtered = signal

    # Frame RMS envelope (5ms frames)
    frame_ms = 5.0
    frame_samples = max(16, int(sr * (frame_ms / 1000.0)))
    n_frames = filtered.size // frame_samples
    if n_frames < 10:
        return {
            "signal_found": False,
            "detected_frequency_hz": round(dom_freq, 1),
            "estimated_unit_ms": None,
            "estimated_wpm": None,
            "morse_sequence": "",
            "decoded_text": "",
            "note": "Insufficient frames for envelope segmentation.",
        }

    framed = filtered[: n_frames * frame_samples].reshape(n_frames, frame_samples)
    env = np.sqrt(np.mean(np.square(framed), axis=1))
    env_max = float(np.max(env))
    if env_max < 1e-4:
        return {
            "signal_found": False,
            "detected_frequency_hz": round(dom_freq, 1),
            "estimated_unit_ms": None,
            "estimated_wpm": None,
            "morse_sequence": "",
            "decoded_text": "",
            "note": "No coherent tone envelope detected.",
        }

    env_norm = env / env_max
    # Threshold halfway between quiet floor and strong tone
    threshold = 0.35
    is_on = env_norm >= threshold

    # Run-length encode boolean ON/OFF segments
    runs: list[tuple[bool, int]] = []
    cur_val = bool(is_on[0])
    cur_len = 1
    for v in is_on[1:]:
        bv = bool(v)
        if bv == cur_val:
            cur_len += 1
        else:
            runs.append((cur_val, cur_len))
            cur_val = bv
            cur_len = 1
    runs.append((cur_val, cur_len))

    # Ignore leading/trailing silence and filter tiny 1-frame glitches (< 15ms)
    cleaned_runs = [(val, ln) for val, ln in runs if ln >= 2]
    while cleaned_runs and not cleaned_runs[0][0]:
        cleaned_runs.pop(0)
    while cleaned_runs and not cleaned_runs[-1][0]:
        cleaned_runs.pop()

    on_lengths = sorted(ln for val, ln in cleaned_runs if val)
    if len(on_lengths) < 2:
        return {
            "signal_found": False,
            "detected_frequency_hz": round(dom_freq, 1),
            "estimated_unit_ms": None,
            "estimated_wpm": None,
            "morse_sequence": "",
            "decoded_text": "",
            "note": "No pulsed Morse tone sequence detected in this audio file.",
        }

    # Estimate dot unit duration from shorter ON pulses
    min_on = on_lengths[0]
    max_on = on_lengths[-1]
    if max_on >= min_on * 2.0:
        # Clear bimodal distribution (dots & dashes present)
        split_point = (min_on + max_on) / 2.0
        dot_group = [ln for ln in on_lengths if ln <= split_point]
        unit_frames = float(np.median(dot_group))
    else:
        # All pulses similar length (e.g. only dots or only dashes); check OFF gaps
        off_lengths = sorted(ln for val, ln in cleaned_runs if not val)
        unit_frames = float(np.median(on_lengths))
        if off_lengths and off_lengths[0] < unit_frames * 0.6:
            unit_frames = float(off_lengths[0])

    unit_frames = max(2.0, unit_frames)
    dash_threshold = unit_frames * 2.0
    char_gap_threshold = unit_frames * 2.1
    word_gap_threshold = unit_frames * 5.0

    morse_tokens: list[str] = []
    current_symbol: list[str] = []

    for val, ln in cleaned_runs:
        if val:
            current_symbol.append("-" if ln >= dash_threshold else ".")
        else:
            if ln >= word_gap_threshold:
                if current_symbol:
                    morse_tokens.append("".join(current_symbol))
                    current_symbol = []
                morse_tokens.append("/")
            elif ln >= char_gap_threshold:
                if current_symbol:
                    morse_tokens.append("".join(current_symbol))
                    current_symbol = []

    if current_symbol:
        morse_tokens.append("".join(current_symbol))

    morse_sequence = " ".join(morse_tokens)
    decoded_chars: list[str] = []
    valid_count = 0
    total_symbols = 0

    for tok in morse_tokens:
        if tok == "/":
            decoded_chars.append(" ")
        else:
            total_symbols += 1
            if tok in MORSE_DECODE_MAP:
                decoded_chars.append(MORSE_DECODE_MAP[tok])
                valid_count += 1
            else:
                decoded_chars.append("?")

    decoded_text = re.sub(r"\s+", " ", "".join(decoded_chars)).strip()
    unit_ms = round(unit_frames * frame_ms, 1)
    wpm = round(1200.0 / unit_ms, 1) if unit_ms > 0 else None
    valid_ratio = (valid_count / total_symbols) if total_symbols else 0.0
    signal_found = total_symbols >= 2 and valid_ratio >= 0.5

    return {
        "signal_found": signal_found,
        "detected_frequency_hz": round(dom_freq, 1),
        "estimated_unit_ms": unit_ms,
        "estimated_wpm": wpm,
        "morse_sequence": morse_sequence[:1500],
        "decoded_text": decoded_text[:1000],
        "valid_symbol_ratio": round(valid_ratio, 3),
        "note": (
            "ถอดรหัสมอร์สจากสัญญาณเสียงโทนเดี่ยวด้วยการกรองย่านความถี่หลักและวิเคราะห์จังหวะสัญญาณ"
            if signal_found
            else "แยกช่วงพัลส์เสียงได้บางส่วน แต่จังหวะไม่ตรงกับมาตรฐานรหัสมอร์สที่ชัดเจน"
        ),
    }


def extract_audio_lsb_from_path(
    tmp_path: Path,
    ext: str,
    *,
    bit_order: str = "msb-first",
    stop_at_null: bool = True,
    max_bytes: int = 4096,
) -> dict[str, Any]:
    """Extract 1-bit LSB stream from PCM integer audio samples."""
    is_lossy = ext.lower() in {"mp3", "ogg"}

    try:
        samples, sr = sf.read(str(tmp_path), dtype="int16", always_2d=True)
    except Exception:
        # Fallback through librosa (quantized to int16)
        y, sr = librosa.load(str(tmp_path), sr=None, mono=True)
        samples = np.clip(np.round(y * 32767.0), -32768, 32767).astype(np.int16)

    flat = samples.reshape(-1)
    # LSB balance stats across up to 200k samples
    stat_slice = flat[:200_000]
    lsb_all = (stat_slice & 1).astype(np.uint8)
    ones = int(np.count_nonzero(lsb_all))
    total = int(lsb_all.size)
    one_ratio = round(ones / total, 4) if total else 0.0

    bits_needed = max_bytes * 8
    sample_slice = flat[:bits_needed]
    bits = (sample_slice & 1).astype(np.uint8)
    usable = (bits.size // 8) * 8
    bits = bits[:usable]

    pack_order = "big" if bit_order == "msb-first" else "little"
    extracted_bytes = np.packbits(bits, bitorder=pack_order).tobytes()

    null_idx = extracted_bytes.find(b"\x00")
    if stop_at_null and null_idx != -1:
        text_slice = extracted_bytes[:null_idx]
        stopped_at_null = True
    else:
        text_slice = extracted_bytes[:1024]
        stopped_at_null = False

    try:
        decoded_text = text_slice.decode("utf-8")
    except UnicodeDecodeError:
        decoded_text = "".join(
            chr(b) if (32 <= b <= 126 or b in (9, 10, 13)) else "."
            for b in text_slice
        )

    prefix_len = min(len(text_slice), 128)
    printable_count = sum(
        1 for b in text_slice[:128] if (32 <= b <= 126 or b in (9, 10, 13))
    )
    printable_ratio = round(printable_count / prefix_len, 4) if prefix_len else 0.0

    ascii_view = "".join(
        chr(b) if 32 <= b <= 126 else "\x00" for b in extracted_bytes[:2048]
    )
    printable_sequences = sorted(
        {
            m.group(0).strip()
            for m in _PRINTABLE_SEQ_RE.finditer(ascii_view)
            if len(m.group(0).strip()) >= 6
        },
        key=len,
        reverse=True,
    )[:10]

    candidate_detected = (not is_lossy) and (
        (stopped_at_null and len(text_slice) >= 4 and printable_ratio >= 0.85)
        or (len(text_slice) >= 12 and printable_ratio >= 0.9)
    )

    return {
        "methodology": (
            f"ดึงบิต LSB ขนาด 1 บิตเรียงตามลำดับจากตัวอย่างเสียง 16-bit PCM ประกอบไบต์แบบ {bit_order}"
        ),
        "sample_rate": int(sr),
        "is_lossy_format": is_lossy,
        "bit_order": bit_order,
        "stop_at_null": stop_at_null,
        "null_terminator_found": stopped_at_null,
        "bytes_extracted": len(extracted_bytes),
        "extracted_text": decoded_text[:2048],
        "printable_ratio": printable_ratio,
        "printable_sequences": printable_sequences,
        "binary_preview": "".join(str(int(b)) for b in bits[:256]),
        "hex_preview": " ".join(f"{b:02X}" for b in extracted_bytes[:128]),
        "sample_lsb_stats": {
            "samples_inspected": total,
            "lsb_zero_ratio": round(1.0 - one_ratio, 4),
            "lsb_one_ratio": one_ratio,
        },
        "detection_assessment": {
            "status": "candidate_signal" if candidate_detected else "no_clear_plaintext",
            "confidence_note": (
                "ไฟล์เสียงแบบบีบอัด (MP3/OGG) มักทำลายค่าบิต LSB ดั้งเดิม แนะนำใช้ไฟล์ WAV หรือ FLAC สำหรับตรวจ Audio LSB"
                if is_lossy
                else (
                    "ตรวจพบชุดข้อความที่อ่านได้ในบิต LSB ของตัวอย่างเสียง PCM ควรตรวจสอบยืนยันด้วยตนเอง"
                    if candidate_detected
                    else "ไม่พบรูปแบบข้อความเรียงลำดับที่ชัดเจนในบิต LSB ของเสียง"
                )
            ),
            "limitation_notice": (
                "ข้อจำกัด: การตรวจ Audio LSB ตรวจสอบเฉพาะบิตต่ำสุดของตัวอย่าง PCM เรียงลำดับเท่านั้น "
                "ข้อมูลที่ซ่อนใน Spectrogram, Phase Coding หรือเข้ารหัสไว้ต้องตรวจสอบด้วยวิธีอื่นร่วมด้วย"
            ),
        },
    }


def analyze_audio_bytes(filename: str, data: bytes) -> dict[str, Any]:
    """Full audio forensics pipeline: metadata, waveform, spectrogram, Morse, and LSB."""
    ext = get_extension(filename)
    hashes = compute_hashes(data)

    with managed_temp_file(data, suffix=f".{ext}" if ext else "") as tmp_path:
        mono, sr, meta = _load_audio_from_path(tmp_path)
        waveform = _extract_waveform_points(mono, sr)
        spectrogram = generate_spectrogram_payload(mono, sr)
        morse = decode_audio_morse_signal(mono, sr)
        lsb = extract_audio_lsb_from_path(tmp_path, ext)

    mime_map = {
        "wav": "audio/wav",
        "mp3": "audio/mpeg",
        "flac": "audio/flac",
        "ogg": "audio/ogg",
    }

    return {
        "filename": filename,
        "file_size": len(data),
        "mime_type": mime_map.get(ext, "audio/octet-stream"),
        "hashes": hashes,
        "metadata": meta,
        "waveform": waveform,
        "spectrogram": spectrogram,
        "morse": morse,
        "lsb": lsb,
    }


def get_audio_spectrogram_only(filename: str, data: bytes) -> dict[str, Any]:
    ext = get_extension(filename)
    with managed_temp_file(data, suffix=f".{ext}" if ext else "") as tmp_path:
        mono, sr, meta = _load_audio_from_path(tmp_path)
        spectrogram = generate_spectrogram_payload(mono, sr)
    return {
        "filename": filename,
        "metadata": meta,
        "spectrogram": spectrogram,
    }


def decode_audio_morse_only(filename: str, data: bytes) -> dict[str, Any]:
    ext = get_extension(filename)
    with managed_temp_file(data, suffix=f".{ext}" if ext else "") as tmp_path:
        mono, sr, meta = _load_audio_from_path(tmp_path)
        morse = decode_audio_morse_signal(mono, sr)
    return {
        "filename": filename,
        "metadata": meta,
        "morse": morse,
    }


def extract_audio_lsb_only(
    filename: str,
    data: bytes,
    *,
    bit_order: str = "msb-first",
    stop_at_null: bool = True,
) -> dict[str, Any]:
    ext = get_extension(filename)
    with managed_temp_file(data, suffix=f".{ext}" if ext else "") as tmp_path:
        _, _, meta = _load_audio_from_path(tmp_path)
        lsb = extract_audio_lsb_from_path(
            tmp_path, ext, bit_order=bit_order, stop_at_null=stop_at_null
        )
    return {
        "filename": filename,
        "file_size": len(data),
        "hashes": compute_hashes(data),
        "metadata": meta,
        "lsb": lsb,
    }
