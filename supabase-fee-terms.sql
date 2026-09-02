-- ============================================================
-- SchoolSync — Term-Based Fee System Migration
-- Run this in Supabase SQL Editor ONCE.
-- ============================================================

-- ─── TABLE: fee_terms ────────────────────────────────────────
-- Each school defines N terms per academic year.
-- percentage must add up to 100 across all terms of a school.
CREATE TABLE IF NOT EXISTS fee_terms (
    id          BIGSERIAL PRIMARY KEY,
    school_id   BIGINT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    name        TEXT   NOT NULL,          -- e.g. "Term 1", "Q1", "Half-Yearly"
    term_order  INT    NOT NULL DEFAULT 1, -- display/sort order
    percentage  NUMERIC(5,2) NOT NULL,    -- e.g. 33.33, 25, 50
    due_date    DATE   NOT NULL,           -- last date to pay this term
    academic_year TEXT DEFAULT '2025-26', -- e.g. "2025-26"
    created_at  TIMESTAMPTZ DEFAULT now(),
    updated_at  TIMESTAMPTZ DEFAULT now(),
    UNIQUE (school_id, name, academic_year)
);

DROP TRIGGER IF EXISTS fee_terms_updated_at ON fee_terms;
CREATE TRIGGER fee_terms_updated_at
    BEFORE UPDATE ON fee_terms
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ─── TABLE: term_payments ────────────────────────────────────
-- Tracks whether a student has paid a given term's fee.
-- Linked to the global fees table for the base total_fee amount.
CREATE TABLE IF NOT EXISTS term_payments (
    id            BIGSERIAL PRIMARY KEY,
    school_id     BIGINT NOT NULL REFERENCES schools(id)   ON DELETE CASCADE,
    student_id    BIGINT NOT NULL REFERENCES students(id)  ON DELETE CASCADE,
    fee_term_id   BIGINT NOT NULL REFERENCES fee_terms(id) ON DELETE CASCADE,
    fee_id        BIGINT REFERENCES fees(id) ON DELETE SET NULL, -- parent annual fee record
    term_amount   NUMERIC(10,2) NOT NULL,  -- calculated: total_fee * (percentage/100)
    paid_amount   NUMERIC(10,2) DEFAULT 0,
    status        TEXT DEFAULT 'unpaid' CHECK (status IN ('paid','partial','unpaid')),
    payment_date  DATE,
    receipt       TEXT,
    remarks       TEXT,
    created_at    TIMESTAMPTZ DEFAULT now(),
    updated_at    TIMESTAMPTZ DEFAULT now(),
    UNIQUE (student_id, fee_term_id)
);

DROP TRIGGER IF EXISTS term_payments_updated_at ON term_payments;
CREATE TRIGGER term_payments_updated_at
    BEFORE UPDATE ON term_payments
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ─── INDEXES ─────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_fee_terms_school_id     ON fee_terms(school_id);
CREATE INDEX IF NOT EXISTS idx_fee_terms_due_date      ON fee_terms(due_date);
CREATE INDEX IF NOT EXISTS idx_term_payments_school    ON term_payments(school_id);
CREATE INDEX IF NOT EXISTS idx_term_payments_student   ON term_payments(student_id);
CREATE INDEX IF NOT EXISTS idx_term_payments_term      ON term_payments(fee_term_id);
CREATE INDEX IF NOT EXISTS idx_term_payments_status    ON term_payments(school_id, status);

-- ─── ROW LEVEL SECURITY ───────────────────────────────────────
ALTER TABLE fee_terms      ENABLE ROW LEVEL SECURITY;
ALTER TABLE term_payments  ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_isolation_fee_terms"     ON fee_terms;
CREATE POLICY "tenant_isolation_fee_terms" ON fee_terms FOR ALL
USING (get_jwt_role() = 'superadmin' OR school_id = get_jwt_school_id());

DROP POLICY IF EXISTS "tenant_isolation_term_payments" ON term_payments;
CREATE POLICY "tenant_isolation_term_payments" ON term_payments FOR ALL
USING (get_jwt_role() = 'superadmin' OR school_id = get_jwt_school_id());

-- ─── DEFAULTERS VIEW (convenience) ───────────────────────────
-- Returns all term_payments that are overdue (due_date < today, not fully paid)
CREATE OR REPLACE VIEW term_defaulters AS
SELECT
    tp.id,
    tp.school_id,
    tp.student_id,
    s.name          AS student_name,
    s.class         AS class,
    ft.name         AS term_name,
    ft.due_date,
    ft.academic_year,
    tp.term_amount,
    tp.paid_amount,
    (tp.term_amount - tp.paid_amount) AS balance,
    tp.status,
    tp.fee_id
FROM term_payments tp
JOIN fee_terms ft ON ft.id = tp.fee_term_id
JOIN students  s  ON s.id  = tp.student_id
WHERE
    tp.status != 'paid'
    AND ft.due_date < CURRENT_DATE;
