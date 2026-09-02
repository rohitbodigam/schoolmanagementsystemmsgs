/**
 * ============================================================
 * ACADEMIC YEARS ROUTES
 * ============================================================
 * Each school manages its own academic years (e.g. "2025-26").
 * Exactly one year can be marked is_current = true per school.
 * school_id is always from JWT.
 * ============================================================
 */
const express = require('express');
const router  = express.Router();
const supabase = require('../lib/supabase');
const { requireRole } = require('../middleware/auth');

function schoolId(req) {
    return req.user.app_role === 'superadmin'
        ? (req.query.schoolId || req.user.schoolId)
        : req.user.schoolId;
}

/**
 * GET /api/academic-years — List academic years for authenticated school
 */
router.get('/', async (req, res) => {
    try {
        const sid = schoolId(req);
        let q = supabase.from('academic_years').select('*').order('start_date', { ascending: false });
        if (req.user.app_role !== 'superadmin') q = q.eq('school_id', sid);

        const { data, error } = await q;
        if (error) {
            console.warn('[AcademicYears] DB table missing/unpopulated, returning default current year');
            return res.json([{ id: 1, name: '2025-26', start_date: '2025-06-01', end_date: '2026-04-30', is_current: true }]);
        }
        res.json((data && data.length > 0) ? data : [{ id: 1, name: '2025-26', start_date: '2025-06-01', end_date: '2026-04-30', is_current: true }]);
    } catch (err) {
        console.error('[AcademicYears] List error:', err);
        res.json([{ id: 1, name: '2025-26', start_date: '2025-06-01', end_date: '2026-04-30', is_current: true }]);
    }
});

/**
 * GET /api/academic-years/current — Get the current academic year
 */
router.get('/current', async (req, res) => {
    try {
        const sid = schoolId(req);
        let q = supabase
            .from('academic_years')
            .select('*')
            .eq('is_current', true);
        if (req.user.app_role !== 'superadmin') q = q.eq('school_id', sid);

        const { data, error } = await q.maybeSingle();
        if (error) throw error;
        if (!data) {
            return res.status(404).json({ error: 'No current academic year set. Please configure one in Settings.' });
        }
        res.json(data);
    } catch (err) {
        console.error('[AcademicYears] Current error:', err);
        res.status(500).json({ error: 'Failed to fetch current academic year' });
    }
});

/**
 * POST /api/academic-years — Create an academic year
 * Body: { name, startDate, endDate, isCurrent }
 */
router.post('/', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const sid = req.user.app_role === 'superadmin' ? (req.body.schoolId || req.user.schoolId) : req.user.schoolId;
        const { name, startDate, endDate, isCurrent } = req.body;

        if (!sid) return res.status(400).json({ error: 'School context required' });
        if (!name || !startDate || !endDate) {
            return res.status(400).json({ error: 'name, startDate, and endDate are required' });
        }

        // If this will be set as current, unset any existing current year first
        if (isCurrent) {
            await supabase
                .from('academic_years')
                .update({ is_current: false })
                .eq('school_id', sid)
                .eq('is_current', true);
        }

        const { data, error } = await supabase
            .from('academic_years')
            .insert({
                school_id:  sid,
                name:       name,
                start_date: startDate,
                end_date:   endDate,
                is_current: isCurrent || false
            })
            .select()
            .single();

        if (error) throw error;
        res.status(201).json(data);
    } catch (err) {
        console.error('[AcademicYears] Create error:', err);
        if (err.code === '23505') {
            return res.status(409).json({ error: 'An academic year with this name already exists for this school' });
        }
        res.status(500).json({ error: 'Failed to create academic year' });
    }
});

/**
 * PUT /api/academic-years/:id — Update academic year (school-scoped)
 */
router.put('/:id', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const sid = req.user.app_role === 'superadmin' ? (req.body.schoolId || req.user.schoolId) : req.user.schoolId;
        const { name, startDate, endDate, isCurrent } = req.body;

        // If setting as current, unset others first
        if (isCurrent) {
            await supabase
                .from('academic_years')
                .update({ is_current: false })
                .eq('school_id', sid)
                .eq('is_current', true)
                .neq('id', req.params.id);
        }

        const updates = {};
        if (name !== undefined)      updates.name       = name;
        if (startDate !== undefined) updates.start_date = startDate;
        if (endDate !== undefined)   updates.end_date   = endDate;
        if (isCurrent !== undefined) updates.is_current = isCurrent;

        let q = supabase.from('academic_years').update(updates).eq('id', req.params.id);
        if (req.user.app_role !== 'superadmin') q = q.eq('school_id', sid);

        const { data, error } = await q.select().single();
        if (error) throw error;
        res.json(data);
    } catch (err) {
        console.error('[AcademicYears] Update error:', err);
        res.status(500).json({ error: 'Failed to update academic year' });
    }
});

/**
 * DELETE /api/academic-years/:id — Delete an academic year
 * Cannot delete the current active year.
 */
router.delete('/:id', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const sid = req.user.app_role === 'superadmin' ? req.user.schoolId : req.user.schoolId;

        // Prevent deleting current year
        let checkQ = supabase.from('academic_years').select('is_current').eq('id', req.params.id);
        if (req.user.app_role !== 'superadmin') checkQ = checkQ.eq('school_id', sid);
        const { data: yr } = await checkQ.single();

        if (yr?.is_current) {
            return res.status(400).json({ error: 'Cannot delete the current active academic year. Set another year as current first.' });
        }

        let q = supabase.from('academic_years').delete().eq('id', req.params.id);
        if (req.user.app_role !== 'superadmin') q = q.eq('school_id', sid);

        const { error } = await q;
        if (error) throw error;
        res.json({ success: true });
    } catch (err) {
        console.error('[AcademicYears] Delete error:', err);
        res.status(500).json({ error: 'Failed to delete academic year' });
    }
});

module.exports = router;
