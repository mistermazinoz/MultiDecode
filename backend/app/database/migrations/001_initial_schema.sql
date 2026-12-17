-- MultiDecode — Supabase PostgreSQL Initial Schema Migration
-- Migration: 001_initial_schema.sql
-- Safe to run in Supabase SQL Editor or via psql.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- A. analysis_history
CREATE TABLE IF NOT EXISTS public.analysis_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    filename VARCHAR(255) NOT NULL,
    file_type VARCHAR(120) NOT NULL,
    file_size BIGINT NOT NULL DEFAULT 0 CHECK (file_size >= 0),
    analysis_type VARCHAR(64) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'completed' CHECK (
        status IN ('completed', 'signal_flagged', 'clean_no_match', 'error')
    ),
    sha256 CHAR(64) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_analysis_history_created_at
    ON public.analysis_history (created_at DESC);
CREATE INDEX IF NOT EXISTS ix_analysis_history_analysis_type
    ON public.analysis_history (analysis_type);
CREATE INDEX IF NOT EXISTS ix_analysis_history_sha256
    ON public.analysis_history (sha256);
CREATE INDEX IF NOT EXISTS ix_analysis_history_status
    ON public.analysis_history (status);

-- B. decoded_results
CREATE TABLE IF NOT EXISTS public.decoded_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    analysis_id UUID NOT NULL
        REFERENCES public.analysis_history (id)
        ON DELETE CASCADE,
    result_type VARCHAR(64) NOT NULL,
    result_content TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_decoded_results_analysis_id
    ON public.decoded_results (analysis_id);
CREATE INDEX IF NOT EXISTS ix_decoded_results_result_type
    ON public.decoded_results (result_type);
CREATE INDEX IF NOT EXISTS ix_decoded_results_metadata_gin
    ON public.decoded_results USING GIN (metadata);

-- C. activity_logs
CREATE TABLE IF NOT EXISTS public.activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    activity_type VARCHAR(64) NOT NULL,
    description TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_activity_logs_created_at
    ON public.activity_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS ix_activity_logs_activity_type
    ON public.activity_logs (activity_type);
