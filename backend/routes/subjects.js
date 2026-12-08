/**
 * ============================================================
 * SUBJECT ROUTES — Subject and Class-Subject Mapping Management
 * ============================================================
 */
const express = require('express');
const router = express.Router();
const DataProvider = require('../lib/data-provider');
const { requireRole } = require('../middleware/auth');

const defaultSubjects = [
    { id: 1, name: 'Mathematics', code: 'MATH', type: 'Core' },
    { id: 2, name: 'Science', code: 'SCI', type: 'Core' },
    { id: 3, name: 'English', code: 'ENG', type: 'Core' },
    { id: 4, name: 'Social Studies', code: 'SOC', type: 'Core' },
    { id: 5, name: 'Computer Science', code: 'CS', type: 'Elective' }
];

router.get('/', async (req, res) => {
    try {
        const schoolId = req.user.schoolId;
        const subjects = await DataProvider.subjects.list(schoolId, req.user.app_role === 'superadmin');

        if (!subjects || subjects.length === 0) return res.json(defaultSubjects);
        res.json(subjects);
    } catch (err) {
        console.warn('[Subjects] Fallback used:', err.message);
        res.json(defaultSubjects);
    }
});

router.get('/class-mapping', async (req, res) => {
    try {
        const schoolId = req.user.schoolId;
        const mapping = await DataProvider.subjects.getClassMapping(schoolId, req.user.app_role === 'superadmin');
        res.json(mapping);
    } catch (err) {
        console.error('[Subjects] Mapping error:', err);
        res.status(500).json({ error: 'Failed to fetch class subject mapping' });
    }
});

router.post('/', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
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

        const subject = await DataProvider.subjects.create(
            schoolId,
            { name, code: code || null, type: type || 'Core' },
            assignedClasses
        );

        res.status(201).json(subject);
    } catch (err) {
        console.error('[Subjects] Create error:', err);
        res.status(500).json({ error: 'Failed to create subject' });
    }
});

router.put('/:id', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const schoolId = req.user.app_role === 'superadmin'
            ? (req.body.schoolId || req.user.schoolId)
            : req.user.schoolId;
        const { assignedClasses, ...updates } = req.body;
        delete updates.schoolId;
        delete updates.school_id;

        const subject = await DataProvider.subjects.update(
            schoolId,
            req.params.id,
            updates,
            assignedClasses,
            req.user.app_role === 'superadmin'
        );

        res.json(subject);
    } catch (err) {
        console.error('[Subjects] Update error:', err);
        res.status(500).json({ error: 'Failed to update subject' });
    }
});

router.delete('/:id', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const schoolId = req.user.schoolId;
        await DataProvider.subjects.delete(schoolId, req.params.id, req.user.app_role === 'superadmin');
        res.json({ success: true });
    } catch (err) {
        console.error('[Subjects] Delete error:', err);
        res.status(500).json({ error: 'Failed to delete subject' });
    }
});

module.exports = router;
