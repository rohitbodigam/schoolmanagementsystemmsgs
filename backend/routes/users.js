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
        

        let query = supabase.from('users').select('id, user_id, role, name, email, school_id, school_name, subject, class, status, created_at');

        if (role) query = query.eq('role', role);
        if (sid) query = query;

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
 */
router.post('/', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const { userId, password, role, name, email, schoolId, schoolName, subject, cls } = req.body;

        if (!userId || !password || !role || !name) {
            return res.status(400).json({ error: 'userId, password, role, and name are required' });
        }

        const passwordHash = crypto.createHash('sha256').update(password).digest('hex');

        const { data, error } = await supabase
            .from('users')
            .insert({
                user_id: userId, password_hash: passwordHash, role, name, email,
                || req.user.schoolId,
                school_name: schoolName || req.user.schoolName,
                subject, class: cls, status: 'active'
            })
            .select()
            .single();

        if (error) {
            if (error.code === '23505') {
                return res.status(409).json({ error: 'User ID already exists' });
            }
            throw error;
        }

        // Don't return password hash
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
        // Get current status
        const { data: user, error: getErr } = await supabase
            .from('users')
            .select('status')
            .eq('id', req.params.id)
            .single();

        if (getErr || !user) {
            return res.status(404).json({ error: 'User not found' });
        }

        const newStatus = user.status === 'active' ? 'blocked' : 'active';

        const { data, error } = await supabase
            .from('users')
            .update({ status: newStatus })
            .eq('id', req.params.id)
            .select()
            .single();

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

        const { error } = await supabase
            .from('users')
            .update({ password_hash: passwordHash })
            .eq('id', req.params.id);

        if (error) throw error;
        res.json({ success: true, message: 'Password reset successfully' });
    } catch (err) {
        console.error('[Users] Reset password error:', err);
        res.status(500).json({ error: 'Failed to reset password' });
    }
});

/**
 * DELETE /api/users — Delete all users for a school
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
