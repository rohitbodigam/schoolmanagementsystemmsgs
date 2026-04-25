/**
 * ============================================================
 * API.JS — Frontend API Client
 * ============================================================
 * All communication with the backend goes through this file.
 * Handles JWT tokens, error handling, and provides a clean API.
 * ============================================================
 */

const API = (function () {
    const TOKEN_KEY = 'schoolsync_token';

    // ── Token Management ──────────────────────────────────────
    function getToken() {
        return localStorage.getItem(TOKEN_KEY);
    }

    function setToken(token) {
        localStorage.setItem(TOKEN_KEY, token);
    }

    function clearToken() {
        localStorage.removeItem(TOKEN_KEY);
    }

    // ── Core Fetch Helper ─────────────────────────────────────
    async function request(method, path, body = null) {
        const opts = {
            method,
            headers: { 'Content-Type': 'application/json' }
        };

        const token = getToken();
        if (token) {
            opts.headers['Authorization'] = `Bearer ${token}`;
        }

        if (body && method !== 'GET') {
            opts.body = JSON.stringify(body);
        }

        try {
            const res = await fetch(`/api${path}`, opts);
            const data = await res.json();

            if (!res.ok) {
                console.error(`[API] ${method} ${path} → ${res.status}:`, data.error);
                return { error: data.error || 'Request failed', status: res.status };
            }

            return { data, status: res.status };
        } catch (err) {
            console.error(`[API] ${method} ${path} network error:`, err);
            return { error: 'Network error — is the server running?', status: 0 };
        }
    }

    // ── Convenience Methods ───────────────────────────────────
    const get    = (path) => request('GET', path);
    const post   = (path, body) => request('POST', path, body);
    const put    = (path, body) => request('PUT', path, body);
    const del    = (path) => request('DELETE', path);

    // ══════════════════════════════════════════════════════════
    //  AUTH
    // ══════════════════════════════════════════════════════════
    async function login(userId, password, role) {
        const result = await post('/auth/login', { userId, password, role });
        if (result.data && result.data.token) {
            setToken(result.data.token);
        }
        return result;
    }

    function logout() {
        clearToken();
        localStorage.removeItem('schoolsync_user');
        localStorage.removeItem('schoolsync_role');
        localStorage.removeItem('schoolsync_mock_data');
        window.location.href = 'index.html';
    }

    // ══════════════════════════════════════════════════════════
    //  SCHOOLS
    // ══════════════════════════════════════════════════════════
    const schools = {
        getAll:    () => get('/schools'),
        getById:   (id) => get(`/schools/${id}`),
        create:    (data) => post('/schools', data),
        update:    (id, data) => put(`/schools/${id}`, data),
        delete:    (id) => del(`/schools/${id}`)
    };

    // ══════════════════════════════════════════════════════════
    //  STUDENTS
    // ══════════════════════════════════════════════════════════
    const students = {
        getBySchool: (schoolId) => get(`/students?schoolId=${schoolId}`),
        getById:     (id) => get(`/students/${id}`),
        create:      (data) => post('/students', data),
        update:      (id, data) => put(`/students/${id}`, data),
        delete:      (id) => del(`/students/${id}`)
    };

    // ══════════════════════════════════════════════════════════
    //  TEACHERS
    // ══════════════════════════════════════════════════════════
    const teachers = {
        getBySchool: (schoolId) => get(`/teachers?schoolId=${schoolId}`),
        create:      (data) => post('/teachers', data),
        update:      (id, data) => put(`/teachers/${id}`, data),
        delete:      (id) => del(`/teachers/${id}`)
    };

    // ══════════════════════════════════════════════════════════
    //  FEES
    // ══════════════════════════════════════════════════════════
    const fees = {
        getBySchool: (schoolId) => get(`/fees?schoolId=${schoolId}`),
        create:      (data) => post('/fees', data),
        update:      (id, data) => put(`/fees/${id}`, data)
    };

    // ══════════════════════════════════════════════════════════
    //  ATTENDANCE
    // ══════════════════════════════════════════════════════════
    const attendance = {
        get:  (schoolId, date) => get(`/attendance?schoolId=${schoolId}&date=${date}`),
        save: (data) => post('/attendance', data)
    };

    // ══════════════════════════════════════════════════════════
    //  MARKS
    // ══════════════════════════════════════════════════════════
    const marks = {
        get:  (schoolId, examName) => get(`/marks?schoolId=${schoolId}${examName ? '&examName=' + examName : ''}`),
        save: (data) => post('/marks', data)
    };

    // ══════════════════════════════════════════════════════════
    //  ANNOUNCEMENTS
    // ══════════════════════════════════════════════════════════
    const announcements = {
        getBySchool: (schoolId) => get(`/announcements?schoolId=${schoolId}`),
        create:      (data) => post('/announcements', data),
        delete:      (id) => del(`/announcements/${id}`)
    };

    // ══════════════════════════════════════════════════════════
    //  USERS
    // ══════════════════════════════════════════════════════════
    const users = {
        getByRole:     (role, schoolId) => get(`/users?role=${role}${schoolId ? '&schoolId=' + schoolId : ''}`),
        create:        (data) => post('/users', data),
        toggleStatus:  (id) => put(`/users/${id}/toggle-status`),
        resetPassword: (id, newPassword) => put(`/users/${id}/reset-password`, { newPassword }),
        deleteBySchool:(schoolId) => del(`/users/school/${schoolId}`)
    };

    // ── Public API ────────────────────────────────────────────
    return {
        login, logout, getToken, setToken, clearToken,
        schools, students, teachers, fees,
        attendance, marks, announcements, users,
        // Raw request methods for custom calls
        get, post, put, del
    };
})();
