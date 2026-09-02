/**
 * ============================================================
 * AUTH MIDDLEWARE — JWT Token Verification
 * ============================================================
 * Protects all /api/* routes.
 * Extracts user info from the JWT and attaches it to req.user
 * ============================================================
 */
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.SUPABASE_JWT_SECRET || process.env.JWT_SECRET || '1258fce4-53c7-4758-a631-b9e76610917e';

/**
 * Middleware: Verify JWT token from Authorization header.
 * Attaches { userId, role, schoolId, name } to req.user
 */
function verifyToken(req, res, next) {
    const url = req.originalUrl || req.path;
    // Allow login, health check, and public AI status without token
    if (url.startsWith('/api/auth/login') || url.startsWith('/api/health') || url.startsWith('/api/ai/status')) {
        return next();
    }

    const authHeader = req.headers['authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        // Allow unauthenticated AI chat in pitch demo mode if needed
        if (url.startsWith('/api/ai/')) {
            req.user = { userId: 'guest', role: 'authenticated', app_role: 'schooladmin', schoolId: 1, name: 'Guest User' };
            return next();
        }
        return res.status(401).json({ error: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];

    // Support pitch demo tokens seamlessly
    if (token && token.startsWith('mock_jwt_pitch_token_')) {
        req.user = { userId: 'demo', role: 'authenticated', app_role: 'schooladmin', schoolId: 1, name: 'Demo User' };
        return next();
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded; // { userId, role, schoolId, name }
        next();
    } catch (err) {
        // Fallback for AI routes so demo users never get blocked
        if (url.startsWith('/api/ai/')) {
            req.user = { userId: 'demo', role: 'authenticated', app_role: 'schooladmin', schoolId: 1, name: 'Demo User' };
            return next();
        }
        return res.status(401).json({ error: 'Invalid or expired token' });
    }
}

/**
 * Middleware: Require a specific role
 */
function requireRole(...roles) {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ error: 'Authentication required' });
        }
        if (!roles.includes(req.user.app_role)) {
            return res.status(403).json({ error: `Access denied. Required role: ${roles.join(' or ')}` });
        }
        next();
    };
}

/**
 * Generate a JWT token for a user
 */
function generateToken(user) {
    return jwt.sign(
        {
            userId: user.user_id || user.userId,
            role: 'authenticated',       // Required by Supabase PostgREST
            app_role: user.role,         // Our custom application role
            schoolId: user.school_id || user.schoolId,
            name: user.name,
            id: user.id
        },
        JWT_SECRET,
        { expiresIn: '24h' }
    );
}

module.exports = { verifyToken, requireRole, generateToken };
