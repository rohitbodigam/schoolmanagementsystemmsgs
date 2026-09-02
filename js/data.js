/**
 * ============================================
 * DATA.JS — SECURITY HARDENED
 * All school data is fetched via authenticated
 * backend API calls (/api/*) after login.
 * No data is stored in frontend JavaScript.
 * ============================================
 *
 * The MockData object below is a safe empty shim.
 * It prevents ReferenceError crashes in page modules
 * that still reference MockData.*, while returning
 * empty arrays/objects so the UI renders with
 * "no data" states correctly.
 *
 * Real data is ONLY fetched after authentication
 * via API calls in each page's render function.
 */

// Safe read-only proxy: accessing any property returns []
// and deeply nested access also returns the proxy.
const _emptyProxy = new Proxy([], {
    get(target, prop) {
        if (prop === 'length') return 0;
        if (prop === Symbol.iterator) return [][Symbol.iterator].bind([]);
        if (prop === 'filter') return () => [];
        if (prop === 'find') return () => undefined;
        if (prop === 'map') return () => [];
        if (prop === 'sort') return () => _emptyProxy;
        if (prop === 'slice') return () => [];
        if (prop === 'reduce') return (fn, init) => init;
        if (prop === 'push') return () => 0;
        if (prop === 'includes') return () => false;
        if (typeof prop === 'string' && !isNaN(prop)) return undefined;
        return _emptyProxy;
    }
});

const MockData = new Proxy({}, {
    get(target, prop) {
        if (prop in target) return target[prop];
        // Return the empty proxy for any unknown key
        return _emptyProxy;
    }
});

// ---- Helper stubs -----------------------------------------------
// These previously read from MockData; they now return empty/safe values.
// All real data comes from API calls in the page modules.

function getMySchoolId() {
    const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
    return user.schoolId || null;
}

function getMyClasses() {
    if (Array.isArray(window._saClasses) && window._saClasses.length > 0) {
        return window._saClasses;
    }
    const students = getMyStudents();
    const derived = [...new Set(students.map(s => s.class).filter(Boolean))].sort();
    if (derived.length > 0) return derived;
    if (typeof DemoStore !== 'undefined' && DemoStore.classes) {
        return DemoStore.classes;
    }
    return ['Class 8-A', 'Class 9-A', 'Class 10-A', 'Class 10-B', 'Class 11-A', 'Class 12-A'];
}

function getMyStudents() {
    if (Array.isArray(window._saStudents) && window._saStudents.length > 0) {
        return window._saStudents;
    }
    if (typeof DemoStore !== 'undefined' && DemoStore.students) {
        return DemoStore.students;
    }
    return [];
}

function getMyTeachers() {
    if (Array.isArray(window._saTeachers) && window._saTeachers.length > 0) {
        return window._saTeachers;
    }
    if (typeof DemoStore !== 'undefined' && DemoStore.teachers) {
        return DemoStore.teachers;
    }
    return [];
}

function getMyFees() {
    if (Array.isArray(window._saFees) && window._saFees.length > 0) {
        return window._saFees;
    }
    if (typeof DemoStore !== 'undefined' && DemoStore.fees) {
        return DemoStore.fees;
    }
    return [];
}

function getMyFeePayments() {
    // fee_payments are fetched on demand via API — not cached in browser storage.
    return [];
}

/**
 * Proactively fetch students from API and cache them in window._saStudents
 * and window._saClasses so that synchronous helpers like getMyClasses()
 * work correctly across all pages — not just after visiting the dashboard.
 *
 * Called non-blocking after login/page-navigation so it never blocks rendering.
 * Safe to call multiple times — skips fetch if cache is already warm.
 */
let _studentCacheFetching = false;
async function _ensureStudentsCached(force = false) {
    // Skip if already warm and not forced
    if (!force && Array.isArray(window._saStudents) && window._saStudents.length > 0) {
        return;
    }
    // Prevent concurrent fetches
    if (_studentCacheFetching) return;
    _studentCacheFetching = true;

    try {
        const res = await API.students.getAll({ status: 'active' });
        const raw = Array.isArray(res) ? res : (res && res.data ? res.data : []);
        const students = raw.filter(s => s.status !== 'archived');

        window._saStudents = students;
        window._saClasses  = [...new Set(students.map(s => s.class).filter(Boolean))].sort();

        // Also sync into school-admin module cache if it exists in scope
        if (typeof _saStudents !== 'undefined') {
            // eslint-disable-next-line no-undef
            try { _saStudents = students; } catch(e) {}
        }
        if (typeof _saClasses !== 'undefined') {
            // eslint-disable-next-line no-undef
            try { _saClasses = window._saClasses; } catch(e) {}
        }
    } catch(e) {
        console.warn('[Data] _ensureStudentsCached failed:', e.message);
    } finally {
        _studentCacheFetching = false;
    }
}
