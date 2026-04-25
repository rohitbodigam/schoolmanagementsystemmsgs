/**
 * ============================================================
 * AUTH MIDDLEWARE — JWT Token Verification
 * ============================================================
 * Protects all /api/* routes.
 * Extracts user info from the JWT and attaches it to req.user
 * ============================================================
 */
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.SUPABASE_JWT_SECRET || process.env.JWT_SECRET || 'schoolsync-default-secret';

/**
 * Middleware: Verify JWT token from Authorization header.
 * Attaches { userId, role, schoolId, name } to req.user
 */
function verifyToken(req, res, next) {
    // Allow login and health check without token
    if (req.path === '/api/auth/login' || req.path === '/api/health') {
        return next();
    }

    const authHeader = req.headers['authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded; // { userId, role, schoolId, name, schoolName }
        next();
    } catch (err) {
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
        process.env.SUPABASE_JWT_SECRET || process.env.JWT_SECRET || 'schoolsync-default-secret',
        { expiresIn: '24h' }
    );
}

module.exports = { verifyToken, requireRole, generateToken };
