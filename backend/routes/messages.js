/**
 * ============================================================
 * MESSAGES ROUTES — Messaging & Communication API Endpoints
 * ============================================================
 * Handles single message dispatch, bulk targeted messaging,
 * delivery history, custom templates, opt-out preferences,
 * and delivery webhooks with strict school isolation.
 * ============================================================
 */
const express = require('express');
const router = express.Router();
const supabase = require('../lib/supabase');
const messagingService = require('../services/messaging/MessagingService');
const { requireRole } = require('../middleware/auth');
const { normalizePhoneNumber } = require('../utils/phone');

const defaultTemplates = [
    { id: 1, name: 'Attendance Absent Alert', category: 'attendance', channel: 'both', content: 'Dear Parent, Your child {{student_name}} was marked absent today ({{date}}) at {{school_name}}. Please contact school office if unexpected.', variables: ['student_name', 'date', 'school_name'] },
    { id: 2, name: 'Fee Payment Due Reminder', category: 'fee', channel: 'both', content: 'Dear Parent, This is a reminder that ₹{{amount_due}} is pending for {{student_name}}. Please clear dues at the earliest. Regards, {{school_name}}', variables: ['student_name', 'amount_due', 'school_name'] },
    { id: 3, name: 'Exam Result Notification', category: 'exam', channel: 'both', content: 'Dear Parent, The exam results for {{student_name}} ({{exam_name}}) are published! Score: {{percentage}}% (Grade: {{grade}}). Regards, {{school_name}}', variables: ['student_name', 'exam_name', 'percentage', 'grade', 'school_name'] },
    { id: 4, name: 'General School Announcement', category: 'announcement', channel: 'both', content: 'Dear Parent/Student, Important Announcement from {{school_name}}: {{message}}. Date: {{date}}.', variables: ['school_name', 'message', 'date'] }
];

/**
 * GET /api/messages/templates
 * Returns global system templates and school-specific templates
 */
router.get('/templates', async (req, res) => {
    try {
        const schoolId = req.user.schoolId;

        let query = supabase
            .from('message_templates')
            .select('*')
            .order('name');

        if (req.user.app_role !== 'superadmin') {
            query = query.or(`school_id.is.null,school_id.eq.${schoolId || 0}`);
        }

        const { data, error } = await query;
        if (error || !data || data.length === 0) {
            return res.json(defaultTemplates);
        }

        res.json(data);
    } catch (err) {
        console.warn('[Messages] Database templates fallback used:', err.message);
        res.json(defaultTemplates);
    }
});

/**
 * POST /api/messages/templates
 * Create a new message template
 */
router.post('/templates', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const { name, category, channel, content, variables } = req.body;
        const schoolId = req.user.schoolId;

        if (!name || !content) {
            return res.status(400).json({ error: 'Template name and content are required' });
        }

        const { data, error } = await supabase
            .from('message_templates')
            .insert({
                school_id: req.user.app_role === 'superadmin' ? (req.body.schoolId || null) : schoolId,
                name,
                category: category || 'general',
                channel: channel || 'both',
                content,
                variables: Array.isArray(variables) ? variables : [],
                is_system: false
            })
            .select()
            .single();

        if (error) throw error;
        res.status(201).json(data);
    } catch (err) {
        console.error('[Messages] Create template error:', err);
        res.status(500).json({ error: 'Failed to create template' });
    }
});

/**
 * PUT /api/messages/templates/:id
 * Update an existing template
 */
router.put('/templates/:id', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const { name, category, channel, content, variables } = req.body;
        const schoolId = req.user.schoolId;

        let query = supabase
            .from('message_templates')
            .update({ name, category, channel, content, variables, updated_at: new Date().toISOString() })
            .eq('id', req.params.id);

        if (req.user.app_role !== 'superadmin') {
            query = query.eq('school_id', schoolId);
        }

        const { data, error } = await query.select().single();
        if (error) throw error;

        res.json(data);
    } catch (err) {
        console.error('[Messages] Update template error:', err);
        res.status(500).json({ error: 'Failed to update template' });
    }
});

/**
 * POST /api/messages/send
 * Dispatch a single WhatsApp/SMS message to one recipient.
 *
 * Security rules:
 *  - schooladmin / teacher: recipientId is REQUIRED.
 *    Recipient must belong to the authenticated user's school.
 *    Phone number is always resolved from the database — the
 *    frontend-supplied phone is ignored for scoped roles.
 *  - superadmin: recipientId still required; school scoping is
 *    authoritative from the DB record, not the request body.
 */
router.post('/send', requireRole('superadmin', 'schooladmin', 'teacher'), async (req, res) => {
    try {
        const { recipientType, recipientId, channel, templateId, message, variables } = req.body;

        if (!message) {
            return res.status(400).json({ error: 'message content is required' });
        }

        if (!recipientId) {
            return res.status(400).json({ error: 'recipientId is required' });
        }

        // For school-scoped roles the school is always from the JWT — never the request body.
        const userSchoolId = req.user.schoolId;
        const isSuperAdmin = req.user.app_role === 'superadmin';

        // Resolve recipient from the database
        const rType = (recipientType || 'student').toLowerCase();
        const table = rType === 'teacher' ? 'teachers' : 'students';

        const { data: recipientRow, error: dbErr } = await supabase
            .from(table)
            .select('id, name, phone, school_id, guardian_phone, class, section')
            .eq('id', recipientId)
            .single();

        if (dbErr || !recipientRow) {
            return res.status(404).json({ error: 'Recipient not found' });
        }

        // School isolation check — non-superadmin users can only message
        // recipients that belong to their own school.
        if (!isSuperAdmin && String(recipientRow.school_id) !== String(userSchoolId)) {
            console.warn(
                `[Messages:Security] User ${req.user.userId} (school ${userSchoolId}) ` +
                `attempted to message recipient ${recipientId} from school ${recipientRow.school_id}`
            );
            return res.status(403).json({ error: 'Access denied: recipient does not belong to your school' });
        }

        // Phone always comes from the database — never from the frontend
        const resolvedPhone = rType === 'teacher'
            ? recipientRow.phone
            : (recipientRow.guardian_phone || recipientRow.phone);

        if (!resolvedPhone) {
            return res.status(400).json({ error: 'Recipient has no phone number on record' });
        }

        const schoolId = isSuperAdmin ? (recipientRow.school_id || userSchoolId) : userSchoolId;

        const mergedVariables = {
            student_name: recipientRow.name,
            class:        recipientRow.class || '',
            section:      recipientRow.section || '',
            ...(variables || {})
        };

        const result = await messagingService.sendMessage({
            schoolId,
            senderUserId: req.user.userId,
            recipientType: rType,
            recipientId,
            recipientName: recipientRow.name,
            phone: resolvedPhone,
            channel: channel || 'whatsapp',
            templateId,
            message,
            variables: mergedVariables
        });

        res.json(result);
    } catch (err) {
        console.error('[Messages] Send single error:', err);
        res.status(500).json({ error: 'Failed to send message: ' + err.message });
    }
});

/**
 * POST /api/messages/bulk
 * Dispatch bulk WhatsApp/SMS messages to targeted recipient groups.
 *
 * Security rules:
 *  - schooladmin: recipients resolved exclusively from their school_id (from JWT).
 *    Frontend cannot supply recipient IDs or phone numbers.
 *  - teacher: not allowed for bulk dispatch.
 *  - superadmin: schoolId still derived from JWT or explicit body field;
 *    recipients always resolved from the database.
 */
router.post('/bulk', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const { recipientGroup, classFilter, recipientType, channel, templateId, message, defaultVariables } = req.body;

        // School id always from JWT — for schooladmin it is authoritative.
        // Superadmin may pass an explicit target schoolId in the body.
        const schoolId = req.user.app_role === 'superadmin'
            ? (req.body.schoolId || req.user.schoolId)
            : req.user.schoolId;

        if (!schoolId) {
            return res.status(400).json({ error: 'School context required' });
        }

        if (!message) {
            return res.status(400).json({ error: 'Message content is required' });
        }

        // Recipients are ALWAYS resolved from the database using the authoritative schoolId.
        // The frontend cannot supply recipient IDs, phone numbers, or school overrides.
        let recipientsList = [];

        if (recipientGroup === 'teachers' || recipientType === 'teacher') {
            const { data: teachers, error } = await supabase
                .from('teachers')
                .select('id, name, phone, subject, school_id')
                .eq('school_id', schoolId);
            if (error) throw error;

            recipientsList = (teachers || []).map(t => ({
                id: t.id,
                name: t.name,
                phone: t.phone,          // always from DB
                recipientType: 'teacher',
                variables: { name: t.name, subject: t.subject || '' }
            }));
        } else {
            let q = supabase
                .from('students')
                .select('id, name, phone, guardian, guardian_phone, class, attendance_pct, school_id')
                .eq('school_id', schoolId);

            if (classFilter && classFilter !== 'all') {
                q = q.eq('class', classFilter);
            }

            const { data: students, error } = await q;
            if (error) throw error;

            const target = recipientType || 'parent';
            recipientsList = (students || []).map(s => ({
                id: s.id,
                name: target === 'parent' ? (s.guardian || s.name + ' Parent') : s.name,
                studentName: s.name,
                parentName: s.guardian || 'Parent',
                phone: target === 'parent'
                    ? (s.guardian_phone || s.phone)   // always from DB
                    : s.phone,
                class: s.class,
                recipientType: target,
                variables: {
                    student_name: s.name,
                    parent_name: s.guardian || 'Parent',
                    class: s.class || '',
                    attendance_percentage: s.attendance_pct || '85',
                    amount_due: '0'
                }
            }));
        }

        // Filter out items without a phone number stored in the database.
        const validRecipients = recipientsList.filter(r => r.phone && String(r.phone).length >= 8);

        if (validRecipients.length === 0) {
            return res.status(400).json({ error: 'No recipients with valid phone numbers found for this group' });
        }

        const result = await messagingService.sendBulk({
            schoolId,
            senderUserId: req.user.userId,
            recipients: validRecipients,
            channel: channel || 'whatsapp',
            templateId,
            message,
            defaultVariables: defaultVariables || {}
        });

        res.json(result);
    } catch (err) {
        console.error('[Messages] Send bulk error:', err);
        res.status(500).json({ error: 'Failed to dispatch bulk messages: ' + err.message });
    }
});

/**
 * GET /api/messages/history
 * Fetch paginated message history filtered by authenticated user's school_id
 */
router.get('/history', async (req, res) => {
    try {
        const schoolId = req.user.schoolId;

        let query = supabase
            .from('message_logs')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(100);

        if (req.user.app_role !== 'superadmin') {
            query = query.eq('school_id', schoolId);
        }

        const { data, error } = await query;
        if (error || !data || data.length === 0) {
            return res.json(messagingService.inMemoryLogs || []);
        }

        res.json(data);
    } catch (err) {
        console.warn('[Messages] Get history using memory fallback:', err.message);
        res.json(messagingService.inMemoryLogs || []);
    }
});

/**
 * GET /api/messages/preferences
 * Fetch communication opt-out preferences
 */
router.get('/preferences', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const schoolId = req.user.schoolId;
        let query = supabase
            .from('communication_preferences')
            .select('*');

        if (req.user.app_role !== 'superadmin') {
            query = query.eq('school_id', schoolId);
        }

        const { data, error } = await query;
        if (error || !data) {
            return res.json([]);
        }

        res.json(data);
    } catch (err) {
        console.warn('[Messages] Get preferences DB fallback:', err.message);
        res.json([]);
    }
});

/**
 * PUT /api/messages/preferences
 * Update opt-out preferences for a phone number
 */
router.put('/preferences', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const { phone, whatsappEnabled, smsEnabled } = req.body;
        const schoolId = req.user.schoolId;

        if (!phone) {
            return res.status(400).json({ error: 'Phone number is required' });
        }

        const normalized = normalizePhoneNumber(phone);

        const { data, error } = await supabase
            .from('communication_preferences')
            .upsert({
                school_id: schoolId,
                phone: normalized,
                whatsapp_enabled: whatsappEnabled !== undefined ? Boolean(whatsappEnabled) : true,
                sms_enabled: smsEnabled !== undefined ? Boolean(smsEnabled) : true,
                updated_at: new Date().toISOString()
            }, { onConflict: 'school_id,phone' })
            .select()
            .single();

        if (error) throw error;
        res.json(data);
    } catch (err) {
        console.error('[Messages] Update preferences error:', err);
        res.status(500).json({ error: 'Failed to update communication preference' });
    }
});

/**
 * POST /api/messages/webhook
 * Public webhook endpoint for WhatsApp/SMS provider status updates
 */
router.post('/webhook', async (req, res) => {
    try {
        const webhookSecret = process.env.MESSAGING_WEBHOOK_SECRET || 'schoolsync_webhook_secret_key';
        const signature = req.headers['x-webhook-secret'] || req.headers['x-hub-signature-256'] || req.query.secret;

        // Verify webhook signature if configured
        if (process.env.NODE_ENV === 'production' && signature !== webhookSecret) {
            console.warn('[Messages:Webhook] Unauthorized webhook attempt');
            return res.status(403).json({ error: 'Invalid webhook signature' });
        }

        const waEvent = messagingService.whatsappProvider.parseWebhookEvent(req);
        const event = waEvent || messagingService.smsProvider.parseWebhookEvent(req);

        if (event && event.providerMessageId) {
            console.log(`📡 [Webhook] Status update for ${event.providerMessageId} -> ${event.status}`);
            await supabase
                .from('message_logs')
                .update({
                    status: event.status,
                    error_message: event.errorMessage || null
                })
                .eq('provider_message_id', event.providerMessageId);
        }

        res.json({ success: true, received: true });
    } catch (err) {
        console.error('[Messages] Webhook error:', err);
        res.status(500).json({ error: 'Webhook processing failed' });
    }
});

module.exports = router;
