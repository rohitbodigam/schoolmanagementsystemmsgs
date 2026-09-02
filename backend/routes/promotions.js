/**
 * ============================================================
 * STUDENT PROMOTION ROUTES
 * ============================================================
 * Promotes students from one class to another across academic years.
 * Preserves all historical records (attendance, marks, fees).
 * school_id is always from JWT.
 * ============================================================
 */
const express = require('express');
const router  = express.Router();
const supabase = require('../lib/supabase');
const { requireRole } = require('../middleware/auth');

function schoolId(req) {
    return req.user.schoolId;
}

/**
 * GET /api/promotions/preview
 * Preview what promotion will do before applying.
 * Query: ?fromClass=10-A  &fromYear=<academic_year_id>  &toClass=11-A  &toYear=<academic_year_id>
 */
router.get('/preview', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const sid = schoolId(req);
        const { fromClass, fromYear, toClass, toYear } = req.query;

        if (!fromClass || !fromYear) {
            return res.status(400).json({ error: 'fromClass and fromYear are required' });
        }

        // Get students currently in this class
        let q = supabase
            .from('students')
            .select('id, name, phone, gender, status, class')
            .eq('school_id', sid)
            .eq('class', fromClass)
            .neq('status', 'inactive');

        const { data, error } = await q;
        if (error) throw error;

        const preview = (data || []).map(e => ({
            enrollmentId: e.id,
            studentId:    e.student_id || e.id,
            name:         e.students?.name || e.name || 'Unknown',
            phone:        e.students?.phone || e.phone || '',
            fromClass,
            toClass:      toClass || '(not specified)',
            fromYear,
            toYear:       toYear || '(not specified)'
        }));

        res.json({
            count:   preview.length,
            preview,
            warning: preview.length === 0 ? 'No active students found in this class for the selected academic year.' : null
        });
    } catch (err) {
        console.error('[Promotions] Preview error:', err);
        res.status(500).json({ error: 'Failed to generate promotion preview' });
    }
});

/**
 * POST /api/promotions/apply — Apply student promotion
 * Body: {
 *   fromYear: <academic_year_id>,
 *   toYear: <academic_year_id>,
 *   promotions: [
 *     { studentId, fromClass, toClass, action: 'promote'|'holdback'|'graduate'|'transfer' }
 *   ]
 * }
 *
 * This creates new enrollment records for the new year.
 * Old enrollment records are updated to status = action.
 * All historical data (attendance, marks, fees) remains under the old academic year.
 */
router.post('/apply', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const sid = schoolId(req);
        const { fromYear, toYear, promotions } = req.body;

        if (!fromYear || !toYear || !Array.isArray(promotions) || promotions.length === 0) {
            return res.status(400).json({ error: 'fromYear, toYear, and promotions array are required' });
        }

        // Verify both academic years belong to this school
        const { data: years, error: yErr } = await supabase
            .from('academic_years')
            .select('id')
            .eq('school_id', sid)
            .in('id', [fromYear, toYear]);

        if (yErr || !years || years.length < 2) {
            return res.status(403).json({ error: 'Invalid academic years for this school' });
        }

        const results = [];
        const errors  = [];

        for (const p of promotions) {
            const { studentId, fromClass, toClass, action } = p;
            const validActions = ['promote', 'holdback', 'graduate', 'transfer', 'skip'];

            if (!studentId || !validActions.includes(action)) {
                errors.push({ studentId, error: 'Invalid action or missing studentId' });
                continue;
            }

            try {
                // Verify student belongs to this school
                const { data: student, error: sErr } = await supabase
                    .from('students')
                    .select('id, name, school_id')
                    .eq('id', studentId)
                    .eq('school_id', sid)
                    .single();

                if (sErr || !student) {
                    errors.push({ studentId, error: 'Student not found in this school' });
                    continue;
                }

                // Update old enrollment to show promotion status
                await supabase
                    .from('student_enrollments')
                    .update({
                        status:            action === 'promote' ? 'promoted' : action,
                        promoted_to_class: toClass || null,
                        promoted_at:       new Date().toISOString()
                    })
                    .eq('student_id', studentId)
                    .eq('academic_year_id', fromYear)
                    .eq('school_id', sid);

                // Create new enrollment for the new year (skip = no new enrollment)
                if (action !== 'skip' && action !== 'graduate' && toClass) {
                    const { data: newEnrollment, error: eErr } = await supabase
                        .from('student_enrollments')
                        .upsert({
                            school_id:       sid,
                            student_id:      studentId,
                            academic_year_id: toYear,
                            class:           toClass,
                            status:          'active'
                        }, { onConflict: 'student_id,academic_year_id' })
                        .select()
                        .single();

                    if (eErr) throw eErr;

                    // Update student's current class
                    await supabase
                        .from('students')
                        .update({ class: toClass })
                        .eq('id', studentId)
                        .eq('school_id', sid);

                    results.push({ studentId, name: student.name, action, fromClass, toClass, enrollmentId: newEnrollment.id });
                } else {
                    results.push({ studentId, name: student.name, action, fromClass, toClass: toClass || 'N/A' });
                }
            } catch (innerErr) {
                errors.push({ studentId, error: innerErr.message });
            }
        }

        res.json({
            success:  true,
            promoted: results.length,
            errors:   errors.length,
            results,
            errors: errors.length > 0 ? errors : undefined
        });
    } catch (err) {
        console.error('[Promotions] Apply error:', err);
        res.status(500).json({ error: 'Failed to apply promotions: ' + err.message });
    }
});

/**
 * GET /api/promotions/history/:studentId — Enrollment/promotion history for a student
 */
router.get('/history/:studentId', async (req, res) => {
    try {
        const { data: student, error: sErr } = await supabase
            .from('students')
            .select('id, school_id')
            .eq('id', req.params.studentId)
            .single();

        if (sErr || !student) return res.status(404).json({ error: 'Student not found' });

        // School isolation
        if (req.user.app_role !== 'superadmin' && String(student.school_id) !== String(schoolId(req))) {
            return res.status(403).json({ error: 'Access denied' });
        }

        const { data, error } = await supabase
            .from('student_enrollments')
            .select('*, academic_years(name, start_date, end_date)')
            .eq('student_id', req.params.studentId)
            .order('created_at', { ascending: false });

        if (error) throw error;
        res.json(data || []);
    } catch (err) {
        console.error('[Promotions] History error:', err);
        res.status(500).json({ error: 'Failed to fetch enrollment history' });
    }
});

module.exports = router;
