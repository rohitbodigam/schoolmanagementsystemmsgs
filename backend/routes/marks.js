/**
 * ============================================================
 * MARKS ROUTES — Scoped Marks Management
 * ============================================================
 */
const express = require('express');
const router = express.Router();
const DataProvider = require('../lib/data-provider');
const { requireRole } = require('../middleware/auth');
const { resolveStudent, authorizeStudentAccess } = require('../lib/auth-helpers');

function formatMark(m) {
    if (!m) return null;
    const math = Number(m.math) || 0;
    const english = Number(m.english) || 0;
    const science = Number(m.science) || 0;
    const hindi = Number(m.hindi) || 0;
    const social = Number(m.social) || 0;
    const cs = Number(m.cs) || 0;
    const calculatedTotal = math + english + science + hindi + social + cs;
    const calculatedPct = Math.round((calculatedTotal / 600) * 100);

    return {
        id: m.id,
        studentId: m.student_id,
        examName: m.exam_name,
        math, english, science, hindi, social, cs,
        total: m.total !== undefined && !isNaN(Number(m.total)) ? Number(m.total) : calculatedTotal,
        percentage: m.percentage !== undefined && !isNaN(Number(m.percentage)) ? Number(m.percentage) : calculatedPct,
        class: m.class
    };
}

/**
 * GET /api/marks/me — Get authenticated student's marks ONLY
 */
router.get('/me', async (req, res) => {
    try {
        if (req.user.app_role !== 'student') {
            return res.status(400).json({ error: 'Endpoint available for student accounts only' });
        }
        const student = await resolveStudent(req);
        if (!student) return res.json([]);

        const data = await DataProvider.marks.list(req.user.schoolId, { studentId: student.id }, false);
        res.json((data || []).map(formatMark));
    } catch (err) {
        console.error('[Marks] GET /me error:', err);
        res.status(500).json({ error: 'Failed to fetch student marks' });
    }
});

/**
 * GET /api/marks?examName=Mid-Term
 */
router.get('/', async (req, res) => {
    try {
        const schoolId = req.user.schoolId;

        // If user is a STUDENT, return ONLY their own marks!
        if (req.user.app_role === 'student') {
            const student = await resolveStudent(req);
            if (!student) return res.json([]);

            const data = await DataProvider.marks.list(schoolId, {
                studentId: student.id,
                examName: req.query.examName
            }, false);

            return res.json((data || []).map(formatMark));
        }

        const data = await DataProvider.marks.list(schoolId, {
            studentId: req.query.studentId,
            examName: req.query.examName
        }, req.user.app_role === 'superadmin');

        res.json((data || []).map(formatMark));
    } catch (err) {
        console.error('[Marks] Get error:', err);
        res.status(500).json({ error: 'Failed to fetch marks' });
    }
});

/**
 * POST /api/marks — Save marks for a student
 */
router.post('/', requireRole('superadmin', 'schooladmin', 'teacher'), async (req, res) => {
    try {
        const schoolId = req.user.schoolId;
        const { studentId, examName, math, english, science, hindi, social, cs, class: cls } = req.body;

        if (!schoolId) {
            return res.status(400).json({ error: 'School context required' });
        }
        if (!studentId || !examName) {
            return res.status(400).json({ error: 'studentId and examName are required' });
        }

        const result = await DataProvider.marks.upsert(schoolId, {
            studentId,
            examName,
            math,
            english,
            science,
            hindi,
            social,
            cs,
            class: cls
        });

        res.json(formatMark(result));
    } catch (err) {
        console.error('[Marks] Save error:', err);
        res.status(500).json({ error: 'Failed to save marks' });
    }
});

module.exports = router;
