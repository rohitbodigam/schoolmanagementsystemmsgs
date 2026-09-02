-- ============================================================
-- SUPABASE SQL MIGRATION — MESSAGING & COMMUNICATION SYSTEM
-- ============================================================

-- 1. MESSAGE LOGS TABLE
CREATE TABLE IF NOT EXISTS public.message_logs (
    id BIGSERIAL PRIMARY KEY,
    school_id BIGINT NOT NULL,
    sender_user_id VARCHAR(100) NOT NULL,
    recipient_type VARCHAR(20) NOT NULL, -- 'student', 'parent', 'teacher'
    recipient_id VARCHAR(100),
    recipient_name VARCHAR(255),
    recipient_phone VARCHAR(50) NOT NULL,
    channel VARCHAR(20) NOT NULL,        -- 'whatsapp', 'sms'
    template_id BIGINT,
    message TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'queued', -- 'queued', 'sending', 'sent', 'delivered', 'failed'
    provider_message_id VARCHAR(255),
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    sent_at TIMESTAMPTZ
);

-- Indexes for performance & school isolation queries
CREATE INDEX IF NOT EXISTS idx_msg_logs_school_id ON public.message_logs(school_id);
CREATE INDEX IF NOT EXISTS idx_msg_logs_recipient ON public.message_logs(recipient_id);
CREATE INDEX IF NOT EXISTS idx_msg_logs_status ON public.message_logs(status);
CREATE INDEX IF NOT EXISTS idx_msg_logs_created_at ON public.message_logs(created_at DESC);


-- 2. MESSAGE TEMPLATES TABLE
CREATE TABLE IF NOT EXISTS public.message_templates (
    id BIGSERIAL PRIMARY KEY,
    school_id BIGINT, -- NULL for system-wide global templates, or specific school ID
    name VARCHAR(255) NOT NULL,
    category VARCHAR(50) NOT NULL DEFAULT 'general', -- 'attendance', 'fee', 'exam', 'announcement', 'general'
    channel VARCHAR(20) NOT NULL DEFAULT 'both',      -- 'whatsapp', 'sms', 'both'
    content TEXT NOT NULL,
    variables TEXT[] DEFAULT '{}',
    is_system BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_msg_templates_school ON public.message_templates(school_id);


-- 3. COMMUNICATION PREFERENCES / OPT-OUT TABLE
CREATE TABLE IF NOT EXISTS public.communication_preferences (
    id BIGSERIAL PRIMARY KEY,
    school_id BIGINT NOT NULL,
    phone VARCHAR(50) NOT NULL,
    whatsapp_enabled BOOLEAN DEFAULT TRUE,
    sms_enabled BOOLEAN DEFAULT TRUE,
    opted_out_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(school_id, phone)
);

CREATE INDEX IF NOT EXISTS idx_comm_pref_phone ON public.communication_preferences(school_id, phone);


-- 4. ROW LEVEL SECURITY (RLS) POLICIES
ALTER TABLE public.message_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communication_preferences ENABLE ROW LEVEL SECURITY;

-- Revoke public & anon access
REVOKE ALL ON public.message_logs FROM anon, public;
REVOKE ALL ON public.message_templates FROM anon, public;
REVOKE ALL ON public.communication_preferences FROM anon, public;

-- Grant permissions to authenticated service role
GRANT ALL ON public.message_logs TO service_role, authenticated;
GRANT ALL ON public.message_templates TO service_role, authenticated;
GRANT ALL ON public.communication_preferences TO service_role, authenticated;


-- 5. SEED SYSTEM TEMPLATES IF EMPTY
INSERT INTO public.message_templates (school_id, name, category, channel, content, variables, is_system)
VALUES 
(
    NULL,
    'Attendance Absent Alert',
    'attendance',
    'both',
    'Dear Parent, Your child {{student_name}} was marked absent today ({{date}}) at {{school_name}}. Please contact school office if unexpected.',
    ARRAY['student_name', 'date', 'school_name'],
    TRUE
),
(
    NULL,
    'Fee Payment Due Reminder',
    'fee',
    'both',
    'Dear Parent, This is a reminder that ₹{{amount_due}} is pending for {{student_name}}. Please clear dues at the earliest. Regards, {{school_name}}',
    ARRAY['student_name', 'amount_due', 'school_name'],
    TRUE
),
(
    NULL,
    'Exam Result Notification',
    'exam',
    'both',
    'Dear Parent, The exam results for {{student_name}} ({{exam_name}}) are published! Score: {{percentage}}% (Grade: {{grade}}). Regards, {{school_name}}',
    ARRAY['student_name', 'exam_name', 'percentage', 'grade', 'school_name'],
    TRUE
),
(
    NULL,
    'General School Announcement',
    'announcement',
    'both',
    'Dear Parent/Student, Important Announcement from {{school_name}}: {{message}}. Date: {{date}}.',
    ARRAY['school_name', 'message', 'date'],
    TRUE
)
ON CONFLICT DO NOTHING;
