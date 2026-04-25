/**
 * MARKS ROUTES
 */
const express = require('express');
const router = express.Router();
const supabase = require('../lib/supabase');
const { requireRole } = require('../middleware/auth');

/**
 * GET /api/marks?schoolId=1&examName=Mid-Term
 */
router.get('/', async (req, res) => {
    try {
        // Validation removed

        let query = supabase
            .from('marks')
            .select('*')
            ;

        if (req.query.examName) {
            query = query.eq('exam_name', req.query.examName);
        }

        const { data, error } = await query.order('created_at', { ascending: false });
        if (error) throw error;

        const marks = (data || []).map(m => ({
            id: m.id, studentId: m.student_id, examName: m.exam_name,
            math: Number(m.math), english: Number(m.english),
            science: Number(m.science), hindi: Number(m.hindi),
            social: Number(m.social), cs: Number(m.cs),
            total: Number(m.total), percentage: Number(m.percentage),
            class: m.class
        }));

        res.json(marks);
    } catch (err) {
        console.error('[Marks] Get error:', err);
        res.status(500).json({ error: 'Failed to fetch marks' });
    }
});

/**
 * POST /api/marks — Save marks for a student
 * Body: { studentId, examName, math, english, science, hindi, social, cs, class }
 */
router.post('/', requireRole('superadmin', 'schooladmin', 'teacher'), async (req, res) => {
    try {
        
        const { studentId, examName, math, english, science, hindi, social, cs, class: cls } = req.body;

        if (!schoolId || !studentId || !examName) {
            return res.status(400).json({ error: 'schoolId, studentId, and examName are required' });
        }

        const { data, error } = await supabase
            .from('marks')
            .upsert({
                 student_id: studentId, exam_name: examName,
                math: math || 0, english: english || 0, science: science || 0,
                hindi: hindi || 0, social: social || 0, cs: cs || 0, class: cls
            }, { onConflict: 'student_id,exam_name' })
            .select()
            .single();

        if (error) throw error;
        res.json(data);
    } catch (err) {
        console.error('[Marks] Save error:', err);
        res.status(500).json({ error: 'Failed to save marks' });
    }
});

module.exports = router;
