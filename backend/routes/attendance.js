/**
 * ATTENDANCE ROUTES
 */
const express = require('express');
const router = express.Router();
const supabase = require('../lib/supabase');
const { requireRole } = require('../middleware/auth');

/**
 * GET /api/attendance?schoolId=1&date=2026-04-10
 */
router.get('/', async (req, res) => {
    try {
        
        const date = req.query.date || new Date().toISOString().split('T')[0];
        // Validation removed

        const { data, error } = await supabase
            .from('attendance')
            .select('*')
            
            .eq('date', date);

        if (error) throw error;

        const records = (data || []).map(r => ({
            id: r.id, studentId: r.student_id, date: r.date,
            present: r.present, class: r.class
        }));

        res.json(records);
    } catch (err) {
        console.error('[Attendance] Get error:', err);
        res.status(500).json({ error: 'Failed to fetch attendance' });
    }
});

/**
 * POST /api/attendance — Save attendance for a date
 * Body: { date, records: [{ studentId, present, class }] }
 */
router.post('/', requireRole('superadmin', 'schooladmin', 'teacher'), async (req, res) => {
    try {
        
        const { date, records } = req.body;

        if (!schoolId || !date || !records) {
            return res.status(400).json({ error: 'schoolId, date, and records are required' });
        }

        const rows = records.map(r => ({
            
            student_id: r.studentId,
            date,
            present: r.present,
            class: r.class
        }));

        const { data, error } = await supabase
            .from('attendance')
            .upsert(rows, { onConflict: 'student_id,date' })
            .select();

        if (error) throw error;
        res.json({ success: true, saved: data?.length || 0 });
    } catch (err) {
        console.error('[Attendance] Save error:', err);
        res.status(500).json({ error: 'Failed to save attendance' });
    }
});

/**
 * GET /api/attendance/history/:studentId
 */
router.get('/history/:studentId', async (req, res) => {
    try {
        
        const studentId = req.params.studentId;
        // Validation removed

        const { data, error } = await supabase
            .from('attendance')
            .select('*')
            
            .eq('student_id', studentId)
            .order('date', { ascending: false });

        if (error) throw error;

        res.json(data);
    } catch (err) {
        console.error('[Attendance] History error:', err);
        res.status(500).json({ error: 'Failed to fetch attendance history' });
    }
});

module.exports = router;
