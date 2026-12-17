"""SQLAlchemy ORM models matching Supabase PostgreSQL schema."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Index,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import DeclarativeBase, relationship


class Base(DeclarativeBase):
    pass


class AnalysisHistory(Base):
    __tablename__ = "analysis_history"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    filename = Column(String(255), nullable=False)
    file_type = Column(String(120), nullable=False)
    file_size = Column(BigInteger, nullable=False, default=0)
    analysis_type = Column(String(64), nullable=False)
    status = Column(String(32), nullable=False, default="completed")
    sha256 = Column(String(64), nullable=False)
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    decoded_results = relationship(
        "DecodedResult",
        back_populates="analysis",
        cascade="all, delete-orphan",
        lazy="selectin",
    )

    __table_args__ = (
        CheckConstraint("file_size >= 0", name="ck_analysis_history_file_size_nonneg"),
        Index("ix_analysis_history_created_at", "created_at"),
        Index("ix_analysis_history_analysis_type", "analysis_type"),
        Index("ix_analysis_history_sha256", "sha256"),
        Index("ix_analysis_history_status", "status"),
    )


class DecodedResult(Base):
    __tablename__ = "decoded_results"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    analysis_id = Column(
        UUID(as_uuid=True),
        ForeignKey("analysis_history.id", ondelete="CASCADE"),
        nullable=False,
    )
    result_type = Column(String(64), nullable=False)
    result_content = Column(Text, nullable=True)
    # Column name in PostgreSQL is "metadata"; mapped to result_metadata in ORM
    result_metadata = Column("metadata", JSONB, nullable=False, default=dict)
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    analysis = relationship("AnalysisHistory", back_populates="decoded_results")

    __table_args__ = (
        Index("ix_decoded_results_analysis_id", "analysis_id"),
        Index("ix_decoded_results_result_type", "result_type"),
    )


class ActivityLog(Base):
    __tablename__ = "activity_logs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    activity_type = Column(String(64), nullable=False)
    description = Column(Text, nullable=False)
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    __table_args__ = (
        Index("ix_activity_logs_created_at", "created_at"),
        Index("ix_activity_logs_activity_type", "activity_type"),
    )
