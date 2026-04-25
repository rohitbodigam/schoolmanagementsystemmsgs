/**
 * ANNOUNCEMENTS ROUTES
 */
const express = require('express');
const router = express.Router();
const supabase = require('../lib/supabase');
const { requireRole } = require('../middleware/auth');

/**
 * GET /api/announcements?schoolId=1
 */
router.get('/', async (req, res) => {
    try {
        
        );
        }

        const { data, error } = await supabase
            .from('announcements')
            .select('*')
            
            .order('created_at', { ascending: false });

        if (error) throw error;

        const announcements = (data || []).map(a => ({
            id: a.id, title: a.title, message: a.message,
            author: a.author, priority: a.priority,
            date: a.created_at?.split('T')[0]
        }));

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
        
        const { title, message, author, priority } = req.body;

        if (!schoolId || !title) {
            return res.status(400).json({ error: 'schoolId and title are required' });
        }

        const { data, error } = await supabase
            .from('announcements')
            .insert({
                 title, message,
                author: author || req.user.name,
                priority: priority || 'medium'
            })
            .select()
            .single();

        if (error) throw error;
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
        const { error } = await supabase
            .from('announcements')
            .delete()
            .eq('id', req.params.id);

        if (error) throw error;
        res.json({ success: true });
    } catch (err) {
        console.error('[Announcements] Delete error:', err);
        res.status(500).json({ error: 'Failed to delete announcement' });
    }
});

module.exports = router;
