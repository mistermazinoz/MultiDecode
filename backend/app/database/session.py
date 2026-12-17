"""SQLAlchemy session manager for Supabase PostgreSQL."""

from __future__ import annotations

from contextlib import contextmanager
from typing import Iterator

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.database.config import get_database_url, is_supabase_api_configured
from app.database.supabase_rest import probe_supabase_rest

_engine: Engine | None = None
_session_factory: sessionmaker[Session] | None = None


def get_engine() -> Engine | None:
    """Create and cache the SQLAlchemy engine only when DATABASE_URL is configured."""
    global _engine, _session_factory
    db_url = get_database_url()
    if not db_url:
        return None
    if _engine is None:
        _engine = create_engine(
            db_url,
            pool_pre_ping=True,
            pool_size=5,
            max_overflow=10,
            connect_args={"connect_timeout": 5},
        )
        _session_factory = sessionmaker(
            bind=_engine,
            autoflush=False,
            autocommit=False,
            expire_on_commit=False,
        )
    return _engine


@contextmanager
def get_db_session() -> Iterator[Session | None]:
    """Yield a live DB session if Supabase is configured, otherwise None."""
    engine = get_engine()
    if engine is None or _session_factory is None:
        yield None
        return

    session = _session_factory()
    try:
        yield session
        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def check_database_connectivity() -> dict[str, str | bool]:
    """Safely probe PostgreSQL (SQLAlchemy) or Supabase REST without exposing credentials."""
    engine = get_engine()
    if engine is not None:
        try:
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            return {"configured": True, "connected": True, "status": "connected"}
        except Exception:
            return {"configured": True, "connected": False, "status": "connection_error"}

    if is_supabase_api_configured():
        return probe_supabase_rest()

    return {"configured": False, "connected": False, "status": "not_configured"}
