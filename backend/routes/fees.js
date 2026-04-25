/**
 * FEES ROUTES — Fee Management
 */
const express = require('express');
const router = express.Router();
const supabase = require('../lib/supabase');
const { requireRole } = require('../middleware/auth');

/**
 * GET /api/fees?schoolId=1
 */
router.get('/', async (req, res) => {
    try {
        // (SchoolId validation removed previously)

        const { data, error } = await supabase
            .from('fees')
            .select('*')
            
            .order('created_at', { ascending: false });

        if (error) throw error;

        const fees = (data || []).map(f => ({
            id: f.id, schoolId: f.school_id, studentId: f.student_id,
            studentName: f.student_name, class: f.class,
            totalFee: Number(f.total_fee), paid: Number(f.paid),
            due: Number(f.due), status: f.status,
            date: f.date, receipt: f.receipt
        }));

        res.json(fees);
    } catch (err) {
        console.error('[Fees] List error:', err);
        res.status(500).json({ error: 'Failed to fetch fees' });
    }
});

/**
 * POST /api/fees — Create or update a fee record
 */
router.post('/', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const { studentId, studentName, class: cls, totalFee, paid, status, date, receipt } = req.body;
        

        const { data, error } = await supabase
            .from('fees')
            .upsert({
                 student_id: studentId, student_name: studentName,
                class: cls, total_fee: totalFee, paid: paid || 0,
                status: status || 'unpaid', date, receipt
            }, { onConflict: 'id' })
            .select()
            .single();

        if (error) throw error;
        res.status(201).json(data);
    } catch (err) {
        console.error('[Fees] Create error:', err);
        res.status(500).json({ error: 'Failed to save fee record' });
    }
});

/**
 * PUT /api/fees/:id — Update fee payment
 */
router.put('/:id', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const { paid, status, date, receipt } = req.body;

        const { data, error } = await supabase
            .from('fees')
            .update({ paid, status, date, receipt })
            .eq('id', req.params.id)
            .select()
            .single();

        if (error) throw error;
        res.json(data);
    } catch (err) {
        console.error('[Fees] Update error:', err);
        res.status(500).json({ error: 'Failed to update fee' });
    }
});

/**
 * GET /api/fees/history/:studentId
 */
router.get('/history/:studentId', async (req, res) => {
    try {
        
        const studentId = req.params.studentId;

        // Validation removed

        const { data, error } = await supabase
            .from('fee_payments')
            .select('*')
            
            .eq('student_id', studentId)
            .order('created_at', { ascending: false });

        if (error) throw error;

        res.json(data);
    } catch (err) {
        console.error('[Fees] History error:', err);
        res.status(500).json({ error: 'Failed to fetch fee history' });
    }
});

module.exports = router;
