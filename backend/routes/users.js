/**
 * USERS ROUTES — User Account Management
 */
const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const supabase = require('../lib/supabase');
const { requireRole } = require('../middleware/auth');

/**
 * GET /api/users?role=teacher&schoolId=1
 */
router.get('/', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const { role } = req.query;

        let query = supabase
            .from('users')
            .select('id, user_id, role, name, email, school_id, school_name, subject, class, status, created_at');

        if (role) query = query.eq('role', role);
        if (req.user.app_role !== 'superadmin') query = query.eq('school_id', req.user.schoolId);

        const { data, error } = await query.order('created_at');
        if (error) throw error;

        res.json(data || []);
    } catch (err) {
        console.error('[Users] List error:', err);
        res.status(500).json({ error: 'Failed to fetch users' });
    }
});

/**
 * POST /api/users — Create a user account
 * Uses the Service Role Key (set in backend/lib/supabase.js) which bypasses RLS.
 * This is the ONLY correct way to insert users — direct browser inserts are
 * blocked by RLS because new rows have school_id=null for non-superadmin roles.
 */
router.post('/', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const { userId, password, role, name, email, schoolId, schoolName, subject, cls } = req.body;
        const effectiveSchoolId = req.user.app_role === 'superadmin' ? schoolId : req.user.schoolId;

        if (!userId || !password || !role || !name) {
            return res.status(400).json({ error: 'userId, password, role, and name are required' });
        }

        const passwordHash = crypto.createHash('sha256').update(password).digest('hex');

        // Ensure userId is unique (append _2, _3, etc. if already taken)
        const { data: existingUsers } = await supabase
            .from('users')
            .select('user_id')
            .ilike('user_id', `${userId}%`);

        const taken = (existingUsers || []).map(u => u.user_id);
        let finalUserId = userId;
        if (taken.includes(userId)) {
            let i = 2;
            while (taken.includes(`${userId}_${i}`)) i++;
            finalUserId = `${userId}_${i}`;
        }

        const { data, error } = await supabase
            .from('users')
            .insert({
                user_id:       finalUserId,
                password_hash: passwordHash,
                role,
                name,
                email:       email || null,
                school_id:   effectiveSchoolId ? Number(effectiveSchoolId) : null,
                school_name: schoolName || req.user.schoolName || null,
                subject:     subject || null,
                class:       cls || null,
                status:      'active'
            })
            .select()
            .single();

        if (error) {
            if (error.code === '23505') {
                return res.status(409).json({ error: 'User ID already exists' });
            }
            throw error;
        }

        // Never return the password hash to the client
        delete data.password_hash;
        res.status(201).json(data);
    } catch (err) {
        console.error('[Users] Create error:', err);
        res.status(500).json({ error: 'Failed to create user' });
    }
});

/**
 * PUT /api/users/:id/toggle-status — Block/unblock a user
 */
router.put('/:id/toggle-status', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        let getQuery = supabase
            .from('users')
            .select('status')
            .eq('id', req.params.id);
        if (req.user.app_role !== 'superadmin') getQuery = getQuery.eq('school_id', req.user.schoolId);

        const { data: user, error: getErr } = await getQuery.single();

        if (getErr || !user) {
            return res.status(404).json({ error: 'User not found' });
        }

        const newStatus = user.status === 'active' ? 'blocked' : 'active';

        let updateQuery = supabase
            .from('users')
            .update({ status: newStatus })
            .eq('id', req.params.id);
        if (req.user.app_role !== 'superadmin') updateQuery = updateQuery.eq('school_id', req.user.schoolId);

        const { data, error } = await updateQuery.select().single();

        if (error) throw error;
        delete data.password_hash;
        res.json(data);
    } catch (err) {
        console.error('[Users] Toggle error:', err);
        res.status(500).json({ error: 'Failed to toggle user status' });
    }
});

/**
 * PUT /api/users/:id/reset-password — Reset a user's password
 */
router.put('/:id/reset-password', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const { newPassword } = req.body;
        if (!newPassword) {
            return res.status(400).json({ error: 'newPassword is required' });
        }

        const passwordHash = crypto.createHash('sha256').update(newPassword).digest('hex');

        let query = supabase
            .from('users')
            .update({ password_hash: passwordHash })
            .eq('id', req.params.id);
        if (req.user.app_role !== 'superadmin') query = query.eq('school_id', req.user.schoolId);

        const { error } = await query;
        if (error) throw error;
        res.json({ success: true, message: 'Password reset successfully' });
    } catch (err) {
        console.error('[Users] Reset password error:', err);
        res.status(500).json({ error: 'Failed to reset password' });
    }
});

/**
 * DELETE /api/users/school/:schoolId — Delete all users for a school
 */
router.delete('/school/:schoolId', requireRole('superadmin'), async (req, res) => {
    try {
        const { error } = await supabase
            .from('users')
            .delete()
            .eq('school_id', req.params.schoolId);

        if (error) throw error;
        res.json({ success: true });
    } catch (err) {
        console.error('[Users] Bulk delete error:', err);
        res.status(500).json({ error: 'Failed to delete users' });
    }
});

module.exports = router;
