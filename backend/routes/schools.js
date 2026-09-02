/**
 * SCHOOLS ROUTES — School CRUD (Super Admin)
 */
const express = require('express');
const router = express.Router();
const supabase = require('../lib/supabase');
const { requireRole } = require('../middleware/auth');

/**
 * GET /api/schools — List all schools
 */
router.get('/', requireRole('superadmin'), async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('schools')
            .select('*')
            .order('created_at');

        if (error) throw error;

        const schools = (data || []).map(s => ({
            id: s.id, name: s.name, code: s.code, city: s.city,
            plan: s.plan, status: s.status, revenue: s.revenue,
            joined: s.joined, logo: s.logo,
            students: 0, teachers: 0
        }));

        res.json(schools);
    } catch (err) {
        console.error('[Schools] List error:', err);
        res.status(500).json({ error: 'Failed to fetch schools' });
    }
});

/**
 * GET /api/schools/:id — Get a single school
 * schooladmin can only retrieve their own school.
 */
router.get('/:id', async (req, res) => {
    try {
        // schooladmin can only access their own school
        if (req.user.app_role === 'schooladmin' && String(req.user.schoolId) !== String(req.params.id)) {
            return res.status(403).json({ error: 'Access denied: you can only view your own school' });
        }
        // teacher/student roles cannot access school details via this endpoint
        if (!['superadmin', 'schooladmin'].includes(req.user.app_role)) {
            return res.status(403).json({ error: 'Access denied' });
        }

        const { data, error } = await supabase
            .from('schools')
            .select('*')
            .eq('id', req.params.id)
            .single();

        if (error || !data) {
            return res.status(404).json({ error: 'School not found' });
        }
        res.json(data);
    } catch (err) {
        console.error('[Schools] Get error:', err);
        res.status(500).json({ error: 'Failed to fetch school' });
    }
});

/**
 * POST /api/schools — Create a new school + optional admin account
 * Body: { name, code, city, plan, status, logo,
 *          adminName, adminUserId, adminPassword }  ← optional admin credentials
 */
router.post('/', requireRole('superadmin'), async (req, res) => {
    const crypto = require('crypto');
    try {
        const { name, code, city, plan, status, revenue, logo,
                adminName, adminUserId, adminPassword } = req.body;

        if (!name || !code) {
            return res.status(400).json({ error: 'Name and code are required' });
        }

        // Create the school
        const { data: school, error: schoolErr } = await supabase
            .from('schools')
            .insert({ name, code, city, plan: plan || 'Basic', status: status || 'active', revenue: revenue || 0, logo })
            .select()
            .single();

        if (schoolErr) throw schoolErr;

        let adminCredentials = null;

        // Auto-create admin account if credentials provided
        if (adminName && adminUserId && adminPassword) {
            const passwordHash = crypto.createHash('sha256').update(adminPassword).digest('hex');
            const { data: adminUser, error: adminErr } = await supabase
                .from('users')
                .insert({
                    user_id:       adminUserId,
                    password_hash: passwordHash,
                    role:          'schooladmin',
                    name:          adminName,
                    school_id:     school.id,
                    school_name:   school.name,
                    status:        'active'
                })
                .select('id, user_id, role')
                .single();

            if (adminErr) {
                console.error('[Schools] Admin account creation failed (school created OK):', adminErr);
                // Don't fail school creation, just skip admin
            } else {
                adminCredentials = { username: adminUser.user_id, role: 'schooladmin' };
                console.info(`[Schools] Created school "${name}" (ID:${school.id}) with admin: ${adminUser.user_id}`);
            }
        }

        res.status(201).json({ school, adminCredentials });
    } catch (err) {
        console.error('[Schools] Create error:', err);
        if (err.code === '23505') {
            return res.status(409).json({ error: 'A school with this code already exists' });
        }
        res.status(500).json({ error: 'Failed to create school' });
    }
});

/**
 * PUT /api/schools/:id — Update a school
 */
router.put('/:id', requireRole('superadmin'), async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('schools')
            .update(req.body)
            .eq('id', req.params.id)
            .select()
            .single();

        if (error) throw error;
        res.json(data);
    } catch (err) {
        console.error('[Schools] Update error:', err);
        res.status(500).json({ error: 'Failed to update school' });
    }
});

/**
 * DELETE /api/schools/:id — Delete a school
 */
router.delete('/:id', requireRole('superadmin'), async (req, res) => {
    try {
        const { error } = await supabase
            .from('schools')
            .delete()
            .eq('id', req.params.id);

        if (error) throw error;
        res.json({ success: true, message: 'School deleted' });
    } catch (err) {
        console.error('[Schools] Delete error:', err);
        res.status(500).json({ error: 'Failed to delete school' });
    }
});

module.exports = router;
