/**
 * ============================================================
 * ATTENDANCE ROUTES — Scoped Attendance Management
 * ============================================================
 * Security:
 *  - school_id is always sourced from JWT (req.user.schoolId)
 *  - Students can ONLY access their own attendance records
 * ============================================================
 */
const express = require('express');
const router = express.Router();
const supabase = require('../lib/supabase');
const { requireRole } = require('../middleware/auth');
const { resolveStudent, authorizeStudentAccess } = require('../lib/auth-helpers');

function isValidDate(str) {
    return /^\d{4}-\d{2}-\d{2}$/.test(str) && !isNaN(Date.parse(str));
}

/**
 * GET /api/attendance/me — Get authenticated student's attendance history
 */
router.get('/me', async (req, res) => {
    try {
        if (req.user.app_role !== 'student') {
            return res.status(400).json({ error: 'Endpoint available for student accounts only' });
        }
        const student = await resolveStudent(req);
        if (!student) return res.json([]);

        const { data, error } = await supabase
            .from('attendance')
            .select('id, date, present')
            .eq('school_id', req.user.schoolId)
            .eq('student_id', student.id)
            .order('date', { ascending: false })
            .limit(365);

        if (error) throw error;
        res.json(data || []);
    } catch (err) {
        console.error('[Attendance] GET /me error:', err.message);
        res.status(500).json({ error: 'Failed to fetch attendance history' });
    }
});

/**
 * GET /api/attendance?date=YYYY-MM-DD
 */
router.get('/', async (req, res) => {
    try {
        const schoolId = req.user.schoolId;

        // If user is a STUDENT, return ONLY their own attendance
        if (req.user.app_role === 'student') {
            const student = await resolveStudent(req);
            if (!student) return res.json({ date: req.query.date, records: [] });

            const { data, error } = await supabase
                .from('attendance')
                .select('id, student_id, date, present, class')
                .eq('school_id', schoolId)
                .eq('student_id', student.id)
                .order('date', { ascending: false });

            if (error) throw error;
            const records = (data || []).map(r => ({
                id:        r.id,
                studentId: r.student_id,
                name:      student.name,
                class:     student.class,
                present:   r.present,
                date:      r.date
            }));
            return res.json({ date: req.query.date, records });
        }

        const date = req.query.date || new Date().toISOString().split('T')[0];
        if (!isValidDate(date)) {
            return res.status(400).json({ error: 'Invalid date format. Use YYYY-MM-DD.' });
        }

        let query = supabase
            .from('attendance')
            .select('id, student_id, date, present, class, students(name, class)')
            .eq('date', date);

        if (req.user.app_role !== 'superadmin') {
            query = query.eq('school_id', schoolId);
        }

        const { data, error } = await query.order('student_id');
        if (error) throw error;

        const records = (data || []).map(r => ({
            id:        r.id,
            studentId: r.student_id,
            name:      r.students?.name  || '',
            class:     r.students?.class || r.class || '',
            present:   r.present,
            date:      r.date
        }));

        res.json({ date, records });

    } catch (err) {
        console.error('[Attendance] GET error:', err.message);
        res.status(500).json({ error: 'Failed to fetch attendance' });
    }
});

/**
 * POST /api/attendance/mark — upsert a single record
 */
router.post('/mark', requireRole('superadmin', 'schooladmin', 'teacher'), async (req, res) => {
    try {
        const { studentId, date, present } = req.body;
        const schoolId = req.user.schoolId;

        if (!studentId || !date || present === undefined) {
            return res.status(400).json({ error: 'studentId, date, and present are required.' });
        }
        if (!isValidDate(date)) {
            return res.status(400).json({ error: 'Invalid date format. Use YYYY-MM-DD.' });
        }

        const { data, error } = await supabase
            .from('attendance')
            .upsert(
                { school_id: schoolId, student_id: studentId, date, present },
                { onConflict: 'student_id,date' }
            )
            .select()
            .single();

        if (error) throw error;
        res.json({ success: true, record: data });

    } catch (err) {
        console.error('[Attendance] POST /mark error:', err.message);
        res.status(500).json({ error: 'Failed to mark attendance' });
    }
});

/**
 * POST /api/attendance — bulk upsert for a date
 */
router.post('/', requireRole('superadmin', 'schooladmin', 'teacher'), async (req, res) => {
    try {
        const { date, records } = req.body;
        const schoolId = req.user.schoolId;

        if (!date || !Array.isArray(records) || records.length === 0) {
            return res.status(400).json({ error: 'date and a non-empty records array are required.' });
        }
        if (!isValidDate(date)) {
            return res.status(400).json({ error: 'Invalid date format. Use YYYY-MM-DD.' });
        }

        const rows = records.map(r => ({
            school_id:  schoolId,
            student_id: r.studentId,
            date,
            present:    Boolean(r.present),
            class:      r.class || ''
        }));

        const { data, error } = await supabase
            .from('attendance')
            .upsert(rows, { onConflict: 'student_id,date' })
            .select();

        if (error) throw error;
        res.json({ success: true, saved: data?.length || 0, date });

    } catch (err) {
        console.error('[Attendance] POST / error:', err.message);
        res.status(500).json({ error: 'Failed to save attendance' });
    }
});

/**
 * GET /api/attendance/history/:studentId
 */
router.get('/history/:studentId', async (req, res) => {
    try {
        const authorized = await authorizeStudentAccess(req, req.params.studentId);
        if (!authorized) {
            return res.status(403).json({ error: 'Access denied: You can only view your own attendance history' });
        }

        const studentId = parseInt(req.params.studentId, 10);
        const schoolId  = req.user.schoolId;

        let targetId = studentId;
        if (isNaN(studentId) || req.params.studentId === 'me') {
            const student = await resolveStudent(req);
            if (!student) return res.json([]);
            targetId = student.id;
        }

        let query = supabase
            .from('attendance')
            .select('id, date, present')
            .eq('student_id', targetId)
            .order('date', { ascending: false })
            .limit(365);

        if (req.user.app_role !== 'superadmin') {
            query = query.eq('school_id', schoolId);
        }

        const { data, error } = await query;
        if (error) throw error;

        res.json(data || []);

    } catch (err) {
        console.error('[Attendance] GET /history error:', err.message);
        res.status(500).json({ error: 'Failed to fetch attendance history' });
    }
});

/**
 * GET /api/attendance/class-history?class=3-A&month=2026-08
 * Returns full month attendance matrix for a class.
 * Response: { month, class, students:[{id,name}], dates:['2026-08-01',...], records:{studentId:{date:bool}} }
 */
router.get('/class-history', requireRole('superadmin', 'schooladmin', 'teacher'), async (req, res) => {
    try {
        const schoolId = req.user.schoolId;
        const cls      = req.query.class;
        const month    = req.query.month; // YYYY-MM

        if (!cls)   return res.status(400).json({ error: 'class query param required' });
        if (!month || !/^\d{4}-\d{2}$/.test(month)) {
            return res.status(400).json({ error: 'month must be YYYY-MM format' });
        }

        const fromDate = `${month}-01`;
        const year     = parseInt(month.split('-')[0], 10);
        const mo       = parseInt(month.split('-')[1], 10);
        const lastDay  = new Date(year, mo, 0).getDate();
        const toDate   = `${month}-${String(lastDay).padStart(2, '0')}`;

        // 1. Students in this class
        const { data: students, error: sErr } = await supabase
            .from('students')
            .select('id, name')
            .eq('school_id', schoolId)
            .eq('class', cls)
            .neq('status', 'inactive')
            .order('name');
        if (sErr) throw sErr;

        // 2. Attendance records for this class in this month
        const { data: recs, error: rErr } = await supabase
            .from('attendance')
            .select('student_id, date, present')
            .eq('school_id', schoolId)
            .gte('date', fromDate)
            .lte('date', toDate)
            .in('student_id', (students || []).map(s => s.id));
        if (rErr) throw rErr;

        // 3. Build records map: { studentId: { 'YYYY-MM-DD': true/false } }
        const recordsMap = {};
        (students || []).forEach(s => { recordsMap[s.id] = {}; });
        (recs || []).forEach(r => {
            if (recordsMap[r.student_id]) {
                recordsMap[r.student_id][r.date] = r.present;
            }
        });

        // 4. Build dates array for the month (all calendar days)
        const dates = [];
        for (let d = 1; d <= lastDay; d++) {
            dates.push(`${month}-${String(d).padStart(2, '0')}`);
        }

        res.json({
            month,
            class: cls,
            students: students || [],
            dates,
            records: recordsMap
        });
    } catch (err) {
        console.error('[Attendance] GET /class-history error:', err.message);
        res.status(500).json({ error: 'Failed to fetch class attendance history' });
    }
});

module.exports = router;
