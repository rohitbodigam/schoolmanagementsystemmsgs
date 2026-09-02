-- ============================================================
-- SUPABASE RLS HARDENING MIGRATION
-- Run this in your Supabase SQL Editor after deployment.
--
-- Purpose: Ensure anonymous / unauthenticated users CANNOT
-- read any data from protected tables even if they call the
-- Supabase PostgREST endpoint directly (bypassing the backend).
-- ============================================================

-- ── Step 1: Revoke all access from anon and public roles ────

-- Students
REVOKE ALL ON public.students FROM anon;
REVOKE ALL ON public.students FROM PUBLIC;

-- Teachers
REVOKE ALL ON public.teachers FROM anon;
REVOKE ALL ON public.teachers FROM PUBLIC;

-- Fees
REVOKE ALL ON public.fees FROM anon;
REVOKE ALL ON public.fees FROM PUBLIC;

-- Fee Payments
REVOKE ALL ON public.fee_payments FROM anon;
REVOKE ALL ON public.fee_payments FROM PUBLIC;

-- Attendance Records
REVOKE ALL ON public.attendance_records FROM anon;
REVOKE ALL ON public.attendance_records FROM PUBLIC;

-- Marks / Exams
REVOKE ALL ON public.exams FROM anon;
REVOKE ALL ON public.exams FROM PUBLIC;

REVOKE ALL ON public.exam_results FROM anon;
REVOKE ALL ON public.exam_results FROM PUBLIC;

-- Users table (contains hashed passwords)
REVOKE ALL ON public.users FROM anon;
REVOKE ALL ON public.users FROM PUBLIC;

-- Announcements
REVOKE ALL ON public.announcements FROM anon;
REVOKE ALL ON public.announcements FROM PUBLIC;

-- Schools (sensitive: revenue data)
REVOKE ALL ON public.schools FROM anon;
REVOKE ALL ON public.schools FROM PUBLIC;

-- ── Step 2: Add explicit DENY policies as a safety net ──────
-- These block anon even if the role accidentally gets SELECT
-- granted back by future migrations.

-- Students
DROP POLICY IF EXISTS "deny_anon_students" ON public.students;
CREATE POLICY "deny_anon_students"
    ON public.students
    AS RESTRICTIVE
    FOR ALL
    TO anon
    USING (false);

-- Teachers
DROP POLICY IF EXISTS "deny_anon_teachers" ON public.teachers;
CREATE POLICY "deny_anon_teachers"
    ON public.teachers
    AS RESTRICTIVE
    FOR ALL
    TO anon
    USING (false);

-- Fees
DROP POLICY IF EXISTS "deny_anon_fees" ON public.fees;
CREATE POLICY "deny_anon_fees"
    ON public.fees
    AS RESTRICTIVE
    FOR ALL
    TO anon
    USING (false);

-- Fee Payments
DROP POLICY IF EXISTS "deny_anon_fee_payments" ON public.fee_payments;
CREATE POLICY "deny_anon_fee_payments"
    ON public.fee_payments
    AS RESTRICTIVE
    FOR ALL
    TO anon
    USING (false);

-- Attendance Records
DROP POLICY IF EXISTS "deny_anon_attendance" ON public.attendance_records;
CREATE POLICY "deny_anon_attendance"
    ON public.attendance_records
    AS RESTRICTIVE
    FOR ALL
    TO anon
    USING (false);

-- Exams
DROP POLICY IF EXISTS "deny_anon_exams" ON public.exams;
CREATE POLICY "deny_anon_exams"
    ON public.exams
    AS RESTRICTIVE
    FOR ALL
    TO anon
    USING (false);

-- Exam Results
DROP POLICY IF EXISTS "deny_anon_exam_results" ON public.exam_results;
CREATE POLICY "deny_anon_exam_results"
    ON public.exam_results
    AS RESTRICTIVE
    FOR ALL
    TO anon
    USING (false);

-- Users (hashed passwords)
DROP POLICY IF EXISTS "deny_anon_users" ON public.users;
CREATE POLICY "deny_anon_users"
    ON public.users
    AS RESTRICTIVE
    FOR ALL
    TO anon
    USING (false);

-- Announcements
DROP POLICY IF EXISTS "deny_anon_announcements" ON public.announcements;
CREATE POLICY "deny_anon_announcements"
    ON public.announcements
    AS RESTRICTIVE
    FOR ALL
    TO anon
    USING (false);

-- Schools
DROP POLICY IF EXISTS "deny_anon_schools" ON public.schools;
CREATE POLICY "deny_anon_schools"
    ON public.schools
    AS RESTRICTIVE
    FOR ALL
    TO anon
    USING (false);

-- ── Step 3: Verify existing JWT-based policies are in place ──
-- The existing policies using get_jwt_role() / get_jwt_school_id()
-- remain in effect for authenticated (service_role) connections.
-- The backend uses service_role which bypasses RLS — this is correct
-- since the backend itself enforces school_id isolation from the JWT.
--
-- If you want to restrict service_role too, use Supabase Edge Functions
-- instead of the PostgREST API with service_role key.

-- ── Verification Query ────────────────────────────────────────
-- After running this migration, test from the browser console:
--
-- fetch('https://YOUR_PROJECT.supabase.co/rest/v1/students', {
--   headers: { 'apikey': 'YOUR_ANON_KEY' }
-- }).then(r => r.json()).then(console.log)
--
-- Expected result: permission denied / empty array / 403 error
-- If you see student data: check the policies above were applied.
