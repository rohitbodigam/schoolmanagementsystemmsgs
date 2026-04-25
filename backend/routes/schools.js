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
 */
router.get('/:id', async (req, res) => {
    try {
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
 * POST /api/schools — Create a new school
 */
router.post('/', requireRole('superadmin'), async (req, res) => {
    try {
        const { name, code, city, plan, status, revenue, logo } = req.body;

        if (!name || !code) {
            return res.status(400).json({ error: 'Name and code are required' });
        }

        const { data, error } = await supabase
            .from('schools')
            .insert({ name, code, city, plan: plan || 'Basic', status: status || 'active', revenue: revenue || 0, logo })
            .select()
            .single();

        if (error) throw error;
        res.status(201).json(data);
    } catch (err) {
        console.error('[Schools] Create error:', err);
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
