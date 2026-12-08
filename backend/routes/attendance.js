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
const DataProvider = require('../lib/data-provider');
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

        const data = await DataProvider.attendance.getHistory(req.user.schoolId, student.id, false);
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

            const history = await DataProvider.attendance.getHistory(schoolId, student.id, false);
            const records = (history || []).map(r => ({
                id:        r.id,
                studentId: student.id,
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

        const result = await DataProvider.attendance.getByDate(schoolId, date, req.user.app_role === 'superadmin');
        res.json(result);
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

        const data = await DataProvider.attendance.upsertSingle(schoolId, {
            studentId,
            date,
            present,
            class: req.body.class || ''
        });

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

        const result = await DataProvider.attendance.upsertBulk(schoolId, date, records);
        res.json(result);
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

        const schoolId = req.user.schoolId;
        let targetId = req.params.studentId;

        if (targetId === 'me' || isNaN(parseInt(targetId, 10))) {
            const student = await resolveStudent(req);
            if (!student) return res.json([]);
            targetId = student.id;
        }

        const data = await DataProvider.attendance.getHistory(schoolId, targetId, req.user.app_role === 'superadmin');
        res.json(data || []);
    } catch (err) {
        console.error('[Attendance] GET /history error:', err.message);
        res.status(500).json({ error: 'Failed to fetch attendance history' });
    }
});

/**
 * GET /api/attendance/class-history?class=3-A&month=2026-08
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

        const result = await DataProvider.attendance.getClassHistory(schoolId, cls, month);
        res.json(result);
    } catch (err) {
        console.error('[Attendance] GET /class-history error:', err.message);
        res.status(500).json({ error: 'Failed to fetch class attendance history' });
    }
});

module.exports = router;
