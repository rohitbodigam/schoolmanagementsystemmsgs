/**
 * ============================================================
 * FEES ROUTES — Scoped Fee & Payment Management
 * ============================================================
 * Security:
 *  - school_id is ALWAYS from JWT (req.user.schoolId)
 *  - Students can ONLY access their own fee records
 *  - Teachers CANNOT manage or view fee records
 *  - 'due' is a generated column in DB, so it is never inserted/updated
 * ============================================================
 */
const express = require('express');
const router = express.Router();
const supabase = require('../lib/supabase');
const { requireRole } = require('../middleware/auth');
const { resolveStudent, authorizeStudentAccess } = require('../lib/auth-helpers');

function sanitizeDate(rawDate) {
    if (!rawDate) return new Date().toISOString().split('T')[0];
    const str = String(rawDate).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
    const parsedMs = Date.parse(str);
    if (!isNaN(parsedMs)) {
        return new Date(parsedMs).toISOString().split('T')[0];
    }
    return new Date().toISOString().split('T')[0];
}

/**
 * Compute standardized fee object for client consumption
 */
function computeFeeRecord(f) {
    if (!f) return null;
    const total = Number(f.total_fee) || 0;
    const paid  = Number(f.paid) || 0;
    const due   = Math.max(0, total - paid);

    let status = f.status || 'unpaid';
    if (total > 0 && paid >= total) {
        status = 'paid';
    } else if (paid > 0) {
        status = 'partial';
    } else if (total > 0) {
        status = 'unpaid';
    } else {
        status = 'unpaid';
    }

    // Resolve student name and class reliably from Joined Student record or fallback
    let studentName = 'Unlinked Student (ID: ' + (f.student_id || 'N/A') + ')';
    if (f.students) {
        studentName = f.students.status === 'inactive'
            ? `${f.students.name} (Archived)`
            : f.students.name;
    } else if (f.student_name) {
        studentName = f.student_name;
    }

    const studentClass = f.students?.class || f.class || '-';

    return {
        id: f.id,
        studentId: f.student_id,
        student_id: f.student_id,
        name: studentName,
        student_name: studentName,
        studentName: studentName,
        class: studentClass,
        totalFee: total,
        total_fee: total,
        paid: paid,
        due: due,
        status: status,
        date: f.date || f.created_at,
        receipt: f.receipt,
        remarks: f.remarks || null
    };
}

/**
 * GET /api/fees/me — Get authenticated student's fee record ONLY
 */
router.get('/me', async (req, res) => {
    try {
        if (req.user.app_role !== 'student') {
            return res.status(400).json({ error: 'Endpoint available for student accounts only' });
        }
        const student = await resolveStudent(req);
        if (!student) return res.json([]);

        const { data, error } = await supabase
            .from('fees')
            .select('*, students(id, name, class, status)')
            .eq('school_id', req.user.schoolId)
            .eq('student_id', student.id)
            .order('created_at', { ascending: false });

        if (error) throw error;
        res.json((data || []).map(computeFeeRecord));
    } catch (err) {
        console.error('[Fees] GET /me error:', err);
        res.status(500).json({ error: 'Failed to fetch student fee records' });
    }
});

/**
 * GET /api/fees — List fees for school (students table is single source of truth)
 */
router.get('/', async (req, res) => {
    try {
        if (req.user.app_role === 'teacher') {
            return res.status(403).json({ error: 'Access denied: Teachers cannot access fee records' });
        }

        const schoolId = req.user.schoolId;

        // Student Role: return strictly authenticated student's fee
        if (req.user.app_role === 'student') {
            const student = await resolveStudent(req);
            if (!student) return res.json([]);

            const { data, error } = await supabase
                .from('fees')
                .select('*, students(id, name, class, status)')
                .eq('school_id', schoolId)
                .eq('student_id', student.id);

            if (error) throw error;
            return res.json((data || []).map(computeFeeRecord));
        }

        // 1. Query active students for school (students table is the master source of truth)
        let studQuery = supabase
            .from('students')
            .select('id, name, class, admission_no, status, school_id')
            .neq('status', 'inactive');

        if (req.user.app_role !== 'superadmin') {
            studQuery = studQuery.eq('school_id', schoolId);
        }
        if (req.query.studentId) {
            studQuery = studQuery.eq('id', req.query.studentId);
        }
        if (req.query.class) {
            studQuery = studQuery.eq('class', req.query.class);
        }

        const { data: allStudents, error: studErr } = await studQuery.order('name');
        if (studErr) throw studErr;

        // 2. Query fee records for school
        let feeQuery = supabase
            .from('fees')
            .select('*, students(id, name, class, status)')
            .order('created_at', { ascending: false });

        if (req.user.app_role !== 'superadmin') {
            feeQuery = feeQuery.eq('school_id', schoolId);
        }
        if (req.query.studentId) {
            feeQuery = feeQuery.eq('student_id', req.query.studentId);
        }

        const { data: feeRecords, error: feeErr } = await feeQuery;
        if (feeErr) throw feeErr;

        // 3. Map existing fee records by student_id
        const feeMap = new Map();
        (feeRecords || []).forEach(f => {
            if (!feeMap.has(f.student_id)) {
                feeMap.set(f.student_id, computeFeeRecord(f));
            }
        });

        // 4. Combine all active students with their fee records
        const result = (allStudents || []).map(s => {
            if (feeMap.has(s.id)) {
                return feeMap.get(s.id);
            }
            // Active student without a fee record yet
            return {
                id: null,
                studentId: s.id,
                student_id: s.id,
                name: s.name,
                student_name: s.name,
                studentName: s.name,
                class: s.class || '-',
                admissionNo: s.admission_no || '-',
                totalFee: 0,
                total_fee: 0,
                paid: 0,
                due: 0,
                status: 'no_record',
                date: null,
                receipt: null,
                remarks: 'No Fee Record'
            };
        });

        res.json(result);
    } catch (err) {
        console.error('[Fees] Get error:', err);
        res.status(500).json({ error: 'Failed to fetch fees' });
    }
});

/**
 * POST /api/fees — Create or update a fee structure record for a student
 */
router.post('/', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const schoolId = req.user.schoolId;
        const { studentId, studentName, class: cls, totalFee, paid, status, date, receipt } = req.body;

        if (!schoolId) return res.status(400).json({ error: 'School context required' });
        if (!studentId) return res.status(400).json({ error: 'studentId is required' });

        // Verify student exists and belongs to this school
        const { data: student, error: sErr } = await supabase
            .from('students')
            .select('id, name, class, school_id')
            .eq('id', studentId)
            .eq('school_id', schoolId)
            .single();

        if (sErr || !student) {
            return res.status(400).json({ error: 'Selected student does not exist or belong to this school' });
        }

        const total = Number(totalFee) || 0;
        const pd    = Number(paid) || 0;
        const computedStatus = (total > 0 && pd >= total) ? 'paid' : (pd > 0 ? 'partial' : 'unpaid');

        // Fetch current active academic year ID if available
        let academicYearId = req.body.academicYearId || null;
        if (!academicYearId) {
            const { data: currentAy } = await supabase
                .from('academic_years')
                .select('id')
                .eq('school_id', schoolId)
                .eq('is_current', true)
                .maybeSingle();
            if (currentAy) academicYearId = currentAy.id;
        }

        // Note: 'due' is a generated column in DB — do NOT insert or update 'due'!
        const payload = {
            school_id: schoolId,
            student_id: studentId,
            student_name: student.name,
            class: cls || student.class || null,
            total_fee: total,
            paid: pd,
            status: computedStatus,
            date: sanitizeDate(date),
            receipt: receipt || null
        };
        if (academicYearId) payload.academic_year_id = academicYearId;

        let result;
        if (req.body.id) {
            result = await supabase
                .from('fees')
                .update(payload)
                .eq('id', req.body.id)
                .eq('school_id', schoolId)
                .select('*, students(id, name, class, status)')
                .single();
        } else {
            result = await supabase
                .from('fees')
                .insert(payload)
                .select('*, students(id, name, class, status)')
                .single();
        }

        if (result.error) throw result.error;
        res.status(201).json(computeFeeRecord(result.data));
    } catch (err) {
        console.error('[Fees] Create error:', err);
        res.status(500).json({ error: 'Failed to save fee record: ' + err.message });
    }
})/**
 * Shared helper to record fee payment
 */
async function handleRecordPayment(schoolId, isSuperadmin, feeId, studentIdInput, amount, paymentMethod, date, receipt, remarks, res) {
    const payAmount = Number(amount) || 0;
    if (payAmount <= 0) {
        return res.status(400).json({ error: 'Payment amount must be greater than zero' });
    }

    let fee = null;
    if (feeId && String(feeId) !== 'null' && String(feeId) !== 'undefined') {
        let feeQuery = supabase.from('fees').select('*, students(id, name, class, status)').eq('id', feeId);
        if (!isSuperadmin) feeQuery = feeQuery.eq('school_id', schoolId);
        const { data: fData } = await feeQuery.maybeSingle();
        fee = fData;
    }

    if (!fee) {
        const targetStudentId = studentIdInput || feeId;
        let studQuery = supabase.from('students').select('id, name, class, school_id').eq('id', targetStudentId);
        if (!isSuperadmin) studQuery = studQuery.eq('school_id', schoolId);
        const { data: student } = await studQuery.maybeSingle();

        if (!student) {
            return res.status(404).json({ error: 'Student or Fee record not found' });
        }

        // Check if student already has a fee record
        const { data: existingFee } = await supabase
            .from('fees')
            .select('*, students(id, name, class, status)')
            .eq('school_id', student.school_id || schoolId)
            .eq('student_id', student.id)
            .maybeSingle();

        if (existingFee) {
            fee = existingFee;
        } else {
            const { data: createdFee, error: cErr } = await supabase
                .from('fees')
                .insert({
                    school_id: student.school_id || schoolId,
                    student_id: student.id,
                    student_name: student.name,
                    class: student.class || null,
                    total_fee: payAmount,
                    paid: 0,
                    status: 'unpaid',
                    date: sanitizeDate(date)
                })
                .select('*, students(id, name, class, status)')
                .single();

            if (cErr || !createdFee) {
                return res.status(500).json({ error: 'Failed to create fee record for student' });
            }
            fee = createdFee;
        }
    }

    const currentPaid = Number(fee.paid) || 0;
    const totalFee    = Number(fee.total_fee) || 0;
    const currentDue   = Math.max(0, totalFee - currentPaid);

    if (totalFee > 0 && currentPaid > 0 && payAmount > currentDue) {
        return res.status(400).json({
            error: `Payment amount (₹${payAmount.toLocaleString('en-IN')}) exceeds balance due (₹${currentDue.toLocaleString('en-IN')}). Overpayment is not allowed.`
        });
    }

    const newPaid   = currentPaid + payAmount;
    const newTotal  = Math.max(totalFee, newPaid);
    const newStatus = (newTotal > 0 && newPaid >= newTotal) ? 'paid' : 'partial';

    // 2. Insert transaction into fee_payments table
    const { data: paymentRecord, error: payErr } = await supabase
        .from('fee_payments')
        .insert({
            school_id:      fee.school_id,
            student_id:     fee.student_id,
            fee_id:         fee.id,
            amount:         payAmount,
            payment_method: paymentMethod || 'Cash',
            date:           sanitizeDate(date),
            receipt:        receipt || `REC-${Date.now().toString().slice(-6)}`,
            remarks:        remarks || null
        })
        .select()
        .single();

    if (payErr) throw payErr;

    // 3. Update fees table paid & status
    const { data: updatedFee, error: updateErr } = await supabase
        .from('fees')
        .update({
            total_fee: newTotal,
            paid:      newPaid,
            status:    newStatus
        })
        .eq('id', fee.id)
        .select('*, students(id, name, class, status)')
        .single();

    if (updateErr) throw updateErr;

    console.info(`[Fees] Payment of ₹${payAmount} recorded for Fee ID ${fee.id} (Student ID ${fee.student_id}). New Paid: ₹${newPaid}, Status: ${newStatus}`);

    return res.json({
        success: true,
        record:  computeFeeRecord(updatedFee),
        payment: paymentRecord
    });
}

/**
 * POST /api/fees/:id/payment — Record a payment against an existing fee record or student
 */
router.post('/:id/payment', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const schoolId = req.user.schoolId;
        const isSuperadmin = req.user.app_role === 'superadmin';
        const feeId = req.params.id;
        const { studentId, amount, paymentMethod, date, receipt, remarks } = req.body;

        return await handleRecordPayment(schoolId, isSuperadmin, feeId, studentId, amount, paymentMethod, date, receipt, remarks, res);
    } catch (err) {
        console.error('[Fees] POST /:id/payment error:', err);
        res.status(500).json({ error: 'Failed to record fee payment: ' + err.message });
    }
});

/**
 * PUT /api/fees/:id — Update fee record properties
 */
router.put('/:id', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const { totalFee, paid, status, date, receipt } = req.body;
        const schoolId = req.user.schoolId;

        const updates = {};
        if (totalFee !== undefined) updates.total_fee = Number(totalFee);
        if (paid !== undefined)     updates.paid      = Number(paid);
        if (status !== undefined)   updates.status    = status;
        if (date !== undefined)     updates.date      = date;
        if (receipt !== undefined)  updates.receipt   = receipt;

        let q = supabase.from('fees').update(updates).eq('id', req.params.id);
        if (req.user.app_role !== 'superadmin') q = q.eq('school_id', schoolId);

        const { data, error } = await q.select('*, students(id, name, class, status)').single();
        if (error) throw error;
        res.json(computeFeeRecord(data));
    } catch (err) {
        console.error('[Fees] Update error:', err);
        res.status(500).json({ error: 'Failed to update fee' });
    }
});

/**
 * GET /api/fees/payments — Get payment transaction history
 */
router.get('/payments', async (req, res) => {
    try {
        const schoolId = req.user.schoolId;

        let query = supabase
            .from('fee_payments')
            .select('*, students(id, name, class)')
            .order('created_at', { ascending: false });

        if (req.user.app_role === 'student') {
            const student = await resolveStudent(req);
            if (!student) return res.json([]);
            query = query.eq('school_id', schoolId).eq('student_id', student.id);
        } else if (req.user.app_role !== 'superadmin') {
            query = query.eq('school_id', schoolId);
        }

        const { data, error } = await query;
        if (error) throw error;
        res.json((data || []).map(p => ({
            id: p.id,
            studentId: p.student_id,
            studentName: p.students?.name || 'Student ID: ' + p.student_id,
            class: p.students?.class || '',
            feeId: p.fee_id,
            amount: Number(p.amount),
            paymentMethod: p.payment_method,
            date: p.date,
            receipt: p.receipt,
            remarks: p.remarks
        })));
    } catch (err) {
        console.error('[Fees] Payments list error:', err);
        res.status(500).json({ error: 'Failed to fetch fee payments' });
    }
});

/**
 * GET /api/fees/payments/student/:studentId — Get payment transactions for a specific student
 */
router.get('/payments/student/:studentId', async (req, res) => {
    try {
        const authorized = await authorizeStudentAccess(req, req.params.studentId);
        if (!authorized) {
            return res.status(403).json({ error: 'Access denied: You can only view your own payment records' });
        }

        const schoolId = req.user.schoolId;
        const { data, error } = await supabase
            .from('fee_payments')
            .select('*, students(id, name, class)')
            .eq('school_id', schoolId)
            .eq('student_id', req.params.studentId)
            .order('created_at', { ascending: false });

        if (error) throw error;
        res.json((data || []).map(p => ({
            id: p.id,
            studentId: p.student_id,
            studentName: p.students?.name || 'Student ID: ' + p.student_id,
            class: p.students?.class || '',
            feeId: p.fee_id,
            amount: Number(p.amount),
            paymentMethod: p.payment_method,
            date: p.date,
            receipt: p.receipt,
            remarks: p.remarks
        })));
    } catch (err) {
        console.error('[Fees] Student payments error:', err);
        res.status(500).json({ error: 'Failed to fetch student fee payments' });
    }
});

/**
 * POST /api/fees/payments — Alternate route to record payment
 */
router.post('/payments', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const schoolId = req.user.schoolId;
        const isSuperadmin = req.user.app_role === 'superadmin';
        const { studentId, feeId, amount, paymentMethod, date, receipt, remarks } = req.body;

        return await handleRecordPayment(schoolId, isSuperadmin, feeId, studentId, amount, paymentMethod, date, receipt, remarks, res);
    } catch (err) {
        console.error('[Fees] Payment create error:', err);
        res.status(500).json({ error: 'Failed to create fee payment: ' + err.message });
    }
});

module.exports = router;
