/**
 * TEACHERS ROUTES — Teacher CRUD
 */
const express = require('express');
const router = express.Router();
const supabase = require('../lib/supabase');
const { requireRole } = require('../middleware/auth');

/**
 * GET /api/teachers?schoolId=1
 */
router.get('/', async (req, res) => {
    try {
        // (SchoolId validation removed previously)

        const { data, error } = await supabase
            .from('teachers')
            .select('*')
            
            .order('name');

        if (error) throw error;

        const teachers = (data || []).map(t => ({
            id: t.id,  name: t.name, email: t.email,
            subject: t.subject, phone: t.phone, experience: t.experience,
            qualification: t.qualification, status: t.status, avatar: t.avatar,
            staffType: t.staff_type, department: t.department,
            classes: [] // populated from class assignment table or JSON
        }));

        res.json(teachers);
    } catch (err) {
        console.error('[Teachers] List error:', err);
        res.status(500).json({ error: 'Failed to fetch teachers' });
    }
});

/**
 * POST /api/teachers — Create teacher
 */
router.post('/', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const { name, email, subject, phone, experience, qualification,
            staffType, department, avatar } = req.body;

        
        if (!name || !sid) {
            return res.status(400).json({ error: 'Name and schoolId are required' });
        }

        const { data, error } = await supabase
            .from('teachers')
            .insert({
                 name, email, subject, phone, experience,
                qualification, status: 'active', avatar,
                staff_type: staffType || 'teaching', department
            })
            .select()
            .single();

        if (error) throw error;
        res.status(201).json(data);
    } catch (err) {
        console.error('[Teachers] Create error:', err);
        res.status(500).json({ error: 'Failed to create teacher' });
    }
});

/**
 * PUT /api/teachers/:id — Update teacher
 */
router.put('/:id', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const updates = {};
        const fieldMap = {
            name: 'name', email: 'email', subject: 'subject', phone: 'phone',
            experience: 'experience', qualification: 'qualification',
            status: 'status', avatar: 'avatar', staffType: 'staff_type',
            department: 'department'
        };

        for (const [jsKey, dbKey] of Object.entries(fieldMap)) {
            if (req.body[jsKey] !== undefined) updates[dbKey] = req.body[jsKey];
        }

        const { data, error } = await supabase
            .from('teachers')
            .update(updates)
            .eq('id', req.params.id)
            .select()
            .single();

        if (error) throw error;
        res.json(data);
    } catch (err) {
        console.error('[Teachers] Update error:', err);
        res.status(500).json({ error: 'Failed to update teacher' });
    }
});

/**
 * DELETE /api/teachers/:id — Delete teacher
 */
router.delete('/:id', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const { error } = await supabase
            .from('teachers')
            .delete()
            .eq('id', req.params.id);

        if (error) throw error;
        res.json({ success: true, message: 'Teacher deleted' });
    } catch (err) {
        console.error('[Teachers] Delete error:', err);
        res.status(500).json({ error: 'Failed to delete teacher' });
    }
});

module.exports = router;
