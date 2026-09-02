-- ============================================================
-- SUPABASE SQL MIGRATION — WHATSAPP CONNECTIONS & MULTI-TENANT ISOLATION
-- ============================================================
-- Table: public.whatsapp_connections
--
-- Security Rules:
-- 1. WASENDER_PERSONAL_ACCESS_TOKEN is NEVER stored in database.
-- 2. session_api_key is stored here for backend messaging calls only,
--    and MUST NEVER be exposed in frontend API responses.
-- 3. Anonymous & public access is strictly REVOKED via RLS.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.whatsapp_connections (
    id              BIGSERIAL PRIMARY KEY,
    school_id       TEXT NOT NULL UNIQUE,
    session_id      TEXT NOT NULL,
    session_api_key TEXT,
    status          VARCHAR(30) NOT NULL DEFAULT 'disconnected',
    phone_number    VARCHAR(50),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for fast school lookup
CREATE INDEX IF NOT EXISTS idx_whatsapp_conn_school ON public.whatsapp_connections(school_id);

-- ── ROW LEVEL SECURITY (RLS) HARDENING ────────────────────────

-- Enable RLS
ALTER TABLE public.whatsapp_connections ENABLE ROW LEVEL SECURITY;

-- Revoke all direct permissions from anon and public roles
REVOKE ALL ON public.whatsapp_connections FROM anon, public;

-- Grant permissions ONLY to service_role and authenticated backend connections
GRANT ALL ON public.whatsapp_connections TO service_role;

-- Restrictive policy: Block anonymous PostgREST access completely
DROP POLICY IF EXISTS "deny_anon_whatsapp_connections" ON public.whatsapp_connections;
CREATE POLICY "deny_anon_whatsapp_connections"
    ON public.whatsapp_connections
    AS RESTRICTIVE
    FOR ALL
    TO anon
    USING (false);
