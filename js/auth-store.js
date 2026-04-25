/**
 * ============================================================
 * AUTH-STORE.JS - Credential Management Store
 * Now acts as a bridge: routes to DB (Supabase) when ready,
 * falls back to localStorage when DB not configured.
 * ============================================================
 */

const AuthStore = (function () {
    const KEY = 'schoolsync_credentials';

    // ── Default seed data (used when DB not ready) ──────────
    const SEED = {
        superadmin: [
            { userId: 'admin', password: 'Admin@123', name: 'Rajesh Kumar', role: 'superadmin', status: 'active', createdAt: '2024-01-01' }
        ],
        schooladmin: [
            { userId: 'sia_admin', password: 'School@123', name: 'Priya Sharma',  schoolId: 1, schoolName: 'Springfield International Academy', status: 'active',  createdAt: '2024-01-15' },
            { userId: 'ghs_admin', password: 'School@123', name: 'Aman Verma',    schoolId: 2, schoolName: 'Greenwood High School',             status: 'active',  createdAt: '2024-03-22' },
            { userId: 'sps_admin', password: 'School@123', name: 'Rekha Nair',    schoolId: 3, schoolName: 'Sunrise Public School',             status: 'active',  createdAt: '2024-02-10' },
            { userId: 'ha_admin',  password: 'School@123', name: 'Suresh Iyer',   schoolId: 4, schoolName: 'Heritage Academy',                  status: 'blocked', createdAt: '2024-05-18' },
            { userId: 'mes_admin', password: 'School@123', name: 'Kavita Joshi',  schoolId: 5, schoolName: 'Modern English School',             status: 'active',  createdAt: '2024-04-01' },
            { userId: 'ris_admin', password: 'School@123', name: 'Deepak Reddy',  schoolId: 6, schoolName: 'Royal International School',        status: 'active',  createdAt: '2024-01-28' }
        ],
        teacher: [
            { userId: 'amit.patel',   password: 'Teacher@123', name: 'Amit Patel',   schoolId: 1, schoolName: 'Springfield International Academy', subject: 'Mathematics',     status: 'active', createdAt: '2024-02-01' },
            { userId: 'sunita.das',   password: 'Teacher@123', name: 'Sunita Das',   schoolId: 1, schoolName: 'Springfield International Academy', subject: 'English',         status: 'active', createdAt: '2024-02-01' },
            { userId: 'rajesh.kumar', password: 'Teacher@123', name: 'Rajesh Kumar', schoolId: 1, schoolName: 'Springfield International Academy', subject: 'Science',         status: 'active', createdAt: '2024-02-01' },
            { userId: 'kavita.nair',  password: 'Teacher@123', name: 'Kavita Nair',  schoolId: 1, schoolName: 'Springfield International Academy', subject: 'Hindi',           status: 'active', createdAt: '2024-02-01' },
            { userId: 'vikram.shah',  password: 'Teacher@123', name: 'Vikram Shah',  schoolId: 1, schoolName: 'Springfield International Academy', subject: 'Social Studies',  status: 'active', createdAt: '2024-02-01' },
            { userId: 'deepa.menon',  password: 'Teacher@123', name: 'Deepa Menon',  schoolId: 1, schoolName: 'Springfield International Academy', subject: 'Computer Science',status: 'active', createdAt: '2024-02-01' }
        ],
        student: [
            { userId: 'ananya.singh', password: 'Student@123', name: 'Ananya Singh', schoolId: 1, schoolName: 'Springfield International Academy', class: '10-A', status: 'active', createdAt: '2024-06-01' },
            { userId: 'rohan.mehta',  password: 'Student@123', name: 'Rohan Mehta',  schoolId: 1, schoolName: 'Springfield International Academy', class: '10-A', status: 'active', createdAt: '2024-06-01' },
            { userId: 'priya.patel',  password: 'Student@123', name: 'Priya Patel',  schoolId: 1, schoolName: 'Springfield International Academy', class: '10-B', status: 'active', createdAt: '2024-06-01' },
            { userId: 'arjun.reddy',  password: 'Student@123', name: 'Arjun Reddy',  schoolId: 1, schoolName: 'Springfield International Academy', class: '10-B', status: 'active', createdAt: '2024-06-01' },
            { userId: 'sneha.gupta',  password: 'Student@123', name: 'Sneha Gupta',  schoolId: 1, schoolName: 'Springfield International Academy', class: '9-A',  status: 'active', createdAt: '2024-06-01' }
        ]
    };

    // ── localStorage helpers ─────────────────────────────────
    function load()    { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } }
    function save(db)  { localStorage.setItem(KEY, JSON.stringify(db)); }
    function getDB()   { return load() || JSON.parse(JSON.stringify(SEED)); }

    // ── Init ─────────────────────────────────────────────────
    function init() {
        if (!load()) save(JSON.parse(JSON.stringify(SEED)));
        // If DB is ready, also initialise Supabase seed (async, non-blocking)
        if (typeof DB !== 'undefined' && DB_READY) {
            DB.init().catch(console.error);
        }
    }

    // ── Validate (synchronous localStorage version) ──────────
    // Used as fallback inside DB.auth.login()
    function validate(userId, password, role) {
        const db   = getDB();
        const list = db[role] || [];
        const user = list.find(u =>
            u.userId.toLowerCase() === userId.trim().toLowerCase() &&
            u.password === password
        );
        if (!user) return null;
        if (user.status === 'blocked') return { blocked: true };
        return user;
    }

    // ── Async login (routes through DB layer) ────────────────
    async function loginAsync(userId, password, role) {
        if (typeof DB !== 'undefined') {
            return await DB.auth.login(userId, password, role);
        }
        return validate(userId, password, role);
    }

    // ── Generators ───────────────────────────────────────────
    function generateUserId(name, role, schoolCode) {
        const base = name.toLowerCase().replace(/\s+/g, '.');
        return role === 'schooladmin' ? `${schoolCode.toLowerCase()}_admin` : base;
    }
    function generatePassword(role) {
        return { schooladmin: 'School@123', teacher: 'Teacher@123', student: 'Student@123' }[role] || 'Pass@1234';
    }

    // ── CRUD (routes through DB layer, falls back to localStorage) ──
    async function addSchoolAdmin({ name, schoolId, schoolName, schoolCode }) {
        const userId   = generateUserId(name, 'schooladmin', schoolCode);
        const password = generatePassword('schooladmin');

        if (typeof DB !== 'undefined') {
            return await DB.auth.createUser({ userId, password, role: 'schooladmin', name, schoolId, schoolName });
        }
        // localStorage fallback
        const db = getDB();
        const exists  = db.schooladmin.find(u => u.userId === userId);
        const finalId = exists ? `${userId}_${schoolId}` : userId;
        const entry   = { userId: finalId, password, name, schoolId, schoolName, status: 'active', createdAt: new Date().toISOString().split('T')[0] };
        db.schooladmin.push(entry);
        save(db);
        return entry;
    }

    async function addTeacher({ name, email, subject, schoolId, schoolName }) {
        const userId   = generateUserId(name, 'teacher');
        const password = generatePassword('teacher');

        if (typeof DB !== 'undefined') {
            return await DB.auth.createUser({ userId, password, role: 'teacher', name, email, subject, schoolId, schoolName });
        }
        const db = getDB();
        const exists  = db.teacher.find(u => u.userId === userId);
        const finalId = exists ? `${userId}_${schoolId}` : userId;
        const entry   = { userId: finalId, password, name, email: email || '', subject: subject || '', schoolId, schoolName, status: 'active', createdAt: new Date().toISOString().split('T')[0] };
        db.teacher.push(entry);
        save(db);
        return entry;
    }

    async function addStudent({ name, cls, schoolId, schoolName }) {
        const userId   = generateUserId(name, 'student');
        const password = generatePassword('student');

        if (typeof DB !== 'undefined') {
            return await DB.auth.createUser({ userId, password, role: 'student', name, cls, schoolId, schoolName });
        }
        const db = getDB();
        const exists  = db.student.find(u => u.userId === userId);
        const finalId = exists ? `${userId}_${schoolId}` : userId;
        const entry   = { userId: finalId, password, name, class: cls || '', schoolId, schoolName, status: 'active', createdAt: new Date().toISOString().split('T')[0] };
        db.student.push(entry);
        save(db);
        return entry;
    }

    async function resetPassword(role, userId, newPassword) {
        if (typeof DB !== 'undefined') return await DB.auth.resetPassword(role, userId, newPassword);
        const db   = getDB();
        const user = (db[role] || []).find(u => u.userId === userId);
        if (!user) return false;
        user.password = newPassword;
        save(db);
        return true;
    }

    async function toggleStatus(role, userId) {
        if (typeof DB !== 'undefined') return await DB.auth.toggleStatus(role, userId);
        const db   = getDB();
        const user = (db[role] || []).find(u => u.userId === userId);
        if (!user) return false;
        user.status = user.status === 'active' ? 'blocked' : 'active';
        save(db);
        return user.status;
    }

    async function getCredentials(role, schoolId) {
        if (typeof DB !== 'undefined') return await DB.auth.getCredentials(role, schoolId);
        const db   = getDB();
        let list   = db[role] || [];
        if (schoolId != null) list = list.filter(u => u.schoolId === schoolId);
        return list;
    }

    async function updateSchoolAdmin(schoolId, updates) {
        if (typeof DB !== 'undefined' && DB_READY) {
            await supabase.from('users').update({
                ...(updates.schoolName && { school_name: updates.schoolName }),
                ...(updates.name       && { name: updates.name })
            }).eq('role', 'schooladmin');
            return;
        }
        const db   = getDB();
        const user = db.schooladmin.find(u => u.schoolId === schoolId);
        if (user) {
            if (updates.schoolName) user.schoolName = updates.schoolName;
            if (updates.name)       user.name       = updates.name;
            save(db);
        }
    }

    async function deleteSchoolCredentials(schoolId) {
        if (typeof DB !== 'undefined') return await DB.auth.deleteSchoolCredentials(schoolId);
        const db = getDB();
        db.schooladmin = db.schooladmin.filter(u => u.schoolId !== schoolId);
        db.teacher     = db.teacher.filter(u => u.schoolId !== schoolId);
        db.student     = db.student.filter(u => u.schoolId !== schoolId);
        save(db);
    }

    // ── Public API ───────────────────────────────────────────
    return {
        init, validate, loginAsync,
        addSchoolAdmin, addTeacher, addStudent,
        resetPassword, toggleStatus, getCredentials,
        updateSchoolAdmin, deleteSchoolCredentials,
        generateUserId, generatePassword
    };
})();
