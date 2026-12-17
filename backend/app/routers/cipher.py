"""FastAPI router for Cipher Decoder endpoints."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from app.schemas.cipher import (
    CaesarBruteforceRequest,
    CaesarBruteforceResponse,
    CipherRequest,
    CipherResponse,
)
from app.services.cipher_service import CipherError, caesar_bruteforce, process_cipher

router = APIRouter(prefix="/api/cipher", tags=["Cipher Decoder"])


@router.post("/encode", response_model=CipherResponse)
def encode_cipher(payload: CipherRequest):
    try:
        return process_cipher(
            algorithm=payload.algorithm,
            mode="encode",
            text=payload.text,
            options=payload.options,
        )
    except CipherError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/decode", response_model=CipherResponse)
def decode_cipher(payload: CipherRequest):
    try:
        return process_cipher(
            algorithm=payload.algorithm,
            mode="decode",
            text=payload.text,
            options=payload.options,
        )
    except CipherError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/caesar/bruteforce", response_model=CaesarBruteforceResponse)
def bruteforce_caesar(payload: CaesarBruteforceRequest):
    candidates = caesar_bruteforce(payload.text)
    return {
        "input_length": len(payload.text),
        "candidates": candidates,
    }
