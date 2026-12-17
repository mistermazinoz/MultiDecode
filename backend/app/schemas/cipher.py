"""Pydantic schemas for Cipher Decoder endpoints."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

CipherAlgorithm = Literal[
    "base64",
    "binary",
    "hex",
    "ascii",
    "rot13",
    "caesar",
    "xor",
    "url",
    "morse",
]


class CipherRequest(BaseModel):
    algorithm: CipherAlgorithm
    text: str = Field(..., min_length=1, max_length=200_000)
    options: dict[str, Any] = Field(default_factory=dict)


class CipherResponse(BaseModel):
    algorithm: str
    mode: Literal["encode", "decode"]
    result: str
    input_length: int
    output_length: int
    byte_length: int
    notes: list[str] = Field(default_factory=list)


class CaesarBruteforceRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=20_000)


class CaesarShiftCandidate(BaseModel):
    shift: int
    result: str


class CaesarBruteforceResponse(BaseModel):
    input_length: int
    candidates: list[CaesarShiftCandidate]
