/**
 * SUBJECT ROUTES - subject and class-subject mapping management
 */
const express = require('express');
const router = express.Router();
const supabase = require('../lib/supabase');
const { requireRole } = require('../middleware/auth');

function schoolScoped(query, req) {
    return req.user.app_role === 'superadmin' ? query : query.eq('school_id', req.user.schoolId);
}

const defaultSubjects = [
    { id: 1, name: 'Mathematics', code: 'MATH', type: 'Core' },
    { id: 2, name: 'Science', code: 'SCI', type: 'Core' },
    { id: 3, name: 'English', code: 'ENG', type: 'Core' },
    { id: 4, name: 'Social Studies', code: 'SOC', type: 'Core' },
    { id: 5, name: 'Computer Science', code: 'CS', type: 'Elective' }
];

router.get('/', async (req, res) => {
    try {
        const { data, error } = await schoolScoped(
            supabase.from('subjects').select('*').order('name'),
            req
        );

        if (error || !data || data.length === 0) return res.json(defaultSubjects);
        res.json(data.map(s => ({
            id: s.id,
            name: s.name,
            code: s.code || s.name.slice(0,4).toUpperCase(),
            type: s.type || 'Core'
        })));
    } catch (err) {
        console.warn('[Subjects] DB fallback used:', err.message);
        res.json(defaultSubjects);
    }
});

router.get('/class-mapping', async (req, res) => {
    try {
        const { data, error } = await schoolScoped(
            supabase.from('class_subjects').select('*'),
            req
        );

        if (error) throw error;
        const mapping = {};
        (data || []).forEach(row => {
            if (!mapping[row.class]) mapping[row.class] = [];
            mapping[row.class].push(row.subject_name);
        });
        res.json(mapping);
    } catch (err) {
        console.error('[Subjects] Mapping error:', err);
        res.status(500).json({ error: 'Failed to fetch class subject mapping' });
    }
});

router.post('/', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        // school_id is ALWAYS from JWT for non-superadmin roles
        const schoolId = req.user.app_role === 'superadmin'
            ? (req.body.schoolId || req.user.schoolId)
            : req.user.schoolId;
        const { name, code, type, assignedClasses = [] } = req.body;

        if (!schoolId) {
            return res.status(400).json({ error: 'School context required' });
        }
        if (!name) {
            return res.status(400).json({ error: 'Subject name is required' });
        }

        const { data: subject, error } = await supabase
            .from('subjects')
            .insert({ school_id: schoolId, name, code: code || null, type: type || 'Core' })
            .select()
            .single();

        if (error) throw error;

        if (assignedClasses.length > 0) {
            const mappings = assignedClasses.map(cls => ({
                school_id: schoolId,
                class: cls,
                subject_id: subject.id,
                subject_name: subject.name
            }));
            const { error: mapErr } = await supabase.from('class_subjects').insert(mappings);
            if (mapErr) throw mapErr;
        }

        res.status(201).json(subject);
    } catch (err) {
        console.error('[Subjects] Create error:', err);
        res.status(500).json({ error: 'Failed to create subject' });
    }
});

router.put('/:id', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        // school_id is ALWAYS from JWT for non-superadmin roles
        const schoolId = req.user.app_role === 'superadmin'
            ? (req.body.schoolId || req.user.schoolId)
            : req.user.schoolId;
        const { assignedClasses, ...updates } = req.body;
        // Never update school_id via PUT
        delete updates.schoolId;
        delete updates.school_id;

        let updateQuery = supabase.from('subjects').update(updates).eq('id', req.params.id);
        if (req.user.app_role !== 'superadmin') updateQuery = updateQuery.eq('school_id', schoolId);

        const { data: subject, error } = await updateQuery.select().single();
        if (error) throw error;

        if (Array.isArray(assignedClasses)) {
            await supabase.from('class_subjects').delete().eq('subject_id', req.params.id).eq('school_id', schoolId);
            if (assignedClasses.length > 0) {
                const mappings = assignedClasses.map(cls => ({
                    school_id: schoolId,
                    class: cls,
                    subject_id: subject.id,
                    subject_name: subject.name
                }));
                const { error: mapErr } = await supabase.from('class_subjects').insert(mappings);
                if (mapErr) throw mapErr;
            }
        }

        res.json(subject);
    } catch (err) {
        console.error('[Subjects] Update error:', err);
        res.status(500).json({ error: 'Failed to update subject' });
    }
});

router.delete('/:id', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        let query = supabase.from('subjects').delete().eq('id', req.params.id);
        if (req.user.app_role !== 'superadmin') query = query.eq('school_id', req.user.schoolId);

        const { error } = await query;
        if (error) throw error;
        res.json({ success: true });
    } catch (err) {
        console.error('[Subjects] Delete error:', err);
        res.status(500).json({ error: 'Failed to delete subject' });
    }
});

module.exports = router;
