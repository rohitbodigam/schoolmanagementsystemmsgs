/**
 * AUTH ROUTES — Login & Token Management
 */
const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const supabase = require('../lib/supabase');
const { generateToken } = require('../middleware/auth');
const rateLimit = require('express-rate-limit');

// Basic rate limiting: max 100 requests per 15 minutes per IP
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: { error: 'Too many login attempts. Please try again later.' }
});

/**
 * POST /api/auth/login
 * Body: { userId, password, role }
 * Returns: { token, user }
 */
router.post('/login', loginLimiter, async (req, res) => {
    try {
        const { userId, password, role } = req.body;

        if (!userId || !password || !role) {
            console.warn(`[Auth:Login] Missing credentials from IP: ${req.ip}`);
            return res.status(400).json({ error: 'userId, password, and role are required' });
        }

        // Hash the password (SHA-256) to match against stored hash
        const passwordHash = crypto.createHash('sha256').update(password).digest('hex');

        // Look up user in the database
        const { data: users, error } = await supabase
            .from('users')
            .select('*')
            .eq('user_id', userId)
            .eq('role', role)
            .limit(1);

        const user = (users && users.length > 0) ? users[0] : null;

        if (error) {
            console.error(`[Auth:Login] Supabase DB lookup error for user_id='${userId}':`, error.message || error);
            return res.status(401).json({ error: 'Invalid credentials or database connection failed' });
        }
        if (!user) {
            console.warn(`[Auth:Login] User '${userId}' with role '${role}' not found in database`);
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        // Verify password hash
        if (user.password_hash !== passwordHash) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        // Check if user is blocked
        if (user.status === 'blocked') {
            return res.status(403).json({ error: 'Account is blocked. Contact admin.' });
        }

        // Generate JWT token
        const token = generateToken(user);

        // Return token and user info (no password)
        const safeUser = {
            id: user.id,
            userId: user.user_id,
            name: user.name,
            role: user.role,
            email: user.email,
            phone: user.phone || null,
            schoolId: user.school_id || null,
            schoolName: user.school_name || null,
            subject: user.subject,
            class: user.class,
            status: user.status
        };

        console.info(`[Auth:Login] Success - User: ${userId}, Role: ${role}, IP: ${req.ip}`);
        res.json({ token, user: safeUser });

    } catch (err) {
        console.error(`[Auth:Login] Error for User: ${req.body.userId || 'unknown'} - ${err.message}`);
        res.status(500).json({ error: 'Login failed due to an internal server error' });
    }
});

/**
 * GET /api/auth/me
 * Returns the current user info from the JWT token
 */
router.get('/me', (req, res) => {
    if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
    }
    res.json({ user: req.user });
});

module.exports = router;
