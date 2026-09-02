/**
 * ============================================================
 * SCHOOL EVENTS / CALENDAR ROUTES
 * ============================================================
 * Database-backed school calendar events.
 * school_id is always from JWT.
 * ============================================================
 */
const express = require('express');
const router  = express.Router();
const supabase = require('../lib/supabase');
const { requireRole } = require('../middleware/auth');

function schoolId(req) {
    return req.user.app_role === 'superadmin' ? (req.body.schoolId || req.user.schoolId) : req.user.schoolId;
}

const EVENT_TYPES = ['holiday', 'exam', 'meeting', 'sports', 'cultural', 'fee_deadline', 'announcement', 'class_event', 'general'];

const { resolveStudent } = require('../lib/auth-helpers');

/**
 * GET /api/events — List events for a school (optionally filtered by date range & class)
 * Query: ?from=YYYY-MM-DD  &to=YYYY-MM-DD  &type=holiday  &class=10-A
 */
router.get('/', async (req, res) => {
    try {
        const sid = req.user.app_role === 'superadmin' ? (req.query.schoolId || req.user.schoolId) : req.user.schoolId;

        let q = supabase
            .from('school_events')
            .select('*')
            .order('start_date', { ascending: true });

        if (req.user.app_role !== 'superadmin') q = q.eq('school_id', sid);

        let targetClass = req.query.class;
        if (req.user.app_role === 'student') {
            const student = await resolveStudent(req);
            if (student && student.class) targetClass = student.class;
        }

        if (req.query.from) q = q.gte('start_date', req.query.from);
        if (req.query.to)   q = q.lte('start_date', req.query.to);
        if (req.query.type) q = q.eq('event_type', req.query.type);
        if (targetClass) {
            q = q.or(`class_filter.is.null,class_filter.eq.${targetClass}`);
        }

        const { data, error } = await q;
        if (error) throw error;
        res.json(data || []);
    } catch (err) {
        console.error('[Events] List error:', err);
        res.status(500).json({ error: 'Failed to fetch events' });
    }
});

/**
 * GET /api/events/:id — Get a single event (school-scoped)
 */
router.get('/:id', async (req, res) => {
    try {
        let q = supabase.from('school_events').select('*').eq('id', req.params.id);
        if (req.user.app_role !== 'superadmin') q = q.eq('school_id', req.user.schoolId);
        const { data, error } = await q.single();
        if (error || !data) return res.status(404).json({ error: 'Event not found' });
        res.json(data);
    } catch (err) {
        console.error('[Events] Get error:', err);
        res.status(500).json({ error: 'Failed to fetch event' });
    }
});

/**
 * POST /api/events — Create a school event
 * Body: { title, description, eventType, startDate, endDate, allDay, classFilter, color }
 */
router.post('/', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const sid = schoolId(req);
        const { title, description, eventType, startDate, endDate, allDay, classFilter, color } = req.body;

        if (!sid) return res.status(400).json({ error: 'School context required' });
        if (!title || !startDate) return res.status(400).json({ error: 'title and startDate are required' });

        const { data, error } = await supabase
            .from('school_events')
            .insert({
                school_id:    sid,
                title,
                description:  description || null,
                event_type:   EVENT_TYPES.includes(eventType) ? eventType : 'general',
                start_date:   startDate,
                end_date:     endDate || startDate,
                all_day:      allDay !== false,
                class_filter: classFilter || null,
                color:        color || null,
                created_by:   req.user.name || req.user.userId
            })
            .select()
            .single();

        if (error) throw error;
        res.status(201).json(data);
    } catch (err) {
        console.error('[Events] Create error:', err);
        res.status(500).json({ error: 'Failed to create event' });
    }
});

/**
 * PUT /api/events/:id — Update a school event (school-scoped)
 */
router.put('/:id', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const { title, description, eventType, startDate, endDate, allDay, classFilter, color } = req.body;
        const updates = {};
        if (title !== undefined)       updates.title        = title;
        if (description !== undefined) updates.description  = description;
        if (eventType !== undefined)   updates.event_type   = EVENT_TYPES.includes(eventType) ? eventType : 'general';
        if (startDate !== undefined)   updates.start_date   = startDate;
        if (endDate !== undefined)     updates.end_date     = endDate;
        if (allDay !== undefined)      updates.all_day      = allDay;
        if (classFilter !== undefined) updates.class_filter = classFilter;
        if (color !== undefined)       updates.color        = color;
        updates.updated_at = new Date().toISOString();

        let q = supabase.from('school_events').update(updates).eq('id', req.params.id);
        if (req.user.app_role !== 'superadmin') q = q.eq('school_id', req.user.schoolId);

        const { data, error } = await q.select().single();
        if (error) throw error;
        res.json(data);
    } catch (err) {
        console.error('[Events] Update error:', err);
        res.status(500).json({ error: 'Failed to update event' });
    }
});

/**
 * DELETE /api/events/:id — Delete a school event (school-scoped)
 */
router.delete('/:id', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        let q = supabase.from('school_events').delete().eq('id', req.params.id);
        if (req.user.app_role !== 'superadmin') q = q.eq('school_id', req.user.schoolId);
        const { error } = await q;
        if (error) throw error;
        res.json({ success: true });
    } catch (err) {
        console.error('[Events] Delete error:', err);
        res.status(500).json({ error: 'Failed to delete event' });
    }
});

module.exports = router;
