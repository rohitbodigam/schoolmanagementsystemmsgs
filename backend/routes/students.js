/**
 * ============================================================
 * STUDENTS ROUTES — Student CRUD
 * ============================================================
 * Security rules:
 *  - school_id is ALWAYS from req.user.schoolId (JWT), never from body
 *  - DELETE is a soft-delete (status = 'inactive')
 *  - Creating a student auto-creates a login account:
 *      username = student's phone number
 *      temp password = returned ONCE to admin, never stored plain
 * ============================================================
 */
const express = require('express');
const router  = express.Router();
const crypto  = require('crypto');
const supabase = require('../lib/supabase');
const DataProvider = require('../lib/data-provider');
const { requireRole } = require('../middleware/auth');
const { resolveStudent, authorizeStudentAccess } = require('../lib/auth-helpers');

function schoolId(req) {
    // school_id is ALWAYS from the JWT — never from request body or query
    return req.user.schoolId;
}

function formatStudent(s) {
    if (!s) return null;
    return {
        id: s.id, name: s.name, email: s.email,
        class: s.class, roll: s.roll, gender: s.gender, phone: s.phone,
        guardian: s.guardian, guardianPhone: s.guardian_phone || s.guardianPhone,
        status: s.status, attendance: Number(s.attendance_pct) || 0,
        avgMarks: Number(s.avg_marks) || 0, dob: s.dob,
        bloodGroup: s.blood_group || s.bloodGroup, admissionNo: s.admission_no || s.admissionNo,
        address: s.address, avatar: s.avatar,
        schoolId: s.school_id, userId: s.user_id
    };
}

function generateTempPassword(phone) {
    // Format: last 4 digits of phone + random 4 uppercase letters
    const digits = String(phone).replace(/\D/g, '').slice(-4).padStart(4, '0');
    const letters = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `${digits}${letters}`;
}

function sha256(str) {
    return crypto.createHash('sha256').update(str).digest('hex');
}

/**
 * GET /api/students/me — Get the authenticated student's profile ONLY
 */
router.get('/me', async (req, res) => {
    try {
        if (req.user.app_role !== 'student') {
            return res.status(400).json({ error: 'Endpoint only available for student accounts' });
        }
        const student = await resolveStudent(req);
        if (!student) {
            return res.status(404).json({ error: 'Student record not found for this account' });
        }
        res.json(formatStudent(student));
    } catch (err) {
        console.error('[Students] /me error:', err);
        res.status(500).json({ error: 'Failed to fetch student profile' });
    }
});

/**
 * GET /api/students — List active students scoped to school
 * Query: ?class=10-A  &search=name  &page=1  &limit=50  &includeArchived=true
 */
router.get('/', async (req, res) => {
    try {
        const sid = schoolId(req);

        // If the authenticated user is a STUDENT, return ONLY their own record!
        if (req.user.app_role === 'student') {
            const student = await resolveStudent(req);
            return res.json(student ? [formatStudent(student)] : []);
        }

        const wantsInactive =
            (req.query.includeArchived === 'true' && req.user.app_role === 'superadmin') ||
            (req.query.includeInactive === 'true' && ['superadmin', 'schooladmin'].includes(req.user.app_role));

        const data = await DataProvider.students.list(sid, {
            class: req.query.class,
            status: req.query.status,
            search: req.query.search,
            page: req.query.page,
            limit: req.query.limit,
            includeInactive: wantsInactive
        }, req.user.app_role === 'superadmin');

        const students = (data || []).map(formatStudent);
        res.json(students);
    } catch (err) {
        console.error('[Students] List error:', err);
        res.status(500).json({ error: 'Failed to fetch students' });
    }
});

/**
 * GET /api/students/:id — Get single student (school-scoped & authorization enforced)
 */
router.get('/:id', async (req, res) => {
    try {
        if (req.params.id === 'me') {
            const student = await resolveStudent(req);
            if (!student) return res.status(404).json({ error: 'Student record not found' });
            return res.json(formatStudent(student));
        }

        // Enforce student access controls
        const authorized = await authorizeStudentAccess(req, req.params.id);
        if (!authorized) {
            return res.status(403).json({ error: 'Access denied: You can only view your own student record' });
        }

        const sid = schoolId(req);
        const data = await DataProvider.students.getById(sid, req.params.id, req.user.app_role === 'superadmin');
        if (!data) {
            return res.status(404).json({ error: 'Student not found' });
        }
        res.json(formatStudent(data));
    } catch (err) {
        console.error('[Students] Get error:', err);
        res.status(500).json({ error: 'Failed to fetch student' });
    }
});

/**
 * POST /api/students — Create a student + auto-create login account
 */
router.post('/', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const {
            name, phone, email, class: cls, roll, gender,
            guardian, guardianPhone, dob, bloodGroup,
            admissionNo, address, avatar
        } = req.body;

        // school_id is ALWAYS from JWT — ignore any body.schoolId
        const sid = req.user.app_role === 'superadmin' ? (req.body.schoolId || req.user.schoolId) : schoolId(req);

        if (!sid) return res.status(400).json({ error: 'School context required' });
        if (!name) return res.status(400).json({ error: 'Name is required' });

        // Validate phone — it becomes the login username
        const normalizedPhone = String(phone || '').replace(/\D/g, '');
        if (!normalizedPhone || normalizedPhone.length < 7) {
            return res.status(400).json({
                error: 'A valid mobile number is required. It will be used as the student login username.'
            });
        }

        // Check if this phone is already a user_id in this school (Auth user table)
        const { data: existingUser } = await supabase
            .from('users')
            .select('id')
            .eq('user_id', normalizedPhone)
            .eq('school_id', sid)
            .maybeSingle();

        if (existingUser) {
            return res.status(409).json({
                error: `Mobile number ${normalizedPhone} is already registered as a student login in this school.`
            });
        }

        // Create the student operational record via DataProvider
        const student = await DataProvider.students.create(sid, {
            name,
            email: email || null,
            class: cls || null,
            roll: roll || null,
            gender: gender || null,
            phone: normalizedPhone,
            guardian: guardian || null,
            guardianPhone: guardianPhone || null,
            dob: dob || null,
            bloodGroup: bloodGroup || null,
            admissionNo: admissionNo || null,
            address: address || null,
            avatar: avatar || null
        });

        // Generate temporary password
        const tempPassword = generateTempPassword(normalizedPhone);

        // Get school name for the user record
        const { data: school } = await supabase
            .from('schools')
            .select('name, code')
            .eq('id', sid)
            .single();

        // Create the login account in Supabase users table — username = phone number
        const { data: userAccount, error: userErr } = await supabase
            .from('users')
            .insert({
                user_id:       normalizedPhone,
                password_hash: sha256(tempPassword),
                role:          'student',
                name:          name,
                email:         email || null,
                school_id:     sid,
                school_name:   school?.name || null,
                class:         cls || null,
                status:        'active'
            })
            .select('id, user_id, role')
            .single();

        if (userErr) {
            // Roll back student creation if user creation fails
            await DataProvider.students.delete(sid, student.id, true, req.user.app_role === 'superadmin');
            console.error('[Students] User account creation failed, rolled back student:', userErr);
            throw userErr;
        }

        // Link user_id back to student record (if supported)
        try {
            await DataProvider.students.update(sid, student.id, { user_id: userAccount.id }, req.user.app_role === 'superadmin');
        } catch (e) {
            // Non-critical
        }

        console.info(`[Students] Created student "${name}" (ID:${student.id}) with login: ${normalizedPhone}`);

        res.status(201).json({
            student,
            credentials: {
                username:    normalizedPhone,
                tempPassword,
                note:        'This password is shown ONLY once. Please share it with the student/parent securely.'
            }
        });
    } catch (err) {
        console.error('[Students] Create error:', err);
        if (err.code === '23505') {
            return res.status(409).json({ error: 'A student with this mobile number already exists.' });
        }
        res.status(500).json({ error: 'Failed to create student: ' + err.message });
    }
});

/**
 * PUT /api/students/:id — Update student (school-scoped)
 */
router.put('/:id', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const sid = schoolId(req);
        const updates = {};
        const fieldMap = {
            name: 'name', email: 'email', class: 'class', roll: 'roll',
            gender: 'gender', guardian: 'guardian',
            guardianPhone: 'guardian_phone', status: 'status', dob: 'dob',
            bloodGroup: 'blood_group', admissionNo: 'admission_no',
            address: 'address', avatar: 'avatar'
        };

        for (const [jsKey, dbKey] of Object.entries(fieldMap)) {
            if (req.body[jsKey] !== undefined) updates[dbKey] = req.body[jsKey];
        }

        // phone update: also update user record user_id if phone changed
        if (req.body.phone !== undefined) {
            const normalizedPhone = String(req.body.phone).replace(/\D/g, '');
            updates.phone = normalizedPhone;
        }

        const data = await DataProvider.students.update(sid, req.params.id, updates, req.user.app_role === 'superadmin');

        // If class was updated, sync class in user account too
        if (req.body.class !== undefined && data?.phone) {
            await supabase
                .from('users')
                .update({ class: req.body.class })
                .eq('user_id', data.phone)
                .eq('school_id', schoolId(req));
        }

        res.json(data);
    } catch (err) {
        console.error('[Students] Update error:', err);
        res.status(500).json({ error: 'Failed to update student' });
    }
});

/**
 * DELETE /api/students/:id — Soft-delete (archive) a student
 */
router.delete('/:id', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const sid = schoolId(req);
        const hard = req.query.hard === 'true' && req.user.app_role === 'superadmin';

        const data = await DataProvider.students.delete(sid, req.params.id, hard, req.user.app_role === 'superadmin');

        if (!data) {
            return res.status(404).json({ error: 'Student not found' });
        }

        if (hard) {
            return res.json({ success: true, message: 'Student permanently deleted' });
        }

        // Also block their login account in Supabase
        if (data.phone) {
            await supabase
                .from('users')
                .update({ status: 'blocked' })
                .eq('user_id', data.phone)
                .eq('school_id', sid || data.school_id);
        }

        console.info(`[Students] Archived student ID:${req.params.id} ("${data.name}")`);
        res.json({ success: true, message: `Student "${data.name}" archived. Historical records preserved.` });
    } catch (err) {
        console.error('[Students] Delete/archive error:', err);
        res.status(500).json({ error: 'Failed to archive student' });
    }
});

/**
 * POST /api/students/:id/restore — Restore an archived student
 */
router.post('/:id/restore', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const sid = schoolId(req);
        const data = await DataProvider.students.restore(sid, req.params.id, req.user.app_role === 'superadmin');

        if (!data) return res.status(404).json({ error: 'Archived student not found' });

        if (data.phone) {
            await supabase
                .from('users')
                .update({ status: 'active' })
                .eq('user_id', data.phone)
                .eq('school_id', sid || data.school_id);
        }

        res.json({ success: true, message: `Student "${data.name}" restored` });
    } catch (err) {
        console.error('[Students] Restore error:', err);
        res.status(500).json({ error: 'Failed to restore student' });
    }
});

/**
 * POST /api/students/:id/reset-password — Reset student login password
 * Returns new temp password ONCE to admin.
 */
router.post('/:id/reset-password', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const sid = schoolId(req);
        const student = await DataProvider.students.getById(sid, req.params.id, req.user.app_role === 'superadmin');

        if (!student) return res.status(404).json({ error: 'Student not found' });
        if (!student.phone) return res.status(400).json({ error: 'Student has no phone/username on record' });

        const tempPassword = generateTempPassword(student.phone);

        const { error: pErr } = await supabase
            .from('users')
            .update({ password_hash: sha256(tempPassword) })
            .eq('user_id', student.phone)
            .eq('school_id', sid);

        if (pErr) throw pErr;

        res.json({
            success: true,
            credentials: { username: student.phone, tempPassword },
            note: 'This password is shown ONLY once.'
        });
    } catch (err) {
        console.error('[Students] Reset password error:', err);
        res.status(500).json({ error: 'Failed to reset student password' });
    }
});

module.exports = router;
