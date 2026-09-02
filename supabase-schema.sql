-- ============================================================
-- SchoolSync - Supabase PostgreSQL Schema (Multi-Tenant + Secure RLS)
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

-- ─── 1. SCHOOLS ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS schools (
    id          BIGSERIAL PRIMARY KEY,
    name        TEXT NOT NULL,
    code        TEXT NOT NULL UNIQUE,
    city        TEXT,
    plan        TEXT DEFAULT 'Basic' CHECK (plan IN ('Basic','Standard','Premium')),
    status      TEXT DEFAULT 'active' CHECK (status IN ('active','blocked')),
    revenue     BIGINT DEFAULT 0,
    joined      DATE DEFAULT CURRENT_DATE,
    logo        TEXT,
    created_at  TIMESTAMPTZ DEFAULT now(),
    updated_at  TIMESTAMPTZ DEFAULT now()
);

DROP TRIGGER IF EXISTS schools_updated_at ON schools;
CREATE TRIGGER schools_updated_at BEFORE UPDATE ON schools FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ─── 2. USERS (Custom Auth Table) ────────────────────────────
CREATE TABLE IF NOT EXISTS users (
    id            BIGSERIAL PRIMARY KEY,
    user_id       TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL CHECK (role IN ('superadmin','schooladmin','teacher','student')),
    name          TEXT NOT NULL,
    email         TEXT,
    school_id     BIGINT REFERENCES schools(id) ON DELETE CASCADE,
    school_name   TEXT,
    subject       TEXT,
    class         TEXT,
    status        TEXT DEFAULT 'active' CHECK (status IN ('active','blocked')),
    created_at    TIMESTAMPTZ DEFAULT now(),
    updated_at    TIMESTAMPTZ DEFAULT now()
);

DROP TRIGGER IF EXISTS users_updated_at ON users;
CREATE TRIGGER users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ─── 3. STUDENTS ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS students (
    id              BIGSERIAL PRIMARY KEY,
    school_id       BIGINT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    name            TEXT NOT NULL,
    email           TEXT,
    class           TEXT,
    roll            TEXT,
    gender          TEXT,
    phone           TEXT,
    guardian        TEXT,
    guardian_phone  TEXT,
    status          TEXT DEFAULT 'active' CHECK (status IN ('active','inactive')),
    dob             DATE,
    blood_group     TEXT,
    admission_no    TEXT,
    address         TEXT,
    avatar          TEXT,
    attendance_pct  NUMERIC(5,2) DEFAULT 0,
    avg_marks       NUMERIC(5,2) DEFAULT 0,
    created_at      TIMESTAMPTZ DEFAULT now(),
    updated_at      TIMESTAMPTZ DEFAULT now()
);

DROP TRIGGER IF EXISTS students_updated_at ON students;
CREATE TRIGGER students_updated_at BEFORE UPDATE ON students FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ─── 4. TEACHERS ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS teachers (
    id              BIGSERIAL PRIMARY KEY,
    school_id       BIGINT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    name            TEXT NOT NULL,
    email           TEXT,
    subject         TEXT,
    phone           TEXT,
    experience      TEXT,
    qualification   TEXT,
    status          TEXT DEFAULT 'active' CHECK (status IN ('active','inactive')),
    avatar          TEXT,
    staff_type      TEXT DEFAULT 'teaching',
    department      TEXT,
    classes         TEXT[] DEFAULT '{}',
    created_at      TIMESTAMPTZ DEFAULT now(),
    updated_at      TIMESTAMPTZ DEFAULT now()
);

DROP TRIGGER IF EXISTS teachers_updated_at ON teachers;
CREATE TRIGGER teachers_updated_at BEFORE UPDATE ON teachers FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ─── 5. ATTENDANCE ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS attendance (
    id          BIGSERIAL PRIMARY KEY,
    school_id   BIGINT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    student_id  BIGINT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    date        DATE NOT NULL,
    present     BOOLEAN DEFAULT false,
    class       TEXT,
    UNIQUE (student_id, date)
);

-- ─── 6. MARKS ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS marks (
    id          BIGSERIAL PRIMARY KEY,
    school_id   BIGINT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    student_id  BIGINT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    exam_name   TEXT NOT NULL DEFAULT 'Mid-Term Exam',
    math        NUMERIC(5,2) DEFAULT 0,
    english     NUMERIC(5,2) DEFAULT 0,
    science     NUMERIC(5,2) DEFAULT 0,
    hindi       NUMERIC(5,2) DEFAULT 0,
    social      NUMERIC(5,2) DEFAULT 0,
    cs          NUMERIC(5,2) DEFAULT 0,
    total       NUMERIC(6,2) GENERATED ALWAYS AS (math + english + science + hindi + social + cs) STORED,
    percentage  NUMERIC(5,2) GENERATED ALWAYS AS (ROUND((math + english + science + hindi + social + cs) / 6, 2)) STORED,
    class       TEXT,
    created_at  TIMESTAMPTZ DEFAULT now(),
    UNIQUE (student_id, exam_name)
);

-- ─── 7. FEES ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fees (
    id           BIGSERIAL PRIMARY KEY,
    school_id    BIGINT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    student_id   BIGINT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    student_name TEXT,
    class        TEXT,
    total_fee    NUMERIC(10,2) DEFAULT 0,
    paid         NUMERIC(10,2) DEFAULT 0,
    due          NUMERIC(10,2) GENERATED ALWAYS AS (total_fee - paid) STORED,
    status       TEXT DEFAULT 'unpaid' CHECK (status IN ('paid','partial','unpaid')),
    date         DATE,
    due_date     DATE,
    receipt      TEXT,
    created_at   TIMESTAMPTZ DEFAULT now(),
    updated_at   TIMESTAMPTZ DEFAULT now()
);

DROP TRIGGER IF EXISTS fees_updated_at ON fees;
CREATE TRIGGER fees_updated_at BEFORE UPDATE ON fees FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ─── 7B. FEE PAYMENTS ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fee_payments (
    id             BIGSERIAL PRIMARY KEY,
    school_id      BIGINT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    student_id     BIGINT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    fee_id         BIGINT NOT NULL REFERENCES fees(id) ON DELETE CASCADE,
    amount         NUMERIC(10,2) NOT NULL,
    payment_method TEXT,
    date           DATE,
    receipt        TEXT,
    remarks        TEXT,
    created_at     TIMESTAMPTZ DEFAULT now()
);

-- ─── 8. ANNOUNCEMENTS ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS announcements (
    id          BIGSERIAL PRIMARY KEY,
    school_id   BIGINT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    title       TEXT NOT NULL,
    message     TEXT,
    author      TEXT,
    priority    TEXT DEFAULT 'medium' CHECK (priority IN ('high','medium','low')),
    created_at  TIMESTAMPTZ DEFAULT now()
);

-- ─── 9. SUBJECTS ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS subjects (
    id          BIGSERIAL PRIMARY KEY,
    school_id   BIGINT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    name        TEXT NOT NULL,
    code        TEXT NOT NULL,
    type        TEXT DEFAULT 'Core' CHECK (type IN ('Core', 'Elective', 'Non-Academic', 'Arts')),
    created_at  TIMESTAMPTZ DEFAULT now(),
    UNIQUE (school_id, name)
);

-- ─── 10. CLASS_SUBJECTS (Mapping) ────────────────────────────
CREATE TABLE IF NOT EXISTS class_subjects (
    school_id   BIGINT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    class       TEXT NOT NULL,
    subject_id  BIGINT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    subject_name TEXT NOT NULL,
    PRIMARY KEY (school_id, class, subject_id)
);

-- ════════════════════════════════════════════════════════════
-- PERFORMANCE INDEXES (Fixed for Multi-Tenant Scaling)
-- ════════════════════════════════════════════════════════════
CREATE INDEX IF NOT EXISTS idx_users_school_id ON users(school_id);
CREATE INDEX IF NOT EXISTS idx_students_school_id ON students(school_id);
CREATE INDEX IF NOT EXISTS idx_teachers_school_id ON teachers(school_id);
CREATE INDEX IF NOT EXISTS idx_attendance_school_id ON attendance(school_id);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(date);
CREATE INDEX IF NOT EXISTS idx_attendance_school_date ON attendance(school_id, date);
CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON attendance(student_id, date);
CREATE INDEX IF NOT EXISTS idx_marks_school_id ON marks(school_id);
CREATE INDEX IF NOT EXISTS idx_fees_school_id ON fees(school_id);
CREATE INDEX IF NOT EXISTS idx_fee_payments_school_id ON fee_payments(school_id);
CREATE INDEX IF NOT EXISTS idx_announcements_school_id ON announcements(school_id);

-- ════════════════════════════════════════════════════════════
-- ROW LEVEL SECURITY (SECURE CUSTOM JWT BASED)
-- ════════════════════════════════════════════════════════════
ALTER TABLE schools       ENABLE ROW LEVEL SECURITY;
ALTER TABLE users         ENABLE ROW LEVEL SECURITY;
ALTER TABLE students      ENABLE ROW LEVEL SECURITY;
ALTER TABLE teachers      ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance    ENABLE ROW LEVEL SECURITY;
ALTER TABLE marks         ENABLE ROW LEVEL SECURITY;
ALTER TABLE fees          ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_payments  ENABLE ROW LEVEL SECURITY;
ALTER TABLE announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE subjects      ENABLE ROW LEVEL SECURITY;
ALTER TABLE class_subjects ENABLE ROW LEVEL SECURITY;

-- 1. Get the custom school_id from our JWT payload
CREATE OR REPLACE FUNCTION get_jwt_school_id() RETURNS BIGINT AS $$
BEGIN
  RETURN NULLIF(auth.jwt()->>'schoolId', '')::BIGINT;
END;
$$ LANGUAGE plpgsql STABLE;

-- 2. Get the role from our JWT payload
CREATE OR REPLACE FUNCTION get_jwt_role() RETURNS TEXT AS $$
BEGIN
  RETURN NULLIF(auth.jwt()->>'app_role', '')::TEXT;
END;
$$ LANGUAGE plpgsql STABLE;

-- 3. The policies!
-- If superadmin -> see everything.
-- Otherwise -> only see your own school_id.

DROP POLICY IF EXISTS "tenant_isolation_schools" ON schools;
CREATE POLICY "tenant_isolation_schools" ON schools FOR ALL 
USING (get_jwt_role() = 'superadmin' OR id = get_jwt_school_id());

DROP POLICY IF EXISTS "tenant_isolation_users" ON users;
CREATE POLICY "tenant_isolation_users" ON users FOR ALL 
USING (get_jwt_role() = 'superadmin' OR school_id = get_jwt_school_id()); 
-- Note: Login happens exclusively through the Node.js backend using the Service Role Key.

DROP POLICY IF EXISTS "tenant_isolation_students" ON students;
CREATE POLICY "tenant_isolation_students" ON students FOR ALL 
USING (get_jwt_role() = 'superadmin' OR school_id = get_jwt_school_id());

DROP POLICY IF EXISTS "tenant_isolation_teachers" ON teachers;
CREATE POLICY "tenant_isolation_teachers" ON teachers FOR ALL 
USING (get_jwt_role() = 'superadmin' OR school_id = get_jwt_school_id());

DROP POLICY IF EXISTS "tenant_isolation_attendance" ON attendance;
CREATE POLICY "tenant_isolation_attendance" ON attendance FOR ALL 
USING (get_jwt_role() = 'superadmin' OR school_id = get_jwt_school_id());

DROP POLICY IF EXISTS "tenant_isolation_marks" ON marks;
CREATE POLICY "tenant_isolation_marks" ON marks FOR ALL 
USING (get_jwt_role() = 'superadmin' OR school_id = get_jwt_school_id());

DROP POLICY IF EXISTS "tenant_isolation_fees" ON fees;
CREATE POLICY "tenant_isolation_fees" ON fees FOR ALL 
USING (get_jwt_role() = 'superadmin' OR school_id = get_jwt_school_id());

DROP POLICY IF EXISTS "tenant_isolation_fee_payments" ON fee_payments;
CREATE POLICY "tenant_isolation_fee_payments" ON fee_payments FOR ALL 
USING (get_jwt_role() = 'superadmin' OR school_id = get_jwt_school_id());

DROP POLICY IF EXISTS "tenant_isolation_announcements" ON announcements;
CREATE POLICY "tenant_isolation_announcements" ON announcements FOR ALL 
USING (get_jwt_role() = 'superadmin' OR school_id = get_jwt_school_id());
