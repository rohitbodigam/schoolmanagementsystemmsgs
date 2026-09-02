/**
 * ============================================================
 * FEE-TERMS ROUTES — Term-based fee management
 * Schools configure N terms with percentage + due dates.
 * System auto-calculates per-student term amounts and defaulters.
 * school_id always from JWT.
 * ============================================================
 */
const express = require('express');
const router = express.Router();
const supabase = require('../lib/supabase');
const { requireRole } = require('../middleware/auth');

/* ══════════════════════════════════════════════════════════════
   FEE TERMS CRUD
══════════════════════════════════════════════════════════════ */

/**
 * GET /api/fee-terms?year=2025-26
 * Returns all fee terms for the school.
 */
router.get('/', async (req, res) => {
    try {
        const schoolId = req.user.schoolId;
        const year = req.query.year || '';

        let q = supabase
            .from('fee_terms')
            .select('*')
            .eq('school_id', schoolId)
            .order('term_order', { ascending: true });

        if (year) q = q.eq('academic_year', year);

        const { data, error } = await q;
        if (error) throw error;

        res.json(data || []);
    } catch (err) {
        console.error('[FeeTerms] GET error:', err.message);
        res.status(500).json({ error: 'Failed to fetch fee terms' });
    }
});

/**
 * POST /api/fee-terms
 * Create or replace all terms for a school + academic year.
 * Body: { academicYear, terms: [{ name, termOrder, percentage, dueDate }] }
 */
router.post('/', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const schoolId = req.user.schoolId;
        const { academicYear, terms } = req.body;

        if (!academicYear || !Array.isArray(terms) || terms.length === 0) {
            return res.status(400).json({ error: 'academicYear and non-empty terms array required.' });
        }

        // Validate percentages add to 100
        const totalPct = terms.reduce((s, t) => s + Number(t.percentage), 0);
        if (Math.abs(totalPct - 100) > 0.5) {
            return res.status(400).json({ error: `Term percentages must add up to 100%. Current total: ${totalPct}%` });
        }

        // Delete existing terms for this school+year first
        await supabase
            .from('fee_terms')
            .delete()
            .eq('school_id', schoolId)
            .eq('academic_year', academicYear);

        // Insert new terms
        const rows = terms.map((t, i) => ({
            school_id: schoolId,
            name: t.name,
            term_order: t.termOrder || (i + 1),
            percentage: Number(t.percentage),
            due_date: t.dueDate,
            academic_year: academicYear
        }));

        const { data, error } = await supabase
            .from('fee_terms')
            .insert(rows)
            .select();

        if (error) throw error;

        res.json({ success: true, terms: data });
    } catch (err) {
        console.error('[FeeTerms] POST error:', err.message);
        res.status(500).json({ error: 'Failed to save fee terms' });
    }
});

/**
 * DELETE /api/fee-terms/:id
 */
router.delete('/:id', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const schoolId = req.user.schoolId;
        const { error } = await supabase
            .from('fee_terms')
            .delete()
            .eq('id', req.params.id)
            .eq('school_id', schoolId);

        if (error) throw error;
        res.json({ success: true });
    } catch (err) {
        console.error('[FeeTerms] DELETE error:', err.message);
        res.status(500).json({ error: 'Failed to delete fee term' });
    }
});

/* ══════════════════════════════════════════════════════════════
   TERM PAYMENTS — generate + fetch + update
══════════════════════════════════════════════════════════════ */

/**
 * POST /api/fee-terms/generate
 * Auto-generate term_payments rows for all students based on fee_terms + fees.
 * Body: { academicYear }
 */
router.post('/generate', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const schoolId = req.user.schoolId;
        const { academicYear } = req.body;

        if (!academicYear) {
            return res.status(400).json({ error: 'academicYear is required.' });
        }

        // 1. Get all terms for this school + year
        const { data: terms, error: termsErr } = await supabase
            .from('fee_terms')
            .select('*')
            .eq('school_id', schoolId)
            .eq('academic_year', academicYear)
            .order('term_order');

        if (termsErr) throw termsErr;
        if (!terms || terms.length === 0) {
            return res.status(400).json({ error: 'No fee terms configured for this year. Set up terms first.' });
        }

        // 2. Get all fee records (each student's total_fee)
        const { data: fees, error: feesErr } = await supabase
            .from('fees')
            .select('id, student_id, total_fee')
            .eq('school_id', schoolId);

        if (feesErr) throw feesErr;
        if (!fees || fees.length === 0) {
            return res.status(400).json({ error: 'No student fee records found. Create fee records first.' });
        }

        // 3. Build term_payment rows
        const rows = [];
        for (const fee of fees) {
            for (const term of terms) {
                const termAmount = Math.round((Number(fee.total_fee) * Number(term.percentage)) / 100 * 100) / 100;
                rows.push({
                    school_id: schoolId,
                    student_id: fee.student_id,
                    fee_term_id: term.id,
                    fee_id: fee.id,
                    term_amount: termAmount,
                    paid_amount: 0,
                    status: 'unpaid'
                });
            }
        }

        // 4. Upsert (skip already existing entries)
        const { data, error } = await supabase
            .from('term_payments')
            .upsert(rows, { onConflict: 'student_id,fee_term_id', ignoreDuplicates: true })
            .select();

        if (error) throw error;

        res.json({ success: true, generated: data?.length || 0 });
    } catch (err) {
        console.error('[FeeTerms] Generate error:', err.message);
        res.status(500).json({ error: 'Failed to generate term payments' });
    }
});

/**
 * GET /api/fee-terms/payments?year=2025-26&class=10-A
 * Returns all term payments with student + term info.
 */
router.get('/payments', async (req, res) => {
    try {
        const schoolId = req.user.schoolId;
        const year = req.query.year || '';
        const cls = req.query.class || '';

        // Join term_payments → fee_terms + students
        let q = supabase
            .from('term_payments')
            .select(`
                id, student_id, fee_term_id, fee_id,
                term_amount, paid_amount, status, payment_date, receipt, remarks,
                fee_terms!inner(name, term_order, percentage, due_date, academic_year),
                students!inner(name, class)
            `)
            .eq('school_id', schoolId);

        if (year) q = q.eq('fee_terms.academic_year', year);
        if (cls)  q = q.eq('students.class', cls);

        q = q.order('student_id').order('fee_terms(term_order)');

        const { data, error } = await q;
        if (error) throw error;

        const records = (data || []).map(r => ({
            id:           r.id,
            studentId:    r.student_id,
            studentName:  r.students?.name || '',
            class:        r.students?.class || '',
            feeTermId:    r.fee_term_id,
            feeId:        r.fee_id,
            termName:     r.fee_terms?.name || '',
            termOrder:    r.fee_terms?.term_order || 0,
            percentage:   r.fee_terms?.percentage || 0,
            dueDate:      r.fee_terms?.due_date || '',
            academicYear: r.fee_terms?.academic_year || '',
            termAmount:   Number(r.term_amount),
            paidAmount:   Number(r.paid_amount),
            balance:      Number(r.term_amount) - Number(r.paid_amount),
            status:       r.status,
            paymentDate:  r.payment_date,
            receipt:      r.receipt,
            remarks:      r.remarks
        }));

        res.json(records);
    } catch (err) {
        console.error('[FeeTerms] GET payments error:', err.message);
        res.status(500).json({ error: 'Failed to fetch term payments' });
    }
});

/**
 * PUT /api/fee-terms/payments/:id — Record a term payment
 * Body: { amount, paymentMethod, remarks }
 */
router.put('/payments/:id', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const schoolId = req.user.schoolId;
        const id = parseInt(req.params.id, 10);
        const { amount, paymentMethod, remarks } = req.body;

        if (!amount || amount <= 0) {
            return res.status(400).json({ error: 'Valid payment amount required.' });
        }

        // Get current term payment
        const { data: tp, error: fetchErr } = await supabase
            .from('term_payments')
            .select('*')
            .eq('id', id)
            .eq('school_id', schoolId)
            .single();

        if (fetchErr || !tp) {
            return res.status(404).json({ error: 'Term payment record not found.' });
        }

        const newPaid = Math.min(Number(tp.paid_amount) + Number(amount), Number(tp.term_amount));
        const newStatus = newPaid >= Number(tp.term_amount) ? 'paid' : (newPaid > 0 ? 'partial' : 'unpaid');
        const receipt = 'TRP-' + Date.now().toString(36).toUpperCase();

        const { data, error } = await supabase
            .from('term_payments')
            .update({
                paid_amount: newPaid,
                status: newStatus,
                payment_date: new Date().toISOString().split('T')[0],
                receipt,
                remarks: remarks || paymentMethod || 'Term Payment'
            })
            .eq('id', id)
            .eq('school_id', schoolId)
            .select()
            .single();

        if (error) throw error;

        // Also record in fee_payments history
        if (tp.fee_id) {
            await supabase.from('fee_payments').insert([{
                school_id: schoolId,
                student_id: tp.student_id,
                fee_id: tp.fee_id,
                amount: Number(amount),
                payment_method: paymentMethod || 'Cash',
                date: new Date().toISOString().split('T')[0],
                receipt,
                remarks: `${remarks || 'Term Payment'} (${tp.fee_term_id})`
            }]);
        }

        // Update parent fee record's paid total
        if (tp.fee_id) {
            // Sum all term payments for this student's fee
            const { data: allTerms } = await supabase
                .from('term_payments')
                .select('paid_amount')
                .eq('fee_id', tp.fee_id);

            if (allTerms) {
                const totalPaid = allTerms.reduce((s, t) => s + Number(t.paid_amount), 0);
                const { data: feeRec } = await supabase
                    .from('fees')
                    .select('total_fee')
                    .eq('id', tp.fee_id)
                    .single();

                const totalFee = feeRec ? Number(feeRec.total_fee) : 0;
                const feeStatus = totalPaid >= totalFee ? 'paid' : (totalPaid > 0 ? 'partial' : 'unpaid');

                await supabase
                    .from('fees')
                    .update({
                        paid: totalPaid,
                        status: feeStatus,
                        date: new Date().toISOString().split('T')[0]
                    })
                    .eq('id', tp.fee_id);
            }
        }

        res.json({ success: true, record: data });
    } catch (err) {
        console.error('[FeeTerms] PUT payment error:', err.message);
        res.status(500).json({ error: 'Failed to record term payment' });
    }
});

/**
 * GET /api/fee-terms/defaulters?year=2025-26&class=10-A
 * Returns students who haven't paid a term whose due_date has passed.
 */
router.get('/defaulters', async (req, res) => {
    try {
        const schoolId = req.user.schoolId;
        const year = req.query.year || '';
        const cls = req.query.class || '';
        const today = new Date().toISOString().split('T')[0];

        let q = supabase
            .from('term_payments')
            .select(`
                id, student_id, fee_term_id, fee_id,
                term_amount, paid_amount, status,
                fee_terms!inner(name, term_order, due_date, academic_year, percentage),
                students!inner(name, class, phone, guardian, guardian_phone)
            `)
            .eq('school_id', schoolId)
            .neq('status', 'paid')
            .lt('fee_terms.due_date', today);

        if (year) q = q.eq('fee_terms.academic_year', year);
        if (cls)  q = q.eq('students.class', cls);

        const { data, error } = await q;
        if (error) throw error;

        const defaulters = (data || []).map(r => ({
            id:            r.id,
            studentId:     r.student_id,
            studentName:   r.students?.name || '',
            class:         r.students?.class || '',
            phone:         r.students?.phone || '',
            guardian:      r.students?.guardian || '',
            guardianPhone: r.students?.guardian_phone || '',
            termName:      r.fee_terms?.name || '',
            dueDate:       r.fee_terms?.due_date || '',
            academicYear:  r.fee_terms?.academic_year || '',
            termAmount:    Number(r.term_amount),
            paidAmount:    Number(r.paid_amount),
            balance:       Number(r.term_amount) - Number(r.paid_amount),
            status:        r.status,
            overdueDays:   Math.floor((new Date(today) - new Date(r.fee_terms?.due_date)) / 86400000)
        }));

        // Sort by overdue days descending
        defaulters.sort((a, b) => b.overdueDays - a.overdueDays);

        res.json(defaulters);
    } catch (err) {
        console.error('[FeeTerms] Defaulters error:', err.message);
        res.status(500).json({ error: 'Failed to fetch defaulters' });
    }
});

module.exports = router;
