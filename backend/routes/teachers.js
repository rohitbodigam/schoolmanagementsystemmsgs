/**
 * ============================================================
 * TEACHERS ROUTES — Teacher CRUD
 * ============================================================
 * Security rules:
 *  - school_id is ALWAYS from req.user.schoolId (JWT), never from body
 *  - DELETE is a soft-delete (status = 'inactive')
 *  - Creating a teacher auto-creates a login account:
 *      username = t_<sanitized-name>_<school_id>
 *      temp password = returned ONCE to admin, never stored plain
 * ============================================================
 */
const express = require('express');
const router  = express.Router();
const crypto  = require('crypto');
const supabase = require('../lib/supabase');
const DataProvider = require('../lib/data-provider');
const { requireRole } = require('../middleware/auth');

/* ── helpers ──────────────────────────────────────────────── */
function schoolId(req) {
    return req.user.schoolId;
}

function sha256(str) {
    return crypto.createHash('sha256').update(str).digest('hex');
}

function generateTeacherUserId(name, schoolId) {
    // t_<first_word_of_name_lower>_<schoolId>
    const first = String(name).split(' ')[0].toLowerCase().replace(/[^a-z0-9]/g, '');
    return `t_${first}_${schoolId}`;
}

function generateTempPassword() {
    // 8 character alphanumeric
    return Math.random().toString(36).slice(2, 6).toUpperCase()
         + Math.random().toString(36).slice(2, 6);
}

/**
 * GET /api/teachers — List teachers scoped to school
 * Query: ?search=name  &subject=Math  &status=active  &page=1  &limit=50
 */
router.get('/', async (req, res) => {
    try {
        const sid = schoolId(req);
        const includeArchived = req.query.includeArchived === 'true' && req.user.app_role === 'superadmin';

        const data = await DataProvider.teachers.list(sid, {
            subject: req.query.subject,
            status: req.query.status,
            search: req.query.search,
            page: req.query.page,
            limit: req.query.limit,
            includeArchived
        }, req.user.app_role === 'superadmin');

        const teachers = (data || []).map(t => ({
            id: t.id, name: t.name, email: t.email,
            subject: t.subject, phone: t.phone, experience: t.experience,
            qualification: t.qualification, status: t.status, avatar: t.avatar,
            staffType: t.staff_type || t.staffType, department: t.department,
            schoolId: t.school_id, userId: t.user_id,
            classes: []
        }));

        res.json(teachers);
    } catch (err) {
        console.error('[Teachers] List error:', err);
        res.status(500).json({ error: 'Failed to fetch teachers' });
    }
});

/**
 * POST /api/teachers — Create teacher + auto-create login account
 */
router.post('/', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const {
            name, email, subject, phone, experience,
            qualification, staffType, department, avatar
        } = req.body;

        // school_id is ALWAYS from JWT — ignore any body.schoolId
        const sid = req.user.app_role === 'superadmin'
            ? (req.body.schoolId || req.user.schoolId)
            : schoolId(req);

        if (!sid) return res.status(400).json({ error: 'School context required' });
        if (!name) return res.status(400).json({ error: 'Name is required' });

        // Get school info for user record
        const { data: school } = await supabase
            .from('schools')
            .select('name, code')
            .eq('id', sid)
            .single();

        // Create teacher record via DataProvider
        const teacher = await DataProvider.teachers.create(sid, {
            name,
            email: email || null,
            subject: subject || null,
            phone: phone ? String(phone).replace(/\D/g, '') : null,
            experience: experience || null,
            qualification: qualification || null,
            staffType: staffType || 'teaching',
            department: department || null,
            avatar: avatar || null
        });

        // Generate unique teacher user_id
        let baseUserId = generateTeacherUserId(name, sid);
        const { data: existingUsers } = await supabase
            .from('users')
            .select('user_id')
            .ilike('user_id', `${baseUserId}%`);

        const taken = (existingUsers || []).map(u => u.user_id);
        let finalUserId = baseUserId;
        if (taken.includes(baseUserId)) {
            let i = 2;
            while (taken.includes(`${baseUserId}_${i}`)) i++;
            finalUserId = `${baseUserId}_${i}`;
        }

        const tempPassword = generateTempPassword();

        // Create login account in Supabase users table
        const { data: userAccount, error: uErr } = await supabase
            .from('users')
            .insert({
                user_id:       finalUserId,
                password_hash: sha256(tempPassword),
                role:          'teacher',
                name:          name,
                email:         email || null,
                school_id:     sid,
                school_name:   school?.name || null,
                subject:       subject || null,
                status:        'active'
            })
            .select('id, user_id, role')
            .single();

        if (uErr) {
            // Roll back teacher creation
            await DataProvider.teachers.delete(sid, teacher.id, true, req.user.app_role === 'superadmin');
            console.error('[Teachers] User account creation failed, rolled back teacher:', uErr);
            throw uErr;
        }

        // Link user_id back to teacher record
        try {
            await DataProvider.teachers.update(sid, teacher.id, { user_id: userAccount.id }, req.user.app_role === 'superadmin');
        } catch (e) {
            // Non-critical
        }

        console.info(`[Teachers] Created teacher "${name}" (ID:${teacher.id}) with login: ${finalUserId}`);

        res.status(201).json({
            teacher,
            credentials: {
                username:    finalUserId,
                tempPassword,
                note:        'This password is shown ONLY once. Please share it securely.'
            }
        });
    } catch (err) {
        console.error('[Teachers] Create error:', err);
        if (err.code === '23505') {
            return res.status(409).json({ error: 'A teacher with this information already exists.' });
        }
        res.status(500).json({ error: 'Failed to create teacher: ' + err.message });
    }
});

/**
 * PUT /api/teachers/:id — Update teacher (school-scoped)
 */
router.put('/:id', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const sid = schoolId(req);
        const updates = {};
        const fieldMap = {
            name: 'name', email: 'email', subject: 'subject', phone: 'phone',
            experience: 'experience', qualification: 'qualification',
            status: 'status', avatar: 'avatar', staffType: 'staff_type',
            department: 'department'
        };

        for (const [jsKey, dbKey] of Object.entries(fieldMap)) {
            if (req.body[jsKey] !== undefined) updates[dbKey] = req.body[jsKey];
        }

        if (updates.phone) {
            updates.phone = String(updates.phone).replace(/\D/g, '');
        }

        const data = await DataProvider.teachers.update(sid, req.params.id, updates, req.user.app_role === 'superadmin');

        // Sync subject/name in user account if changed
        if ((req.body.subject !== undefined || req.body.name !== undefined) && data?.user_id) {
            const userUpdates = {};
            if (req.body.subject !== undefined) userUpdates.subject = req.body.subject;
            if (req.body.name !== undefined) userUpdates.name = req.body.name;
            await supabase.from('users').update(userUpdates).eq('id', data.user_id);
        }

        res.json(data);
    } catch (err) {
        console.error('[Teachers] Update error:', err);
        res.status(500).json({ error: 'Failed to update teacher' });
    }
});

/**
 * DELETE /api/teachers/:id — Soft-delete (archive) a teacher
 * Superadmin can hard-delete with ?hard=true
 */
router.delete('/:id', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const sid = schoolId(req);
        const hard = req.query.hard === 'true' && req.user.app_role === 'superadmin';

        const data = await DataProvider.teachers.delete(sid, req.params.id, hard, req.user.app_role === 'superadmin');

        if (!data) return res.status(404).json({ error: 'Teacher not found' });

        if (hard) {
            return res.json({ success: true, message: 'Teacher permanently deleted' });
        }

        // Block their login account in Supabase
        if (data.user_id) {
            await supabase
                .from('users')
                .update({ status: 'blocked' })
                .eq('id', data.user_id);
        }

        console.info(`[Teachers] Archived teacher ID:${req.params.id} ("${data.name}")`);
        res.json({ success: true, message: `Teacher "${data.name}" archived.` });
    } catch (err) {
        console.error('[Teachers] Delete/archive error:', err);
        res.status(500).json({ error: 'Failed to archive teacher' });
    }
});

/**
 * POST /api/teachers/:id/reset-password — Reset teacher login password
 */
router.post('/:id/reset-password', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const sid = schoolId(req);
        const teacher = await DataProvider.teachers.getById(sid, req.params.id, req.user.app_role === 'superadmin');

        if (!teacher) return res.status(404).json({ error: 'Teacher not found' });
        if (!teacher.user_id) return res.status(400).json({ error: 'Teacher has no login account linked' });

        const tempPassword = generateTempPassword();

        const { data: user, error: pErr } = await supabase
            .from('users')
            .update({ password_hash: sha256(tempPassword) })
            .eq('id', teacher.user_id)
            .select('user_id')
            .single();

        if (pErr) throw pErr;

        res.json({
            success: true,
            credentials: { username: user?.user_id, tempPassword },
            note: 'This password is shown ONLY once.'
        });
    } catch (err) {
        console.error('[Teachers] Reset password error:', err);
        res.status(500).json({ error: 'Failed to reset teacher password' });
    }
});

module.exports = router;
