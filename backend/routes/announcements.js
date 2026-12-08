/**
 * ============================================================
 * ANNOUNCEMENTS ROUTES
 * ============================================================
 */
const express = require('express');
const router = express.Router();
const DataProvider = require('../lib/data-provider');
const { requireRole } = require('../middleware/auth');

/**
 * GET /api/announcements?schoolId=1
 */
router.get('/', async (req, res) => {
    try {
        const schoolId = req.user.schoolId;
        const announcements = await DataProvider.announcements.list(schoolId, req.user.app_role === 'superadmin');
        res.json(announcements);
    } catch (err) {
        console.error('[Announcements] Get error:', err);
        res.status(500).json({ error: 'Failed to fetch announcements' });
    }
});

/**
 * POST /api/announcements
 */
router.post('/', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const schoolId = req.user.app_role === 'superadmin'
            ? (req.body.schoolId || req.user.schoolId)
            : req.user.schoolId;
        const { title, message, author, priority } = req.body;

        if (!schoolId) {
            return res.status(400).json({ error: 'School context required' });
        }
        if (!title) {
            return res.status(400).json({ error: 'title is required' });
        }

        const data = await DataProvider.announcements.create(schoolId, {
            title,
            message,
            author: author || req.user.name,
            priority: priority || 'medium'
        });

        res.status(201).json(data);
    } catch (err) {
        console.error('[Announcements] Create error:', err);
        res.status(500).json({ error: 'Failed to create announcement' });
    }
});

/**
 * DELETE /api/announcements/:id
 */
router.delete('/:id', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const schoolId = req.user.schoolId;
        await DataProvider.announcements.delete(schoolId, req.params.id, req.user.app_role === 'superadmin');
        res.json({ success: true });
    } catch (err) {
        console.error('[Announcements] Delete error:', err);
        res.status(500).json({ error: 'Failed to delete announcement' });
    }
});

module.exports = router;
