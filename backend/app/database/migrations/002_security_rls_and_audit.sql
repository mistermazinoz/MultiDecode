-- MultiDecode — Supabase PostgreSQL Security Hardening & RLS Migration
-- Migration: 002_security_rls_and_audit.sql
-- Purpose:
--   1. Enable Row Level Security (RLS) on all MultiDecode tables.
--   2. Revoke direct table permissions from public/anon/authenticated roles so
--      the publishable key CANNOT read, insert, update, or delete any rows.
--   3. Allow access strictly to the backend service_role (Least Privilege).
--   4. Create security_events audit table & automatic DELETE audit trigger.
--
-- Run this script once in Supabase Dashboard -> SQL Editor.

-- 1. Create security_events table for persistent intrusion/audit logging
CREATE TABLE IF NOT EXISTS public.security_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_type VARCHAR(64) NOT NULL,
    severity VARCHAR(16) NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    client_ip VARCHAR(64),
    method VARCHAR(12),
    endpoint VARCHAR(180),
    message TEXT NOT NULL,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_security_events_created_at
    ON public.security_events (created_at DESC);
CREATE INDEX IF NOT EXISTS ix_security_events_severity
    ON public.security_events (severity);
CREATE INDEX IF NOT EXISTS ix_security_events_event_type
    ON public.security_events (event_type);

-- 2. Enable & Force Row Level Security on ALL tables
ALTER TABLE public.analysis_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analysis_history FORCE ROW LEVEL SECURITY;

ALTER TABLE public.decoded_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.decoded_results FORCE ROW LEVEL SECURITY;

ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs FORCE ROW LEVEL SECURITY;

ALTER TABLE public.security_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_events FORCE ROW LEVEL SECURITY;

-- 3. Revoke all privileges from PUBLIC, anon, and authenticated roles
--    (All database access must go strictly through the FastAPI Backend)
REVOKE ALL ON TABLE public.analysis_history FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.decoded_results FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.activity_logs FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.security_events FROM PUBLIC, anon, authenticated;

-- 4. Grant explicit access only to service_role (Backend FastAPI)
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.analysis_history TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.decoded_results TO service_role;
GRANT SELECT, INSERT, DELETE ON TABLE public.activity_logs TO service_role;
GRANT SELECT, INSERT ON TABLE public.security_events TO service_role;

-- 5. Explicit RLS policies (service_role only; default deny for everyone else)
DROP POLICY IF EXISTS backend_service_only_analysis_history ON public.analysis_history;
CREATE POLICY backend_service_only_analysis_history
    ON public.analysis_history
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS backend_service_only_decoded_results ON public.decoded_results;
CREATE POLICY backend_service_only_decoded_results
    ON public.decoded_results
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS backend_service_only_activity_logs ON public.activity_logs;
CREATE POLICY backend_service_only_activity_logs
    ON public.activity_logs
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS backend_service_only_security_events ON public.security_events;
CREATE POLICY backend_service_only_security_events
    ON public.security_events
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- 6. Database-level audit trigger whenever a row is deleted from analysis_history
CREATE OR REPLACE FUNCTION public.audit_analysis_history_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.activity_logs (activity_type, description)
    VALUES (
        'AUDIT_DELETE',
        'Deleted analysis_history record ' || OLD.id::text || ' (' || LEFT(OLD.filename, 120) || ')'
    );
    RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_analysis_history_delete ON public.analysis_history;
CREATE TRIGGER trg_audit_analysis_history_delete
    AFTER DELETE ON public.analysis_history
    FOR EACH ROW
    EXECUTE FUNCTION public.audit_analysis_history_delete();
