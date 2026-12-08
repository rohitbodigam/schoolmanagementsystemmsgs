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
const DataProvider = require('../lib/data-provider');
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
    const total = Number(f.total_fee) || Number(f.totalFee) || 0;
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

    let studentName = 'Unlinked Student (ID: ' + (f.student_id || f.studentId || 'N/A') + ')';
    if (f.students) {
        studentName = f.students.status === 'inactive'
            ? `${f.students.name} (Archived)`
            : f.students.name;
    } else if (f.student_name || f.studentName || f.name) {
        studentName = f.student_name || f.studentName || f.name;
    }

    const studentClass = f.students?.class || f.class || '-';

    return {
        id: f.id,
        studentId: f.student_id || f.studentId,
        student_id: f.student_id || f.studentId,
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

        const data = await DataProvider.fees.getForStudent(req.user.schoolId, student.id);
        res.json((data || []).map(computeFeeRecord));
    } catch (err) {
        console.error('[Fees] GET /me error:', err);
        res.status(500).json({ error: 'Failed to fetch student fee records' });
    }
});

/**
 * GET /api/fees — List fees for school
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

            const data = await DataProvider.fees.getForStudent(schoolId, student.id);
            return res.json((data || []).map(computeFeeRecord));
        }

        const result = await DataProvider.fees.list(schoolId, {
            studentId: req.query.studentId,
            class: req.query.class
        }, req.user.app_role === 'superadmin');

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

        const data = await DataProvider.fees.createOrUpdate(schoolId, {
            id: req.body.id,
            studentId,
            studentName,
            class: cls,
            totalFee,
            paid,
            status,
            date: sanitizeDate(date),
            receipt,
            academicYearId: req.body.academicYearId
        });

        res.status(201).json(computeFeeRecord(data));
    } catch (err) {
        console.error('[Fees] Create error:', err);
        res.status(500).json({ error: 'Failed to save fee record: ' + err.message });
    }
});

/**
 * Shared helper to record fee payment
 */
async function handleRecordPayment(schoolId, isSuperadmin, feeId, studentIdInput, amount, paymentMethod, date, receipt, remarks, res) {
    try {
        const payAmount = Number(amount) || 0;
        if (payAmount <= 0) {
            return res.status(400).json({ error: 'Payment amount must be greater than zero' });
        }

        const result = await DataProvider.fees.recordPayment(schoolId, {
            feeId,
            studentId: studentIdInput,
            amount: payAmount,
            paymentMethod: paymentMethod || 'Cash',
            date: sanitizeDate(date),
            receipt,
            remarks
        }, isSuperadmin);

        return res.json({
            success: true,
            record: computeFeeRecord(result.record),
            payment: result.payment
        });
    } catch (err) {
        console.error('[Fees] Payment handling error:', err);
        const status = err.status || 500;
        return res.status(status).json({ error: err.message });
    }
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

        const data = await DataProvider.fees.update(schoolId, req.params.id, updates, req.user.app_role === 'superadmin');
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

        let payments = await DataProvider.fees.listPayments(schoolId, req.user.app_role === 'superadmin');

        if (req.user.app_role === 'student') {
            const student = await resolveStudent(req);
            if (!student) return res.json([]);
            payments = payments.filter(p => String(p.student_id) === String(student.id));
        }

        res.json((payments || []).map(p => ({
            id: p.id,
            studentId: p.student_id,
            studentName: p.students?.name || p.student_name || 'Student ID: ' + p.student_id,
            class: p.students?.class || p.class || '',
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
        const payments = await DataProvider.fees.listPayments(schoolId, req.user.app_role === 'superadmin');
        const studentPayments = payments.filter(p => String(p.student_id) === String(req.params.studentId));

        res.json((studentPayments || []).map(p => ({
            id: p.id,
            studentId: p.student_id,
            studentName: p.students?.name || p.student_name || 'Student ID: ' + p.student_id,
            class: p.students?.class || p.class || '',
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
