"""Deterministic, Unicode-aware classical cipher and encoding/decoding service."""

from __future__ import annotations

import base64
import re
from typing import Any
from urllib.parse import quote, unquote

MORSE_ENCODE_MAP: dict[str, str] = {
    "A": ".-",
    "B": "-...",
    "C": "-.-.",
    "D": "-..",
    "E": ".",
    "F": "..-.",
    "G": "--.",
    "H": "....",
    "I": "..",
    "J": ".---",
    "K": "-.-",
    "L": ".-..",
    "M": "--",
    "N": "-.",
    "O": "---",
    "P": ".--.",
    "Q": "--.-",
    "R": ".-.",
    "S": "...",
    "T": "-",
    "U": "..-",
    "V": "...-",
    "W": ".--",
    "X": "-..-",
    "Y": "-.--",
    "Z": "--..",
    "0": "-----",
    "1": ".----",
    "2": "..---",
    "3": "...--",
    "4": "....-",
    "5": ".....",
    "6": "-....",
    "7": "--...",
    "8": "---..",
    "9": "----.",
    ".": ".-.-.-",
    ",": "--..--",
    "?": "..--..",
    "'": ".----.",
    "!": "-.-.--",
    "/": "-..-.",
    "(": "-.--.",
    ")": "-.--.-",
    "&": ".-...",
    ":": "---...",
    ";": "-.-.-.",
    "=": "-...-",
    "+": ".-.-.",
    "-": "-....-",
    "_": "..--.-",
    '"': ".-..-.",
    "$": "...-..-",
    "@": ".--.-.",
}

MORSE_DECODE_MAP: dict[str, str] = {v: k for k, v in MORSE_ENCODE_MAP.items()}


class CipherError(ValueError):
    """Domain error raised for invalid cipher input or options."""


def _caesar_transform(text: str, shift: int) -> str:
    effective = shift % 26
    out: list[str] = []
    for ch in text:
        code = ord(ch)
        if 65 <= code <= 90:
            out.append(chr(((code - 65 + effective) % 26) + 65))
        elif 97 <= code <= 122:
            out.append(chr(((code - 97 + effective) % 26) + 97))
        else:
            out.append(ch)
    return "".join(out)


def caesar_bruteforce(text: str) -> list[dict[str, Any]]:
    """Return all 25 Caesar cipher shift decryption candidates."""
    return [
        {"shift": shift, "result": _caesar_transform(text, -shift)}
        for shift in range(1, 26)
    ]


def _xor_bytes(data: bytes, key: bytes) -> bytes:
    key_len = len(key)
    return bytes(b ^ key[i % key_len] for i, b in enumerate(data))


def _encode_morse(text: str) -> tuple[str, list[str]]:
    notes: list[str] = []
    unsupported: set[str] = set()
    words = text.upper().split()
    encoded_words: list[str] = []
    for word in words:
        symbols: list[str] = []
        for ch in word:
            if ch in MORSE_ENCODE_MAP:
                symbols.append(MORSE_ENCODE_MAP[ch])
            else:
                unsupported.add(ch)
        if symbols:
            encoded_words.append(" ".join(symbols))
    if unsupported:
        notes.append(
            f"Skipped unsupported Morse characters: {', '.join(sorted(unsupported))}"
        )
    return " / ".join(encoded_words), notes


def _decode_morse(text: str) -> tuple[str, list[str]]:
    notes: list[str] = []
    # Normalize unicode dashes/dots and word dividers
    normalized = (
        text.strip()
        .replace("·", ".")
        .replace("•", ".")
        .replace("−", "-")
        .replace("—", "-")
        .replace("–", "-")
        .replace("|", "/")
    )
    if not normalized:
        raise CipherError("Morse input is empty.")

    # Split words by '/', '//', or 3+ spaces
    word_chunks = re.split(r"\s*/+\s*|\s{3,}", normalized)
    decoded_words: list[str] = []
    unknown_tokens: list[str] = []

    for word_chunk in word_chunks:
        if not word_chunk.strip():
            continue
        letters: list[str] = []
        for token in word_chunk.strip().split():
            if token in MORSE_DECODE_MAP:
                letters.append(MORSE_DECODE_MAP[token])
            else:
                unknown_tokens.append(token)
                letters.append("?")
        decoded_words.append("".join(letters))

    if not decoded_words:
        raise CipherError("No valid Morse code symbols ('.' or '-') found.")
    if unknown_tokens:
        notes.append(
            f"Unrecognized Morse token(s) replaced with '?': {', '.join(unknown_tokens[:8])}"
        )
    return " ".join(decoded_words), notes


def process_cipher(
    algorithm: str,
    mode: str,
    text: str,
    options: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Execute encode or decode for the requested algorithm."""
    opts = options or {}
    notes: list[str] = []

    if mode not in {"encode", "decode"}:
        raise CipherError("Mode must be 'encode' or 'decode'.")

    if algorithm == "base64":
        if mode == "encode":
            result = base64.b64encode(text.encode("utf-8")).decode("ascii")
        else:
            compact = re.sub(r"\s+", "", text)
            # Add missing padding safely when length mod 4 is 2 or 3
            rem = len(compact) % 4
            if rem == 1:
                raise CipherError("Invalid Base64 length.")
            if rem in {2, 3}:
                compact += "=" * (4 - rem)
                notes.append("Added missing Base64 '=' padding automatically.")
            try:
                raw = base64.b64decode(compact, validate=True)
            except Exception as exc:
                raise CipherError("Invalid Base64 input characters or padding.") from exc
            try:
                result = raw.decode("utf-8")
            except UnicodeDecodeError:
                result = raw.decode("latin-1")
                notes.append("Decoded bytes are non-UTF-8; displayed using Latin-1 fallback.")

    elif algorithm == "binary":
        if mode == "encode":
            raw = text.encode("utf-8")
            result = " ".join(f"{byte:08b}" for byte in raw)
        else:
            bits_only = re.sub(r"[^01]", "", text)
            if not bits_only:
                raise CipherError("Binary input must contain '0' and '1' digits.")
            if re.search(r"[^01\s,_-]", text):
                raise CipherError("Binary input contains invalid non-binary characters.")
            if len(bits_only) % 8 != 0:
                raise CipherError(
                    f"Binary bitstream length ({len(bits_only)} bits) must be a multiple of 8."
                )
            raw = bytes(int(bits_only[i : i + 8], 2) for i in range(0, len(bits_only), 8))
            try:
                result = raw.decode("utf-8")
            except UnicodeDecodeError:
                result = raw.decode("latin-1")
                notes.append("Decoded binary is non-UTF-8; displayed using Latin-1 fallback.")

    elif algorithm == "hex":
        if mode == "encode":
            result = text.encode("utf-8").hex()
        else:
            cleaned = re.sub(r"(0x|\\x|[\s,:-])", "", text, flags=re.IGNORECASE)
            if not cleaned:
                raise CipherError("Hex input is empty.")
            if len(cleaned) % 2 != 0:
                raise CipherError("Hex string must have an even number of hexadecimal digits.")
            try:
                raw = bytes.fromhex(cleaned)
            except ValueError as exc:
                raise CipherError("Invalid hexadecimal characters detected.") from exc
            try:
                result = raw.decode("utf-8")
            except UnicodeDecodeError:
                result = raw.decode("latin-1")
                notes.append("Decoded hex bytes are non-UTF-8; displayed using Latin-1 fallback.")

    elif algorithm == "ascii":
        if mode == "encode":
            raw = text.encode("utf-8")
            result = " ".join(str(b) for b in raw)
        else:
            tokens = [t for t in re.split(r"[\s,;]+", text.strip()) if t]
            if not tokens:
                raise CipherError("Provide space- or comma-separated decimal byte values (0-255).")
            values: list[int] = []
            for tok in tokens:
                if not tok.isdigit():
                    raise CipherError(f"Invalid ASCII decimal value: '{tok}'.")
                val = int(tok)
                if not 0 <= val <= 255:
                    raise CipherError(f"Byte value '{val}' out of valid range (0-255).")
                values.append(val)
            raw = bytes(values)
            try:
                result = raw.decode("utf-8")
            except UnicodeDecodeError:
                result = raw.decode("latin-1")
                notes.append("Decoded bytes are non-UTF-8; displayed using Latin-1 fallback.")

    elif algorithm == "rot13":
        result = _caesar_transform(text, 13)

    elif algorithm == "caesar":
        try:
            shift = int(opts.get("shift", 3))
        except (TypeError, ValueError) as exc:
            raise CipherError("Caesar cipher shift must be an integer between 1 and 25.") from exc
        if not 1 <= shift <= 25:
            raise CipherError("Caesar cipher shift must be between 1 and 25.")
        delta = shift if mode == "encode" else -shift
        result = _caesar_transform(text, delta)

    elif algorithm == "xor":
        key_str = str(opts.get("key", ""))
        if not key_str:
            raise CipherError("XOR cipher requires a non-empty key.")
        key_bytes = key_str.encode("utf-8")
        input_format = str(opts.get("input_format", "auto")).lower()

        if mode == "encode":
            xored = _xor_bytes(text.encode("utf-8"), key_bytes)
            result = xored.hex()
            notes.append("XOR output is hex-encoded to preserve non-printable bytes losslessly.")
        else:
            cleaned_hex = re.sub(r"\s+", "", text)
            is_valid_hex = (
                len(cleaned_hex) > 0
                and len(cleaned_hex) % 2 == 0
                and bool(re.fullmatch(r"[0-9a-fA-F]+", cleaned_hex))
            )
            if input_format == "hex" or (input_format == "auto" and is_valid_hex):
                raw_input = bytes.fromhex(cleaned_hex)
                notes.append("Interpreted XOR input as hexadecimal bytes.")
            else:
                raw_input = text.encode("utf-8")
                notes.append("Interpreted XOR input as raw UTF-8 text.")

            decoded_bytes = _xor_bytes(raw_input, key_bytes)
            try:
                result = decoded_bytes.decode("utf-8")
            except UnicodeDecodeError:
                result = decoded_bytes.decode("latin-1")
                notes.append("XOR output contains non-UTF-8 bytes; displayed using Latin-1 fallback.")

    elif algorithm == "url":
        if mode == "encode":
            result = quote(text, safe="")
        else:
            result = unquote(text)

    elif algorithm == "morse":
        if mode == "encode":
            result, notes = _encode_morse(text)
        else:
            result, notes = _decode_morse(text)

    else:
        raise CipherError(f"Unsupported algorithm: {algorithm}")

    return {
        "algorithm": algorithm,
        "mode": mode,
        "result": result,
        "input_length": len(text),
        "output_length": len(result),
        "byte_length": len(result.encode("utf-8")),
        "notes": notes,
    }
