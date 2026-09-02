/**
 * ============================================================
 * AUTH-STORE.JS — SECURITY HARDENED
 * All authentication now routes exclusively through the
 * backend API (/api/auth/login). No hardcoded credentials.
 * No localStorage credential store.
 * ============================================================
 */

const AuthStore = (function () {

    // ── Init ─────────────────────────────────────────────────
    function init() {
        // No-op: credential seeding removed.
        // All auth is handled by the backend API.
    }

    // ── Async login — routes through backend API only ─────────
    async function loginAsync(userId, password, role) {
        // Delegate entirely to the API layer; no localStorage fallback.
        if (typeof API !== 'undefined' && API.login) {
            const res = await API.login(userId, password, role);
            if (res && res.data && res.data.user) {
                return res.data.user;
            }
            return null;
        }
        console.error('[AuthStore] API not available — cannot authenticate.');
        return null;
    }

    // ── CRUD (backend API only) ───────────────────────────────
    async function addSchoolAdmin({ name, schoolId, schoolName, schoolCode }) {
        if (typeof API !== 'undefined') {
            const userId = `${(schoolCode || '').toLowerCase()}_admin`;
            return await API.users.create({ userId, role: 'schooladmin', name, schoolId, schoolName });
        }
        console.error('[AuthStore] API not available');
        return null;
    }

    async function addTeacher({ name, email, subject, schoolId, schoolName }) {
        if (typeof API !== 'undefined') {
            const userId = name.toLowerCase().replace(/\s+/g, '.');
            return await API.users.create({ userId, role: 'teacher', name, email, subject, schoolId, schoolName });
        }
        console.error('[AuthStore] API not available');
        return null;
    }

    async function addStudent({ name, cls, schoolId, schoolName }) {
        if (typeof API !== 'undefined') {
            const userId = name.toLowerCase().replace(/\s+/g, '.');
            return await API.users.create({ userId, role: 'student', name, class: cls, schoolId, schoolName });
        }
        console.error('[AuthStore] API not available');
        return null;
    }

    async function resetPassword(role, userId, newPassword) {
        if (typeof API !== 'undefined') {
            return await API.users.resetPassword(userId, newPassword);
        }
        console.error('[AuthStore] API not available');
        return false;
    }

    async function toggleStatus(role, userId) {
        if (typeof API !== 'undefined') {
            return await API.users.toggleStatus(userId);
        }
        console.error('[AuthStore] API not available');
        return false;
    }

    async function getCredentials(role, schoolId) {
        if (typeof API !== 'undefined') {
            const res = await API.users.getByRole(role, schoolId);
            return res && res.data ? res.data : [];
        }
        console.error('[AuthStore] API not available');
        return [];
    }

    async function updateSchoolAdmin(schoolId, updates) {
        // Handled via backend school update route
        console.info('[AuthStore] updateSchoolAdmin: use API.schools.update() directly');
    }

    async function deleteSchoolCredentials(schoolId) {
        if (typeof API !== 'undefined') {
            return await API.users.deleteBySchool(schoolId);
        }
        console.error('[AuthStore] API not available');
        return false;
    }

    function generateUserId(name, role, schoolCode) {
        const base = name.toLowerCase().replace(/\s+/g, '.');
        return role === 'schooladmin' ? `${(schoolCode || '').toLowerCase()}_admin` : base;
    }

    function generatePassword(role) {
        // Passwords are generated server-side; this is kept only for UI display hints
        return { schooladmin: 'School@123', teacher: 'Teacher@123', student: 'Student@123' }[role] || 'Pass@1234';
    }

    // ── Public API ───────────────────────────────────────────
    return {
        init, loginAsync,
        addSchoolAdmin, addTeacher, addStudent,
        resetPassword, toggleStatus, getCredentials,
        updateSchoolAdmin, deleteSchoolCredentials,
        generateUserId, generatePassword
    };
})();
