/**
 * ============================================================
 * AUTH HELPERS — Centralized Authorization & Student Resolution
 * ============================================================
 */
const supabase = require('./supabase');
const DataProvider = require('./data-provider');

/**
 * Get school_id from req.user
 */
function getSchoolId(req) {
    return req.user ? req.user.schoolId : null;
}

/**
 * Resolve the exact student record for an authenticated student user.
 * Caches the resolved student in req.resolvedStudent.
 */
async function resolveStudent(req) {
    if (!req.user) return null;
    if (req.resolvedStudent) return req.resolvedStudent;

    if (req.user.app_role !== 'student') return null;

    const schoolId = Number(req.user.schoolId);
    const userId   = String(req.user.userId || '').trim();  // phone or user_id string
    const normPhone = userId.replace(/\D/g, '');

    // For Pilot Schools, resolve student from DataProvider (Google Sheets)
    if (DataProvider.isPilotSchool(schoolId)) {
        if (normPhone || userId) {
            const byPhone = await DataProvider.students.findByPhone(schoolId, normPhone || userId);
            if (byPhone) {
                req.resolvedStudent = byPhone;
                return byPhone;
            }
        }
        // Fallback by name
        if (req.user.name) {
            const allStudents = await DataProvider.students.list(schoolId);
            const byName = allStudents.find(s => s.name && s.name.toLowerCase() === req.user.name.toLowerCase());
            if (byName) {
                req.resolvedStudent = byName;
                return byName;
            }
        }
        console.warn(`[AuthHelpers] Could not resolve student for pilot school_id=${schoolId}, user_id='${userId}'`);
        return null;
    }

    // 1. Try matching phone in students table (phone = normPhone or phone = userId)
    if (normPhone || userId) {
        let query = supabase
            .from('students')
            .select('*')
            .eq('school_id', schoolId)
            .neq('status', 'inactive');

        if (normPhone) {
            query = query.or(`phone.eq.${normPhone},phone.eq.${userId}`);
        } else {
            query = query.eq('phone', userId);
        }

        const { data: byPhone, error } = await query.maybeSingle();

        if (!error && byPhone) {
            req.resolvedStudent = byPhone;
            return byPhone;
        }
    }

    // 2. Try matching user_id FK if column exists
    if (req.user.id) {
        try {
            const { data: byUserFk } = await supabase
                .from('students')
                .select('*')
                .eq('school_id', schoolId)
                .eq('user_id', req.user.id)
                .neq('status', 'inactive')
                .maybeSingle();

            if (byUserFk) {
                req.resolvedStudent = byUserFk;
                return byUserFk;
            }
        } catch(e) {}
    }

    // 3. Fallback: match by student name if JWT has name
    if (req.user.name) {
        const { data: byName } = await supabase
            .from('students')
            .select('*')
            .eq('school_id', schoolId)
            .ilike('name', req.user.name)
            .neq('status', 'inactive')
            .maybeSingle();

        if (byName) {
            req.resolvedStudent = byName;
            return byName;
        }
    }

    console.warn(`[AuthHelpers] Could not resolve student for user_id='${userId}', school_id=${schoolId}`);
    return null;
}

/**
 * Enforce that the requested studentId matches the authenticated student's ID.
 */
async function authorizeStudentAccess(req, requestedStudentId) {
    if (!req.user) return false;

    // Superadmin, Schooladmin, and Teachers can access students in their school
    if (['superadmin', 'schooladmin', 'teacher'].includes(req.user.app_role)) {
        return true;
    }

    // Student role can ONLY access their own record
    if (req.user.app_role === 'student') {
        const student = await resolveStudent(req);
        if (!student) return false;

        if (requestedStudentId === 'me' || requestedStudentId === undefined || requestedStudentId === null) {
            return true;
        }

        const sid = String(student.id);
        const reqSid = String(requestedStudentId);
        const sPhone = String(student.phone || '');

        return reqSid === sid || reqSid === sPhone || reqSid === String(req.user.userId);
    }

    return false;
}

module.exports = {
    getSchoolId,
    resolveStudent,
    authorizeStudentAccess
};
