"""Database environment configuration for Supabase PostgreSQL & Supabase API."""

from __future__ import annotations

import os


def get_database_url() -> str | None:
    """Return SQLAlchemy-compatible PostgreSQL URL if DATABASE_URL is configured."""
    raw = os.getenv("DATABASE_URL", "").strip()
    if not raw:
        return None
    if raw.startswith("postgres://"):
        return "postgresql+psycopg://" + raw[len("postgres://") :]
    if raw.startswith("postgresql://") and "+psycopg" not in raw:
        return "postgresql+psycopg://" + raw[len("postgresql://") :]
    return raw


def get_supabase_url() -> str | None:
    raw = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
    return raw or None


def get_supabase_secret_key() -> str | None:
    raw = os.getenv("SUPABASE_SECRET_KEY", "").strip()
    return raw or None


def is_sqlalchemy_configured() -> bool:
    return get_database_url() is not None


def is_supabase_api_configured() -> bool:
    return bool(get_supabase_url() and get_supabase_secret_key())


def is_database_configured() -> bool:
    """True if either direct PostgreSQL (SQLAlchemy) or Supabase Backend API is configured."""
    return is_sqlalchemy_configured() or is_supabase_api_configured()
