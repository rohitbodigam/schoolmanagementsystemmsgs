/**
 * ============================================================
 * SERVER.JS — SchoolSync Backend API Server
 * ============================================================
 * Express server that:
 * 1. Serves the static frontend (HTML/CSS/JS)
 * 2. Provides secure REST API endpoints
 * 3. Hides Supabase credentials from the browser
 * 4. Handles JWT authentication
 * 5. Crash protection with global error handler
 * ============================================================
 */
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');

const { verifyToken } = require('./middleware/auth');

// ── Create Express App ────────────────────────────────────────
const app = express();
const PORT = process.env.PORT || 3000;

// ── Security Middleware ───────────────────────────────────────
app.use(helmet({
    contentSecurityPolicy: false,  // Allow inline scripts in our frontend
    crossOriginEmbedderPolicy: false
}));

app.use(cors({
    origin: process.env.FRONTEND_ORIGIN || '*',
    credentials: true
}));

// ── Body Parsing ──────────────────────────────────────────────
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// ── Request Logging ───────────────────────────────────────────
app.use(morgan('short'));

// ── Public Routes (NO auth required) ────────────────────────
app.use('/api/health', (req, res) => res.json({ status: 'ok', server: 'SchoolSync Backend', version: '1.0.0', timestamp: new Date().toISOString() }));
app.use('/api/auth',   require('./routes/auth'));

// ── JWT Auth Middleware (protects all routes below) ───────────
app.use('/api', verifyToken);

// ── Protected API Routes ──────────────────────────────────────
app.use('/api/schools',       require('./routes/schools'));
app.use('/api/students',      require('./routes/students'));
app.use('/api/teachers',      require('./routes/teachers'));
app.use('/api/fees',          require('./routes/fees'));
app.use('/api/attendance',    require('./routes/attendance'));
app.use('/api/marks',         require('./routes/marks'));
app.use('/api/announcements', require('./routes/announcements'));
app.use('/api/users',         require('./routes/users'));

// ── Serve Static Frontend ─────────────────────────────────────
// The frontend files are one directory up from backend/
const frontendPath = path.join(__dirname, '..');
app.use(express.static(frontendPath));

// SPA fallback — serve index.html for any non-API route
app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
        res.sendFile(path.join(frontendPath, 'index.html'));
    }
});

// ── 404 Handler for API routes ────────────────────────────────
app.use('/api/*', (req, res) => {
    res.status(404).json({ error: `API endpoint not found: ${req.method} ${req.originalUrl}` });
});

// ── Global Error Handler (Crash Protection) ───────────────────
app.use((err, req, res, next) => {
    console.error('━━━ SERVER ERROR ━━━');
    console.error('Path:', req.method, req.originalUrl);
    console.error('Error:', err.message);
    console.error('Stack:', err.stack);
    console.error('━━━━━━━━━━━━━━━━━━━');

    res.status(err.status || 500).json({
        error: 'Internal server error',
        message: process.env.NODE_ENV === 'production' ? 'Something went wrong' : err.message
    });
});

// ── Handle Uncaught Exceptions (Prevents server crash) ────────
process.on('uncaughtException', (err) => {
    console.error('⚠️  Uncaught Exception:', err.message);
    console.error(err.stack);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('⚠️  Unhandled Promise Rejection:', reason);
});

// ── Start Server ──────────────────────────────────────────────
app.listen(PORT, () => {
    console.log('');
    console.log('╔══════════════════════════════════════════════╗');
    console.log('║       🏫 SchoolSync Backend Server          ║');
    console.log('╠══════════════════════════════════════════════╣');
    console.log(`║  🌐 Server:   http://localhost:${PORT}          ║`);
    console.log(`║  📡 API:      http://localhost:${PORT}/api      ║`);
    console.log(`║  🔒 Mode:     ${process.env.NODE_ENV || 'development'}                  ║`);
    console.log('╚══════════════════════════════════════════════╝');
    console.log('');
});

module.exports = app;
