/**
 * STUDENTS ROUTES — Student CRUD
 */
const express = require('express');
const router = express.Router();
const supabase = require('../lib/supabase');
const { requireRole } = require('../middleware/auth');

/**
 * GET /api/students?schoolId=1 — List students by school
 */
router.get('/', async (req, res) => {
    try {
        // (SchoolId validation removed previously)

        const { data, error } = await supabase
            .from('students')
            .select('*')
            
            .order('name');

        if (error) throw error;

        const students = (data || []).map(s => ({
            id: s.id,  name: s.name, email: s.email,
            class: s.class, roll: s.roll, gender: s.gender, phone: s.phone,
            guardian: s.guardian, guardianPhone: s.guardian_phone,
            status: s.status, attendance: Number(s.attendance_pct) || 0,
            avgMarks: Number(s.avg_marks) || 0, dob: s.dob,
            bloodGroup: s.blood_group, admissionNo: s.admission_no,
            address: s.address, avatar: s.avatar
        }));

        res.json(students);
    } catch (err) {
        console.error('[Students] List error:', err);
        res.status(500).json({ error: 'Failed to fetch students' });
    }
});

/**
 * GET /api/students/:id — Get single student
 */
router.get('/:id', async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('students')
            .select('*')
            .eq('id', req.params.id)
            .single();

        if (error || !data) {
            return res.status(404).json({ error: 'Student not found' });
        }
        res.json(data);
    } catch (err) {
        console.error('[Students] Get error:', err);
        res.status(500).json({ error: 'Failed to fetch student' });
    }
});

/**
 * POST /api/students — Create a student
 */
router.post('/', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const { name, email, class: cls, roll, gender, phone, guardian,
            guardianPhone, dob, bloodGroup, admissionNo, address, avatar } = req.body;

        
        if (!name || !sid) {
            return res.status(400).json({ error: 'Name and schoolId are required' });
        }

        const { data, error } = await supabase
            .from('students')
            .insert({
                 name, email, class: cls, roll, gender, phone,
                guardian, guardian_phone: guardianPhone, status: 'active',
                dob, blood_group: bloodGroup, admission_no: admissionNo,
                address, avatar
            })
            .select()
            .single();

        if (error) throw error;
        res.status(201).json(data);
    } catch (err) {
        console.error('[Students] Create error:', err);
        res.status(500).json({ error: 'Failed to create student' });
    }
});

/**
 * PUT /api/students/:id — Update a student
 */
router.put('/:id', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const updates = {};
        const fieldMap = {
            name: 'name', email: 'email', class: 'class', roll: 'roll',
            gender: 'gender', phone: 'phone', guardian: 'guardian',
            guardianPhone: 'guardian_phone', status: 'status', dob: 'dob',
            bloodGroup: 'blood_group', admissionNo: 'admission_no',
            address: 'address', avatar: 'avatar'
        };

        for (const [jsKey, dbKey] of Object.entries(fieldMap)) {
            if (req.body[jsKey] !== undefined) {
                updates[dbKey] = req.body[jsKey];
            }
        }

        const { data, error } = await supabase
            .from('students')
            .update(updates)
            .eq('id', req.params.id)
            .select()
            .single();

        if (error) throw error;
        res.json(data);
    } catch (err) {
        console.error('[Students] Update error:', err);
        res.status(500).json({ error: 'Failed to update student' });
    }
});

/**
 * DELETE /api/students/:id — Delete a student
 */
router.delete('/:id', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const { error } = await supabase
            .from('students')
            .delete()
            .eq('id', req.params.id);

        if (error) throw error;
        res.json({ success: true, message: 'Student deleted' });
    } catch (err) {
        console.error('[Students] Delete error:', err);
        res.status(500).json({ error: 'Failed to delete student' });
    }
});

module.exports = router;
