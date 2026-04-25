/**
 * ============================================================
 * DB.JS - Data Access Layer
 * Routes all data operations to Supabase (if DB_READY)
 * or falls back to AuthStore + MockData (localStorage).
 * ============================================================
 */

/* ── Utility: SHA-256 hash (browser native) ─────────────────── */
async function hashPassword(plain) {
    const encoder = new TextEncoder();
    const data = encoder.encode(plain);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/* ── Utility: Generate userId from name ─────────────────────── */
function generateUserId(name, role, schoolCode) {
    const base = name.toLowerCase().replace(/\s+/g, '.');
    return role === 'schooladmin' ? `${schoolCode.toLowerCase()}_admin` : base;
}

function makeUniqueId(base, existing) {
    if (!existing.includes(base)) return base;
    let i = 2;
    while (existing.includes(`${base}_${i}`)) i++;
    return `${base}_${i}`;
}

/* ═══════════════════════════════════════════════════════════════
   SUPABASE SEED — run once on first DB_READY load
   Seeds the default super admin + school admins into `users` table
═══════════════════════════════════════════════════════════════ */
async function initSeedUsers() {
    if (!DB_READY || !supabase) return;

    // Check if super admin already seeded
    const { data: existing } = await supabase
        .from('users')
        .select('id')
        .eq('role', 'superadmin')
        .limit(1);

    if (existing && existing.length > 0) return; // already seeded

    console.log('[SchoolSync] Seeding default users into Supabase...');

    const defaultSchoolAdmins = [
        { userId: 'sia_admin', password: 'School@123', name: 'Priya Sharma' },
        { userId: 'ghs_admin', password: 'School@123', name: 'Aman Verma',    schoolId: 2 },
        { userId: 'sps_admin', password: 'School@123', name: 'Rekha Nair',    schoolId: 3 },
        { userId: 'ha_admin',  password: 'School@123', name: 'Suresh Iyer',   schoolId: 4 },
        { userId: 'mes_admin', password: 'School@123', name: 'Kavita Joshi',  schoolId: 5 },
        { userId: 'ris_admin', password: 'School@123', name: 'Deepak Reddy',  schoolId: 6 },
    ];
    const defaultTeachers = [
        { userId: 'amit.patel',   password: 'Teacher@123', name: 'Amit Patel', subject: 'Mathematics' },
        { userId: 'sunita.das',   password: 'Teacher@123', name: 'Sunita Das', subject: 'English' },
        { userId: 'rajesh.kumar', password: 'Teacher@123', name: 'Rajesh Kumar', subject: 'Science' },
        { userId: 'kavita.nair',  password: 'Teacher@123', name: 'Kavita Nair', subject: 'Hindi' },
        { userId: 'vikram.shah',  password: 'Teacher@123', name: 'Vikram Shah', subject: 'Social Studies' },
        { userId: 'deepa.menon',  password: 'Teacher@123', name: 'Deepa Menon', subject: 'Computer Science' },
    ];
    const defaultStudents = [
        { userId: 'ananya.singh', password: 'Student@123', name: 'Ananya Singh', class: '10-A' },
        { userId: 'rohan.mehta',  password: 'Student@123', name: 'Rohan Mehta', class: '10-A' },
        { userId: 'priya.patel',  password: 'Student@123', name: 'Priya Patel', class: '10-B' },
        { userId: 'arjun.reddy',  password: 'Student@123', name: 'Arjun Reddy', class: '10-B' },
        { userId: 'sneha.gupta',  password: 'Student@123', name: 'Sneha Gupta', class: '9-A' },
    ];

    const insertRows = [];

    // Super admin
    insertRows.push({
        user_id: 'admin',
        password_hash: await hashPassword('Admin@123'),
        role: 'superadmin',
        name: 'Rajesh Kumar',
        status: 'active'
    });

    // School admins
    for (const u of defaultSchoolAdmins) {
        insertRows.push({
            user_id: u.userId,
            password_hash: await hashPassword(u.password),
            role: 'schooladmin',
            name: u.name,
            
            
            status: u.schoolId === 4 ? 'blocked' : 'active'
        });
    }

    // Teachers
    for (const u of defaultTeachers) {
        insertRows.push({
            user_id: u.userId,
            password_hash: await hashPassword(u.password),
            role: 'teacher',
            name: u.name,
            
            
            subject: u.subject,
            status: 'active'
        });
    }

    // Students
    for (const u of defaultStudents) {
        insertRows.push({
            user_id: u.userId,
            password_hash: await hashPassword(u.password),
            role: 'student',
            name: u.name,
            
            
            class: u.class,
            status: 'active'
        });
    }

    await supabase.from('users').insert(insertRows);
    console.log(`[SchoolSync] ✅ Seeded ${insertRows.length} default users.`);
}

/* ═══════════════════════════════════════════════════════════════
   DB OBJECT — public API
═══════════════════════════════════════════════════════════════ */
const DB = {

    /* ── init ──────────────────────────────────────────────── */
    async init() {
        if (DB_READY) {
            await initSeedUsers();
        }
    },

    /* ── syncMockDataWithDB ────────────────────────────────── */
    async syncMockDataWithDB() {
        if (!DB_READY || !supabase) return;
        try {
            console.log('[SchoolSync] Syncing MockData with live database...');
            const userStr = localStorage.getItem('schoolsync_user');
            if (!userStr) return;
            const user = JSON.parse(userStr);
            const role = user.role;
            

            if (role === 'superadmin') {
                const schools = await DB.schools.getAll();
                if (schools && schools.length > 0) MockData.schools = schools;
            } else if (true) {
                const students = await DB.students.getAll();
                if (students && students.length > 0) MockData.students = students;

                const teachers = await DB.teachers.getAll();
                if (teachers && teachers.length > 0) MockData.teachers = teachers;

                const fees = await DB.fees.getAll();
                if (fees && fees.length > 0) MockData.fees = fees;

                const feePayments = await DB.feePayments.getAll();
                if (feePayments && feePayments.length > 0) MockData.feePayments = feePayments;

                const announcements = await DB.announcements.getAll();
                if (announcements && announcements.length > 0) MockData.announcements = announcements;
            }
            console.log('[SchoolSync] Sync complete. Data bound to UI.');
        } catch (e) {
            console.error('[SchoolSync] Failed to sync mock data:', e);
        }
    },

    /* ──────────────────────────────────────────────────────── */
    /*  AUTH                                                    */
    /* ──────────────────────────────────────────────────────── */
    auth: {
        /**
         * Login: returns user object or null.
         * Falls back to AuthStore if DB not ready.
         */
        async login(userId, password, role) {
            if (!DB_READY || !supabase) {
                return AuthStore.validate(userId, password, role);
            }

            try {
                // Call Node.js Backend to securely generate JWT
                const res = await fetch('/api/auth/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ userId, password, role })
                });

                const data = await res.json();
                if (!res.ok) {
                    if (data.error === 'Account is blocked. Contact admin.') return { blocked: true };
                    return null;
                }

                // Inject JWT into Supabase client for Secure RLS
                if (data.token) {
                    localStorage.setItem('schoolsync_token', data.token);
                    // Safely re-initialize the client to ensure headers take effect
                    supabase = supabase.createClient(SUPABASE_URL, SUPABASE_ANON, {
                        global: { headers: { Authorization: `Bearer ${data.token}` } }
                    });
                }

                return data.user;
            } catch (err) {
                console.error('[DB] Backend Login error:', err);
                return null;
            }
        },

        /**
         * Create a new user account in Supabase (or AuthStore fallback).
         */
        async createUser({ userId, password, role, name, schoolId, schoolName, subject, cls, email }) {
            if (!DB_READY || !supabase) {
                // Fallback: delegate to AuthStore
                if (role === 'schooladmin') return AuthStore.addSchoolAdmin({ name, schoolId, schoolName, schoolCode: userId.replace('_admin','').toUpperCase() });
                if (role === 'teacher')     return AuthStore.addTeacher({ name, email });
                if (role === 'student')     return AuthStore.addStudent({ name, cls });
                return null;
            }

            const hash = await hashPassword(password);

            // Ensure userId is unique
            const { data: existing } = await supabase
                .from('users')
                .select('user_id')
                .ilike('user_id', `${userId}%`);
            const taken = (existing || []).map(u => u.user_id);
            const finalId = makeUniqueId(userId, taken);

            const row = {
                user_id:       finalId,
                password_hash: hash,
                role,
                name,
                email:         email || null,
                || null,
                school_name:   schoolName || null,
                subject:       subject || null,
                class:         cls || null,
                status:        'active'
            };

            const { data, error } = await supabase.from('users').insert([row]).select().single();
            if (error) { console.error('[DB] createUser error:', error); return null; }
            return { ...row, id: data.id, userId: finalId, password };
        },

        /**
         * Get all users for a role (optionally scoped to a school).
         */
        async getCredentials(role, schoolId) {
            if (!DB_READY || !supabase) {
                return AuthStore.getCredentials(role);
            }
            let q = supabase.from('users').select('*').eq('role', role).order('created_at');
            if (schoolId != null) q = q;
            const { data, error } = await q;
            if (error) return [];
            return (data || []).map(u => ({
                userId:     u.user_id,
                name:       u.name,
                role:       u.role,
                email:      u.email,
                
                schoolName: u.school_name,
                subject:    u.subject,
                class:      u.class,
                status:     u.status,
                createdAt:  u.created_at?.split('T')[0]
            }));
        },

        async toggleStatus(role, userId) {
            if (!DB_READY || !supabase) return AuthStore.toggleStatus(role, userId);
            const { data: cur } = await supabase.from('users').select('status').eq('user_id', userId).single();
            if (!cur) return null;
            const newStatus = cur.status === 'active' ? 'blocked' : 'active';
            await supabase.from('users').update({ status: newStatus }).eq('user_id', userId);
            return newStatus;
        },

        async resetPassword(role, userId, newPassword) {
            if (!DB_READY || !supabase) return AuthStore.resetPassword(role, userId, newPassword);
            const hash = await hashPassword(newPassword);
            const { error } = await supabase.from('users').update({ password_hash: hash }).eq('user_id', userId).eq('role', role);
            return !error;
        },

        async deleteSchoolCredentials(schoolId) {
            if (!DB_READY || !supabase) return AuthStore.deleteSchoolCredentials(schoolId);
            await supabase.from('users').delete().neq('role', 'superadmin');
        }
    },

    /* ──────────────────────────────────────────────────────── */
    /*  SCHOOLS                                                 */
    /* ──────────────────────────────────────────────────────── */
    schools: {
        async getAll(page = 0, limit = 100) {
            if (!DB_READY || !supabase) return MockData.schools;
            const { data, error } = await supabase.from('schools').select('*').range(page * limit, (page + 1) * limit - 1).order('created_at');
            if (error) return MockData.schools;
            return (data || []).map(s => ({
                id: s.id, name: s.name, code: s.code, city: s.city,
                plan: s.plan, status: s.status, revenue: s.revenue,
                joined: s.joined, students: 0, teachers: 0  // counts fetched separately if needed
            }));
        },

        async getById(id) {
            if (!DB_READY || !supabase) return MockData.schools.find(s => s.id === id);
            const { data } = await supabase.from('schools').select('*').eq('id', id).single();
            return data;
        },

        async create(schoolData) {
            if (!DB_READY || !supabase) {
                const newSchool = { ...schoolData, id: Date.now(), students: 0, teachers: 0 };
                MockData.schools.push(newSchool);
                persistMockData();
                return newSchool;
            }
            const { data, error } = await supabase.from('schools').insert([{
                name: schoolData.name, code: schoolData.code, city: schoolData.city,
                plan: schoolData.plan || 'Basic', status: 'active', revenue: 0
            }]).select().single();
            if (error) { console.error('[DB] schools.create:', error); return null; }
            return data;
        },

        async update(id, updates) {
            // Always update local MockData
            const s = MockData.schools.find(s => s.id === id);
            if (s) {
                Object.assign(s, updates);
                persistMockData();
            }
            // Also update Supabase if connected
            if (!DB_READY || !supabase) return s || true;
            const { data, error } = await supabase.from('schools').update(updates).eq('id', id).select().single();
            if (error) { console.error('[DB] schools.update:', error); return null; }
            return data;
        },

        async delete(id) {
            if (!DB_READY || !supabase) {
                MockData.schools = MockData.schools.filter(s => s.id !== id);
                persistMockData();
                return true;
            }
            const { error } = await supabase.from('schools').delete().eq('id', id);
            return !error;
        }
    },

    /* ──────────────────────────────────────────────────────── */
    /*  STUDENTS                                                */
    /* ──────────────────────────────────────────────────────── */
    students: {
        async getAll(page = 0, limit = 100) {
            if (!DB_READY || !supabase) return MockData.students;
            const { data, error } = await supabase.from('students').select('*').range(page * limit, (page + 1) * limit - 1).order('name');
            if (error) return [];
            return (data || []).map(s => ({
                id: s.id, name: s.name, email: s.email, class: s.class,
                roll: s.roll, gender: s.gender, phone: s.phone,
                guardian: s.guardian, guardianPhone: s.guardian_phone,
                status: s.status, dob: s.dob, bloodGroup: s.blood_group,
                admissionNo: s.admission_no, address: s.address,
                attendance: s.attendance_pct, avgMarks: s.avg_marks}));
        },

        async getById(id) {
            if (!DB_READY || !supabase) return MockData.students.find(s => s.id === id);
            const { data } = await supabase.from('students').select('*').eq('id', id).single();
            if (!data) return null;
            return {
                id: data.id, name: data.name, email: data.email, class: data.class,
                roll: data.roll, gender: data.gender, phone: data.phone,
                guardian: data.guardian, guardianPhone: data.guardian_phone,
                status: data.status, dob: data.dob, bloodGroup: data.blood_group,
                admissionNo: data.admission_no, address: data.address,
                attendance: data.attendance_pct, avgMarks: data.avg_marks,
                schoolId: data.school_id
            };
        },

        async create(studentData) {
            if (!DB_READY || !supabase) {
                const s = { ...studentData, id: Date.now() };
                MockData.students.push(s);
                persistMockData();
                return s;
            }
            const { data, error } = await supabase.from('students').insert([{
                school_id:      studentData.schoolId,
                name:           studentData.name,
                email:          studentData.email || null,
                class:          studentData.class || null,
                roll:           studentData.roll || null,
                gender:         studentData.gender || null,
                phone:          studentData.phone || null,
                guardian:       studentData.guardian || null,
                guardian_phone: studentData.guardianPhone || null,
                status:         'active',
                dob:            studentData.dob || null,
                blood_group:    studentData.bloodGroup || null,
                admission_no:   studentData.admissionNo || null,
                address:        studentData.address || null,
                avatar:         studentData.avatar || null
            }]).select().single();
            if (error) { console.error('[DB] students.create:', error); return null; }
            return { ...studentData, id: data.id };
        },

        async update(id, updates) {
            if (!DB_READY || !supabase) {
                const s = MockData.students.find(s => s.id === id);
                if (s) {
                    Object.assign(s, updates);
                    persistMockData();
                }
                return s;
            }
            const mapped = {};
            if (updates.name)         mapped.name = updates.name;
            if (updates.email)        mapped.email = updates.email;
            if (updates.class)        mapped.class = updates.class;
            if (updates.roll)         mapped.roll = updates.roll;
            if (updates.gender)       mapped.gender = updates.gender;
            if (updates.phone)        mapped.phone = updates.phone;
            if (updates.guardian)     mapped.guardian = updates.guardian;
            if (updates.guardianPhone) mapped.guardian_phone = updates.guardianPhone;
            if (updates.status)       mapped.status = updates.status;
            if (updates.dob)          mapped.dob = updates.dob;
            if (updates.bloodGroup)   mapped.blood_group = updates.bloodGroup;
            if (updates.admissionNo)  mapped.admission_no = updates.admissionNo;
            if (updates.address)      mapped.address = updates.address;
            if (updates.avatar)       mapped.avatar = updates.avatar;
            const { data, error } = await supabase.from('students').update(mapped).eq('id', id).select().single();
            if (error) { console.error('[DB] students.update:', error); return null; }
            return data;
        },

        async delete(id) {
            if (!DB_READY || !supabase) {
                MockData.students = MockData.students.filter(s => s.id !== id);
                persistMockData();
                return true;
            }
            const { error } = await supabase.from('students').delete().eq('id', id);
            return !error;
        }
    },

    /* ──────────────────────────────────────────────────────── */
    /*  TEACHERS                                                */
    /* ──────────────────────────────────────────────────────── */
    teachers: {
        async getAll(page = 0, limit = 100) {
            if (!DB_READY || !supabase) return MockData.teachers;
            const { data, error } = await supabase.from('teachers').select('*').range(page * limit, (page + 1) * limit - 1).order('name');
            if (error) return [];
            return (data || []).map(t => ({
                id: t.id, name: t.name, email: t.email, subject: t.subject,
                phone: t.phone, experience: t.experience,
                qualification: t.qualification, status: t.status,
                
                staffType: t.staff_type || 'teaching',
                department: t.department || t.subject,
                avatar: t.avatar,
                classes: t.classes || []
            }));
        },

        async create(teacherData) {
            if (!DB_READY || !supabase) {
                const t = { ...teacherData, id: Date.now() };
                MockData.teachers.push(t);
                persistMockData();
                return t;
            }
            const { data, error } = await supabase.from('teachers').insert([{
                school_id:     teacherData.schoolId,
                name:          teacherData.name,
                email:         teacherData.email || null,
                subject:       teacherData.subject || null,
                phone:         teacherData.phone || null,
                experience:    teacherData.experience || null,
                qualification: teacherData.qualification || null,
                status:        'active',
                avatar:        teacherData.avatar || null,
                staff_type:    teacherData.staffType || 'teaching',
                department:    teacherData.department || null,
                classes:       teacherData.classes || []
            }]).select().single();
            if (error) { console.error('[DB] teachers.create:', error); return null; }
            return { ...teacherData, id: data.id };
        },

        async update(id, updates) {
            if (!DB_READY || !supabase) {
                const t = MockData.teachers.find(t => t.id === id);
                if (t) {
                    Object.assign(t, updates);
                    persistMockData();
                }
                return t;
            }
            const { data, error } = await supabase.from('teachers').update(updates).eq('id', id).select().single();
            if (error) return null;
            return data;
        },

        async delete(id) {
            if (!DB_READY || !supabase) {
                MockData.teachers = MockData.teachers.filter(t => t.id !== id);
                return true;
            }
            const { error } = await supabase.from('teachers').delete().eq('id', id);
            return !error;
        }
    },

    /* ──────────────────────────────────────────────────────── */
    /*  ATTENDANCE                                              */
    /* ──────────────────────────────────────────────────────── */
    attendance: {
        async getByDate(date) {
            if (!DB_READY || !supabase) return MockData.attendance.records;
            const { data, error } = await supabase
                .from('attendance')
                .select('*, students(name, class)')
                
                .eq('date', date);
            if (error) return [];
            return (data || []).map(a => ({
                studentId: a.student_id,
                name:      a.students?.name || '',
                class:     a.students?.class || a.class || '',
                present:   a.present,
                date:      a.date
            }));
        },

        async save(date, records) {
            if (!DB_READY || !supabase) {
                MockData.attendance = { date, records };
                persistMockData();
                return true;
            }
            // Upsert all records for this date
            const rows = records.map(r => ({
                
                student_id: r.studentId,
                date:       date,
                present:    r.present,
                class:      r.class || ''
            }));
            const { error } = await supabase.from('attendance').upsert(rows, { onConflict: 'student_id,date' });
            return !error;
        }
    },

    /* ──────────────────────────────────────────────────────── */
    /*  MARKS                                                   */
    /* ──────────────────────────────────────────────────────── */
    marks: {
        async getAll(page = 0, limit = 100) {
            if (!DB_READY || !supabase) return MockData.marks;
            let q = supabase.from('marks').select('*, students(name)').range(page * limit, (page + 1) * limit - 1);
            if (examName) q = q.eq('exam_name', examName);
            const { data, error } = await q;
            if (error) return [];
            return (data || []).map(m => ({
                studentId:  m.student_id,
                studentName: m.students?.name || '',
                class:      m.class,
                exam:       m.exam_name,
                math:       m.math, english: m.english, science: m.science,
                hindi:      m.hindi, social: m.social, cs: m.cs,
                total:      m.total, percentage: m.percentage
            }));
        },

        async upsert(studentId, examName, marksObj) {
            if (!DB_READY || !supabase) {
                const m = MockData.marks.find(m => m.studentId === studentId && m.exam === examName);
                if (m) Object.assign(m, marksObj);
                else MockData.marks.push({ studentId, exam: examName, ...marksObj });
                persistMockData();
                return true;
            }
            const { error } = await supabase.from('marks').upsert({
                 student_id: studentId, exam_name: examName,
                ...marksObj
            }, { onConflict: 'student_id,exam_name' });
            if (error) { console.error('[DB] marks.upsert:', error); return false; }
            return true;
        }
    },

    /* ──────────────────────────────────────────────────────── */
    /*  FEES                                                    */
    /* ──────────────────────────────────────────────────────── */
    fees: {
        async getAll(page = 0, limit = 100) {
            if (!DB_READY || !supabase) return MockData.fees;
            const { data, error } = await supabase.from('fees').select('*').range(page * limit, (page + 1) * limit - 1).order('created_at');
            if (error) return [];
            return (data || []).map(f => ({
                id: f.id, studentId: f.student_id, studentName: f.student_name,
                class: f.class, totalFee: f.total_fee, paid: f.paid,
                due: f.due, status: f.status, date: f.date, receipt: f.receipt
            }));
        },

        async upsert(feeData) {
            if (!DB_READY || !supabase) {
                const f = MockData.fees.find(f => f.studentId === feeData.studentId);
                if (f) Object.assign(f, feeData);
                else {
                    feeData.id = Date.now();
                    MockData.fees.push(feeData);
                }
                persistMockData();
                return true;
            }

            // Build a clean date string in YYYY-MM-DD format (Supabase DATE type requirement)
            // feeData.date may be a locale string like "18/4/2026 8:44 PM" — extract date only
            let dateVal = null;
            if (feeData.date && feeData.date !== '-') {
                try {
                    const d = new Date(feeData.date);
                    if (!isNaN(d.getTime())) {
                        dateVal = d.toISOString().split('T')[0]; // "YYYY-MM-DD"
                    } else {
                        // Fallback: today's date
                        dateVal = new Date().toISOString().split('T')[0];
                    }
                } catch (_) {
                    dateVal = new Date().toISOString().split('T')[0];
                }
            }

            // If the row has a real id (number from DB), do a direct UPDATE by id.
            // This guarantees we update the existing record, not insert a duplicate.
            if (feeData.id && typeof feeData.id === 'number' && feeData.id < 2000000000) {
                const { error } = await supabase
                    .from('fees')
                    .update({
                        paid:         feeData.paid,
                        status:       feeData.status,
                        date:         dateVal,
                        receipt:      feeData.receipt || null})
                    .eq('id', feeData.id);
                if (error) {
                    console.error('[DB] fees.update error:', error);
                    return false;
                }
                return true;
            }

            // Fallback: upsert by student_id + school_id for new records
            const { error } = await supabase.from('fees').upsert({
                
                student_id:   feeData.studentId,
                student_name: feeData.studentName,
                class:        feeData.class,
                total_fee:    feeData.totalFee,
                paid:         feeData.paid,
                status:       feeData.status,
                date:         dateVal,
                receipt:      feeData.receipt || null
            }, { onConflict: 'student_id,school_id' });
            if (error) {
                console.error('[DB] fees.upsert error:', error);
                return false;
            }
            return true;
        }
    },

    /* ──────────────────────────────────────────────────────── */
    /*  FEE PAYMENTS                                            */
    /* ──────────────────────────────────────────────────────── */
    feePayments: {
        async getAll(page = 0, limit = 100) {
            if (!DB_READY || !supabase) return MockData.feePayments || [];
            const { data, error } = await supabase.from('fee_payments').select('*').range(page * limit, (page + 1) * limit - 1).order('created_at', { ascending: false });
            if (error) return [];
            return (data || []).map(p => ({
                id: p.id,  studentId: p.student_id, feeId: p.fee_id,
                amount: p.amount, paymentMethod: p.payment_method, date: p.date,
                receipt: p.receipt, remarks: p.remarks
            }));
        },

        async getByStudent(studentId) {
            if (!DB_READY || !supabase) {
                return (MockData.feePayments || []).filter(p => p.studentId === studentId);
            }
            const { data, error } = await supabase.from('fee_payments').select('*').eq('student_id', studentId).order('created_at', { ascending: false });
            if (error) return [];
            return (data || []).map(p => ({
                id: p.id,  studentId: p.student_id, feeId: p.fee_id,
                amount: p.amount, paymentMethod: p.payment_method, date: p.date,
                receipt: p.receipt, remarks: p.remarks
            }));
        },

        async create(paymentData) {
            if (!DB_READY || !supabase) {
                const p = { ...paymentData, id: Date.now() };
                if (!MockData.feePayments) MockData.feePayments = [];
                MockData.feePayments.push(p);
                persistMockData();
                return p;
            }
            
            let dateVal = null;
            if (paymentData.date && paymentData.date !== '-') {
                try {
                    const d = new Date(paymentData.date);
                    if (!isNaN(d.getTime())) {
                        dateVal = d.toISOString().split('T')[0];
                    } else {
                        dateVal = new Date().toISOString().split('T')[0];
                    }
                } catch (_) {
                    dateVal = new Date().toISOString().split('T')[0];
                }
            } else {
                dateVal = new Date().toISOString().split('T')[0];
            }

            const { data, error } = await supabase.from('fee_payments').insert([{
                
                student_id: paymentData.studentId,
                fee_id: paymentData.feeId,
                amount: paymentData.amount,
                payment_method: paymentData.paymentMethod || 'Cash',
                date: dateVal,
                receipt: paymentData.receipt || null,
                remarks: paymentData.remarks || null
            }]).select().single();
            if (error) {
                console.error('[DB] feePayments.create error:', error);
                if (error.code === 'PGRST205' || error.message.includes('find the table')) {
                    alert("Database Error: The 'fee_payments' table doesn't exist in Supabase yet. Please run the supabase-schema.sql script in your Supabase SQL Editor!");
                }
                return null;
            }
            return data;
        }
    },

    /* ──────────────────────────────────────────────────────── */
    /*  SUBJECTS                                                */
    /* ──────────────────────────────────────────────────────── */
    subjects: {
        async getAll(page = 0, limit = 100) {
            if (!DB_READY || !supabase) return MockData.subjects || [];
            const { data, error } = await supabase
                .from('subjects')
                .select('*')
                .range(page * limit, (page + 1) * limit - 1)
                .order('name');
            if (error) return [];
            return data.map(s => ({ id: s.id, name: s.name, code: s.code, type: s.type }));
        },

        async getClassMapping(schoolId) {
            if (!DB_READY || !supabase) return MockData.classSubjects || {};
            const { data, error } = await supabase
                .from('class_subjects')
                .select('*')
                ;
            if (error) return {};
            const mapping = {};
            data.forEach(r => {
                if (!mapping[r.class]) mapping[r.class] = [];
                mapping[r.class].push(r.subject_name);
            });
            return mapping;
        },

        async create(schoolId, subjectData, assignedClasses) {
            if (!DB_READY || !supabase) {
                const s = { ...subjectData, id: Date.now() };
                MockData.subjects.push(s);
                assignedClasses.forEach(cls => {
                    if (!MockData.classSubjects[cls]) MockData.classSubjects[cls] = [];
                    MockData.classSubjects[cls].push(s.name);
                });
                persistMockData();
                return s;
            }
            const { data, error } = await supabase.from('subjects').insert([{
                
                name:      subjectData.name,
                code:      subjectData.code,
                type:      subjectData.type || 'Core'
            }]).select().single();
            if (error) { console.error('[DB] subjects.create error:', error); return null; }

            // Insert class mappings
            if (assignedClasses && assignedClasses.length > 0) {
                const mappings = assignedClasses.map(cls => ({
                    
                    class: cls,
                    subject_id: data.id,
                    subject_name: data.name
                }));
                await supabase.from('class_subjects').insert(mappings);
            }
            return { ...subjectData, id: data.id };
        },

        async update(id, schoolId, updates, assignedClasses) {
            if (!DB_READY || !supabase) {
                const s = MockData.subjects.find(sub => sub.id === id);
                if (s) {
                    const oldName = s.name;
                    Object.assign(s, updates);
                    const newName = s.name;
                    // Update mappings
                    Object.keys(MockData.classSubjects).forEach(cls => {
                        MockData.classSubjects[cls] = MockData.classSubjects[cls].filter(n => n !== oldName);
                        if (assignedClasses.includes(cls)) MockData.classSubjects[cls].push(newName);
                    });
                    persistMockData();
                }
                return s;
            }
            
            // Update master record
            const { data, error } = await supabase.from('subjects').update(updates).eq('id', id).select().single();
            if (error) { console.error('[DB] subjects.update error:', error); return null; }

            // Clear old mappings
            await supabase.from('class_subjects').delete().match({ subject_id: id });
            
            // Re-insert new mappings
            if (assignedClasses && assignedClasses.length > 0) {
                const mappings = assignedClasses.map(cls => ({
                    
                    class: cls,
                    subject_id: id,
                    subject_name: data.name
                }));
                await supabase.from('class_subjects').insert(mappings);
            }
            return data;
        },

        async delete(id) {
            if (!DB_READY || !supabase) {
                const s = MockData.subjects.find(sub => sub.id === id);
                if (s) {
                    MockData.subjects = MockData.subjects.filter(sub => sub.id !== id);
                    Object.keys(MockData.classSubjects).forEach(cls => {
                        MockData.classSubjects[cls] = MockData.classSubjects[cls].filter(n => n !== s.name);
                    });
                    persistMockData();
                }
                return true;
            }
            // Deletes cascade to class_subjects via foreign key ON DELETE CASCADE
            const { error } = await supabase.from('subjects').delete().eq('id', id);
            return !error;
        }
    },

    /* ──────────────────────────────────────────────────────── */
    /*  ANNOUNCEMENTS                                           */
    /* ──────────────────────────────────────────────────────── */
    announcements: {
        async getAll() {
            if (!DB_READY || !supabase) return MockData.announcements;
            const { data, error } = await supabase
                .from('announcements')
                .select('*')
                
                .order('created_at', { ascending: false });
            if (error) return [];
            return (data || []).map(a => ({
                id: a.id, title: a.title, message: a.message,
                author: a.author, priority: a.priority,
                date: a.created_at?.split('T')[0]
            }));
        },

        async create(schoolId, announcementData) {
            if (!DB_READY || !supabase) {
                const a = { ...announcementData, id: Date.now() };
                MockData.announcements.unshift(a);
                persistMockData();
                return a;
            }
            const { data, error } = await supabase.from('announcements').insert([{
                
                title:     announcementData.title,
                message:   announcementData.message || '',
                author:    announcementData.author || 'School Admin',
                priority:  announcementData.priority || 'medium'
            }]).select().single();
            if (error) return null;
            return data;
        }
    }
};
