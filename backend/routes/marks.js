/**
 * MARKS ROUTES — Scoped Marks Management
 */
const express = require('express');
const router = express.Router();
const supabase = require('../lib/supabase');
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
        id: m.id, studentId: m.student_id, examName: m.exam_name,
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

        const { data, error } = await supabase
            .from('marks')
            .select('*')
            .eq('school_id', req.user.schoolId)
            .eq('student_id', student.id)
            .order('created_at', { ascending: false });

        if (error) throw error;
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

            let query = supabase
                .from('marks')
                .select('*')
                .eq('school_id', schoolId)
                .eq('student_id', student.id);

            if (req.query.examName) query = query.eq('exam_name', req.query.examName);

            const { data, error } = await query.order('created_at', { ascending: false });
            if (error) throw error;

            return res.json((data || []).map(formatMark));
        }

        let query = supabase
            .from('marks')
            .select('*');

        if (req.user.app_role !== 'superadmin') {
            query = query.eq('school_id', schoolId);
        }

        if (req.query.studentId) {
            query = query.eq('student_id', req.query.studentId);
        }

        if (req.query.examName) {
            query = query.eq('exam_name', req.query.examName);
        }

        const { data, error } = await query.order('created_at', { ascending: false });
        if (error) throw error;

        res.json((data || []).map(formatMark));
    } catch (err) {
        console.error('[Marks] Get error:', err);
        res.status(500).json({ error: 'Failed to fetch marks' });
    }
});

/**
 * POST /api/marks — Save marks for a student
 * Note: 'total' and 'percentage' may be generated columns in DB — do NOT insert or update them!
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

        const m = Number(math) || 0, e = Number(english) || 0, sc = Number(science) || 0,
              h = Number(hindi) || 0, so = Number(social) || 0, c = Number(cs) || 0;

        const payload = {
            school_id: schoolId, student_id: studentId, exam_name: examName,
            math: m, english: e, science: sc,
            hindi: h, social: so, cs: c,
            class: cls || null
        };

        const { data: existingMark } = await supabase
            .from('marks')
            .select('id')
            .eq('school_id', schoolId)
            .eq('student_id', studentId)
            .eq('exam_name', examName)
            .maybeSingle();

        let result;
        if (existingMark) {
            result = await supabase
                .from('marks')
                .update(payload)
                .eq('id', existingMark.id)
                .select()
                .single();
        } else {
            result = await supabase
                .from('marks')
                .insert(payload)
                .select()
                .single();
        }

        if (result.error) throw result.error;
        res.json(formatMark(result.data));
    } catch (err) {
        console.error('[Marks] Save error:', err);
        res.status(500).json({ error: 'Failed to save marks' });
    }
});

module.exports = router;
