/**
 * ============================================================
 * HOLIDAYS ROUTES - School Holiday Management
 * ============================================================
 * Uses the existing school_events table with event_type='holiday'.
 * No new DB table needed.
 * ============================================================
 */
const express  = require('express');
const router   = express.Router();
const supabase = require('../lib/supabase');
const { requireRole } = require('../middleware/auth');

function schoolId(req) {
    return req.user.app_role === 'superadmin'
        ? (req.query.schoolId || req.body.schoolId || req.user.schoolId)
        : req.user.schoolId;
}

/**
 * GET /api/holidays?year=2026
 * Returns all holidays for the school in a given year.
 */
router.get('/', async (req, res) => {
    try {
        const sid  = schoolId(req);
        const year = req.query.year || new Date().getFullYear();

        const { data, error } = await supabase
            .from('school_events')
            .select('id, title, description, start_date, end_date, color')
            .eq('school_id', sid)
            .eq('event_type', 'holiday')
            .gte('start_date', `${year}-01-01`)
            .lte('start_date', `${year}-12-31`)
            .order('start_date', { ascending: true });

        if (error) throw error;

        const holidays = (data || []).map(h => ({
            id:          h.id,
            name:        h.title,
            description: h.description || '',
            fromDate:    h.start_date,
            toDate:      h.end_date || h.start_date,
            color:       h.color || '#F59E0B'
        }));

        res.json(holidays);
    } catch (err) {
        console.error('[Holidays] GET error:', err.message);
        res.status(500).json({ error: 'Failed to fetch holidays' });
    }
});

/**
 * POST /api/holidays
 * Body: { name, fromDate, toDate, description }
 */
router.post('/', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const sid = schoolId(req);
        const { name, fromDate, toDate, description } = req.body;

        if (!name || !fromDate) {
            return res.status(400).json({ error: 'name and fromDate are required' });
        }

        const { data, error } = await supabase
            .from('school_events')
            .insert({
                school_id:   sid,
                title:       name,
                description: description || null,
                event_type:  'holiday',
                start_date:  fromDate,
                end_date:    toDate || fromDate,
                all_day:     true,
                color:       '#F59E0B',
                created_by:  req.user.name || req.user.userId
            })
            .select()
            .single();

        if (error) throw error;

        res.status(201).json({
            id:          data.id,
            name:        data.title,
            description: data.description || '',
            fromDate:    data.start_date,
            toDate:      data.end_date,
            color:       data.color
        });
    } catch (err) {
        console.error('[Holidays] POST error:', err.message);
        res.status(500).json({ error: 'Failed to create holiday' });
    }
});

/**
 * DELETE /api/holidays/:id
 */
router.delete('/:id', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const sid = schoolId(req);
        let q = supabase
            .from('school_events')
            .delete()
            .eq('id', req.params.id)
            .eq('event_type', 'holiday');
        if (req.user.app_role !== 'superadmin') q = q.eq('school_id', sid);
        const { error } = await q;
        if (error) throw error;
        res.json({ success: true });
    } catch (err) {
        console.error('[Holidays] DELETE error:', err.message);
        res.status(500).json({ error: 'Failed to delete holiday' });
    }
});

module.exports = router;
