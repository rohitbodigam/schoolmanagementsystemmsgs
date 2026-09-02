-- ============================================================
-- SchoolSync — Production Migration SQL
-- Run this in the Supabase SQL Editor BEFORE deploying
-- the new backend routes.
--
-- Safe to run on existing databases: uses IF NOT EXISTS and
-- ALTER TABLE IF NOT EXIST patterns. Does NOT drop any tables.
-- ============================================================

-- ─── STEP 1: Add archived status to students/teachers ────────
-- (The existing CHECK constraints need to be updated to include 'archived')
-- First drop the old constraint, then re-add with 'archived' included.

ALTER TABLE students DROP CONSTRAINT IF EXISTS students_status_check;
ALTER TABLE students ADD CONSTRAINT students_status_check
    CHECK (status IN ('active', 'inactive', 'archived'));

ALTER TABLE teachers DROP CONSTRAINT IF EXISTS teachers_status_check;
ALTER TABLE teachers ADD CONSTRAINT teachers_status_check
    CHECK (status IN ('active', 'inactive', 'archived'));

-- ─── STEP 2: Add user_id link to students/teachers ───────────
-- This links a student/teacher record to their login account.
ALTER TABLE students ADD COLUMN IF NOT EXISTS user_id BIGINT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE teachers ADD COLUMN IF NOT EXISTS user_id BIGINT REFERENCES users(id) ON DELETE SET NULL;

-- ─── STEP 3: ACADEMIC YEARS table ────────────────────────────
CREATE TABLE IF NOT EXISTS academic_years (
    id          BIGSERIAL PRIMARY KEY,
    school_id   BIGINT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    name        TEXT NOT NULL,         -- e.g. "2025-26"
    start_date  DATE NOT NULL,
    end_date    DATE NOT NULL,
    is_current  BOOLEAN DEFAULT false,
    created_at  TIMESTAMPTZ DEFAULT now(),
    updated_at  TIMESTAMPTZ DEFAULT now(),
    UNIQUE (school_id, name)
);

DROP TRIGGER IF EXISTS academic_years_updated_at ON academic_years;
CREATE TRIGGER academic_years_updated_at
    BEFORE UPDATE ON academic_years
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Ensure only one current academic year per school (partial unique index)
CREATE UNIQUE INDEX IF NOT EXISTS idx_academic_years_one_current
    ON academic_years (school_id)
    WHERE is_current = true;

-- ─── STEP 4: STUDENT ENROLLMENTS table ───────────────────────
-- Tracks a student's class assignment per academic year.
-- Enables promotion workflow and academic year history.
CREATE TABLE IF NOT EXISTS student_enrollments (
    id               BIGSERIAL PRIMARY KEY,
    school_id        BIGINT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    student_id       BIGINT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    academic_year_id BIGINT NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
    class            TEXT NOT NULL,
    section          TEXT,
    status           TEXT DEFAULT 'active'
                     CHECK (status IN ('active', 'promoted', 'graduated', 'transferred', 'held_back', 'skip')),
    promoted_to_class TEXT,
    promoted_at      TIMESTAMPTZ,
    created_at       TIMESTAMPTZ DEFAULT now(),
    UNIQUE (student_id, academic_year_id)
);

CREATE INDEX IF NOT EXISTS idx_enrollments_school_id    ON student_enrollments(school_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_student_id   ON student_enrollments(student_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_year_id      ON student_enrollments(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_school_year  ON student_enrollments(school_id, academic_year_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_class        ON student_enrollments(school_id, academic_year_id, class);

-- ─── STEP 5: SCHOOL EVENTS / CALENDAR table ──────────────────
CREATE TABLE IF NOT EXISTS school_events (
    id           BIGSERIAL PRIMARY KEY,
    school_id    BIGINT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    title        TEXT NOT NULL,
    description  TEXT,
    event_type   TEXT DEFAULT 'general'
                 CHECK (event_type IN ('holiday','exam','meeting','sports','cultural',
                                       'fee_deadline','announcement','class_event','general')),
    start_date   DATE NOT NULL,
    end_date     DATE,
    all_day      BOOLEAN DEFAULT true,
    class_filter TEXT,    -- NULL = all classes, otherwise specific class like "10-A"
    color        TEXT,    -- optional hex color for calendar display
    created_by   TEXT,
    created_at   TIMESTAMPTZ DEFAULT now(),
    updated_at   TIMESTAMPTZ DEFAULT now()
);

DROP TRIGGER IF EXISTS school_events_updated_at ON school_events;
CREATE TRIGGER school_events_updated_at
    BEFORE UPDATE ON school_events
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX IF NOT EXISTS idx_events_school_id    ON school_events(school_id);
CREATE INDEX IF NOT EXISTS idx_events_start_date   ON school_events(school_id, start_date);
CREATE INDEX IF NOT EXISTS idx_events_type         ON school_events(school_id, event_type);

-- ─── STEP 6: RLS Policies for new tables ─────────────────────
ALTER TABLE academic_years    ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE school_events     ENABLE ROW LEVEL SECURITY;

-- Use same get_jwt_role / get_jwt_school_id functions already defined in schema

DROP POLICY IF EXISTS "tenant_isolation_academic_years" ON academic_years;
CREATE POLICY "tenant_isolation_academic_years" ON academic_years FOR ALL
USING (get_jwt_role() = 'superadmin' OR school_id = get_jwt_school_id());

DROP POLICY IF EXISTS "tenant_isolation_enrollments" ON student_enrollments;
CREATE POLICY "tenant_isolation_enrollments" ON student_enrollments FOR ALL
USING (get_jwt_role() = 'superadmin' OR school_id = get_jwt_school_id());

DROP POLICY IF EXISTS "tenant_isolation_events" ON school_events;
CREATE POLICY "tenant_isolation_events" ON school_events FOR ALL
USING (get_jwt_role() = 'superadmin' OR school_id = get_jwt_school_id());

-- ─── STEP 7: Backfill — create default "2025-26" academic year ─
-- For every existing school, create a "2025-26" academic year
-- and set it as current. This is safe to run multiple times
-- because of the UNIQUE (school_id, name) constraint — it
-- will just skip if the row already exists.

INSERT INTO academic_years (school_id, name, start_date, end_date, is_current)
SELECT id, '2025-26', '2025-04-01', '2026-03-31', true
FROM schools
ON CONFLICT (school_id, name) DO NOTHING;

-- ─── STEP 8: Backfill student_enrollments from current students ─
-- Create enrollment records for all active students using the
-- 2025-26 academic year.

INSERT INTO student_enrollments (school_id, student_id, academic_year_id, class, status)
SELECT
    s.school_id,
    s.id AS student_id,
    ay.id AS academic_year_id,
    COALESCE(s.class, 'Unknown') AS class,
    'active' AS status
FROM students s
JOIN academic_years ay
    ON ay.school_id = s.school_id
    AND ay.name = '2025-26'
WHERE s.status != 'archived'
ON CONFLICT (student_id, academic_year_id) DO NOTHING;

-- ─── STEP 9: Performance indexes ─────────────────────────────
CREATE INDEX IF NOT EXISTS idx_students_user_id  ON students(user_id);
CREATE INDEX IF NOT EXISTS idx_teachers_user_id  ON teachers(user_id);
CREATE INDEX IF NOT EXISTS idx_students_status   ON students(school_id, status);
CREATE INDEX IF NOT EXISTS idx_teachers_status   ON teachers(school_id, status);
CREATE INDEX IF NOT EXISTS idx_students_class    ON students(school_id, class);

-- ─── STEP 10: Update subjects RLS ────────────────────────────
-- Ensure subjects table has RLS policies
DROP POLICY IF EXISTS "tenant_isolation_subjects" ON subjects;
CREATE POLICY "tenant_isolation_subjects" ON subjects FOR ALL
USING (get_jwt_role() = 'superadmin' OR school_id = get_jwt_school_id());

DROP POLICY IF EXISTS "tenant_isolation_class_subjects" ON class_subjects;
CREATE POLICY "tenant_isolation_class_subjects" ON class_subjects FOR ALL
USING (get_jwt_role() = 'superadmin' OR school_id = get_jwt_school_id());

-- ─── DONE ─────────────────────────────────────────────────────
-- Summary of what this migration adds:
-- 1. students.status now includes 'archived' (soft-delete)
-- 2. teachers.status now includes 'archived' (soft-delete)
-- 3. students.user_id FK → users.id
-- 4. teachers.user_id FK → users.id
-- 5. academic_years table (one per school, one current at a time)
-- 6. student_enrollments table (class + year history)
-- 7. school_events table (calendar)
-- 8. RLS policies for all three new tables
-- 9. Backfilled default 2025-26 year for all existing schools
-- 10. Backfilled enrollment records for all active students
-- 11. Performance indexes on new FKs
-- 12. Subjects/class_subjects RLS policies confirmed
