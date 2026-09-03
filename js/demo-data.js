/**
 * ============================================================
 * DEMO-DATA.JS — Comprehensive Pitch Demo & Persistent Store
 * ============================================================
 * Provides rich, realistic data for pitch competitions,
 * demonstrations, and offline fallback scenarios.
 * Persists created students, teachers, classes, fees,
 * attendance records, and sent WhatsApp/SMS messages to localStorage.
 * ============================================================
 */

const DemoStore = (function () {
    const isDemoActive = () => {
        return localStorage.getItem('schoolsync_demo_mode') === 'true' ||
               sessionStorage.getItem('schoolsync_demo_mode') === 'true';
    };

    const setDemoActive = (active = true) => {
        if (active) {
            localStorage.setItem('schoolsync_demo_mode', 'true');
        } else {
            localStorage.removeItem('schoolsync_demo_mode');
        }
    };

    // ── LocalStorage Helpers ──────────────────────────────────
    const getStored = (key, fallback) => {
        try {
            const raw = localStorage.getItem('schoolsync_store_' + key);
            if (raw) return JSON.parse(raw);
        } catch(e) {}
        return fallback;
    };

    const saveStored = (key, val) => {
        try {
            localStorage.setItem('schoolsync_store_' + key, JSON.stringify(val));
        } catch(e) {}
    };

    // ── Pre-configured Demo Users ─────────────────────────────
    const users = {
        superadmin: {
            id: 'usr_sa_1',
            userId: 'admin',
            name: 'Alexander Vance',
            role: 'superadmin',
            email: 'alexander.vance@schoolsync.io',
            phone: '+1 (555) 019-2831',
            school: 'SchoolSync Global Network',
            schoolId: null,
            schoolName: 'SchoolSync Enterprise',
            avatar: 'A'
        },
        schooladmin: {
            id: 'usr_sia_1',
            userId: 'sia_admin',
            name: 'Dr. Robert Sterling',
            role: 'schooladmin',
            email: 'principal@stignatius.edu',
            phone: '+1 (555) 342-8819',
            school: 'St. Ignatius Academy',
            schoolId: 1,
            schoolName: 'St. Ignatius Academy',
            schoolCode: 'SIA',
            avatar: 'R'
        },
        teacher: {
            id: 'usr_tea_1',
            userId: 'sarah.j',
            name: 'Sarah Johnson',
            role: 'teacher',
            email: 'sarah.johnson@stignatius.edu',
            phone: '+1 (555) 489-1122',
            school: 'St. Ignatius Academy',
            schoolId: 1,
            schoolName: 'St. Ignatius Academy',
            subject: 'Mathematics & Physics',
            classes: ['Class 9-A', 'Class 10-A', 'Class 10-B', 'Class 12-A'],
            avatar: 'S'
        },
        student: {
            id: 'usr_stu_1',
            userId: 'alex.r',
            name: 'Alex Rivera',
            role: 'student',
            email: 'alex.rivera@stignatius.edu',
            phone: '+1 (555) 782-9901',
            school: 'St. Ignatius Academy',
            schoolId: 1,
            schoolName: 'St. Ignatius Academy',
            class: 'Class 10-A',
            roll: '101',
            avatar: 'A'
        }
    };

    // ── Initial Seed Data ─────────────────────────────────────
    const initialSchools = [
        { id: 1, name: 'St. Ignatius Academy', code: 'SIA', status: 'active', plan: 'Enterprise Tier', students: 1248, teachers: 64, revenue: 184200, location: 'New York, NY', email: 'contact@stignatius.edu', phone: '+1 (212) 555-0144', created_at: '2024-01-15' },
        { id: 2, name: 'Greenwood International School', code: 'GIS', status: 'active', plan: 'Pro Tier', students: 890, teachers: 48, revenue: 125000, location: 'Austin, TX', email: 'info@greenwood.edu', phone: '+1 (512) 555-0182', created_at: '2024-03-10' },
        { id: 3, name: 'Oakridge STEM Academy', code: 'OSA', status: 'active', plan: 'Pro Tier', students: 620, teachers: 36, revenue: 94000, location: 'Seattle, WA', email: 'admissions@oakridge.edu', phone: '+1 (206) 555-0199', created_at: '2024-06-01' }
    ];

    const initialStudents = [
        { id: 101, name: 'Alex Rivera', roll: '101', class: 'Class 10-A', gender: 'Male', email: 'alex.rivera@stignatius.edu', phone: '+919876543211', parentName: 'Marcus Rivera', guardian: 'Marcus Rivera', guardianPhone: '+919876543212', attendance: 96, attendance_pct: 96, avgMarks: 93, feeStatus: 'Paid', schoolId: 1, status: 'active' },
        { id: 102, name: 'Sophia Chen', roll: '102', class: 'Class 10-A', gender: 'Female', email: 'sophia.chen@stignatius.edu', phone: '+919876543213', parentName: 'David Chen', guardian: 'David Chen', guardianPhone: '+919876543214', attendance: 98, attendance_pct: 98, avgMarks: 97, feeStatus: 'Paid', schoolId: 1, status: 'active' },
        { id: 103, name: 'Liam Patel', roll: '103', class: 'Class 10-A', gender: 'Male', email: 'liam.patel@stignatius.edu', phone: '+919876543215', parentName: 'Raj Patel', guardian: 'Raj Patel', guardianPhone: '+919876543216', attendance: 92, attendance_pct: 92, avgMarks: 82, feeStatus: 'Partial', schoolId: 1, status: 'active' },
        { id: 104, name: 'Emma Watson', roll: '104', class: 'Class 10-A', gender: 'Female', email: 'emma.watson@stignatius.edu', phone: '+919876543217', parentName: 'James Watson', guardian: 'James Watson', guardianPhone: '+919876543218', attendance: 94, attendance_pct: 94, avgMarks: 90, feeStatus: 'Paid', schoolId: 1, status: 'active' },
        { id: 105, name: 'Noah Miller', roll: '105', class: 'Class 10-B', gender: 'Male', email: 'noah.miller@stignatius.edu', phone: '+919876543219', parentName: 'Thomas Miller', guardian: 'Thomas Miller', guardianPhone: '+919876543220', attendance: 91, attendance_pct: 91, avgMarks: 76, feeStatus: 'Due', schoolId: 1, status: 'active' },
        { id: 106, name: 'Olivia Taylor', roll: '106', class: 'Class 10-B', gender: 'Female', email: 'olivia.taylor@stignatius.edu', phone: '+919876543221', parentName: 'Robert Taylor', guardian: 'Robert Taylor', guardianPhone: '+919876543222', attendance: 97, attendance_pct: 97, avgMarks: 88, feeStatus: 'Paid', schoolId: 1, status: 'active' },
        { id: 107, name: 'Ethan Davis', roll: '107', class: 'Class 9-A', gender: 'Male', email: 'ethan.davis@stignatius.edu', phone: '+919876543223', parentName: 'William Davis', guardian: 'William Davis', guardianPhone: '+919876543224', attendance: 95, attendance_pct: 95, avgMarks: 92, feeStatus: 'Paid', schoolId: 1, status: 'active' },
        { id: 108, name: 'Ava Martinez', roll: '108', class: 'Class 9-A', gender: 'Female', email: 'ava.martinez@stignatius.edu', phone: '+919876543225', parentName: 'Carlos Martinez', guardian: 'Carlos Martinez', guardianPhone: '+919876543226', attendance: 93, attendance_pct: 93, avgMarks: 89, feeStatus: 'Paid', schoolId: 1, status: 'active' },
        { id: 109, name: 'Lucas Garcia', roll: '109', class: 'Class 11-A', gender: 'Male', email: 'lucas.garcia@stignatius.edu', phone: '+919876543227', parentName: 'Elena Garcia', guardian: 'Elena Garcia', guardianPhone: '+919876543228', attendance: 89, attendance_pct: 89, avgMarks: 78, feeStatus: 'Due', schoolId: 1, status: 'active' },
        { id: 110, name: 'Mia Robinson', roll: '110', class: 'Class 12-A', gender: 'Female', email: 'mia.robinson@stignatius.edu', phone: '+919876543229', parentName: 'George Robinson', guardian: 'George Robinson', guardianPhone: '+919876543230', attendance: 99, attendance_pct: 99, avgMarks: 95, feeStatus: 'Paid', schoolId: 1, status: 'active' }
    ];

    const initialTeachers = [
        { id: 1, name: 'Sarah Johnson', email: 'sarah.johnson@stignatius.edu', phone: '+919876543201', subject: 'Mathematics', qualification: 'M.Sc. Mathematics', classes: ['Class 9-A', 'Class 10-A', 'Class 12-A'], status: 'active', schoolId: 1 },
        { id: 2, name: 'Michael Sterling', email: 'michael.sterling@stignatius.edu', phone: '+919876543202', subject: 'Physics', qualification: 'Ph.D. Applied Physics', classes: ['Class 10-A', 'Class 11-A', 'Class 12-A'], status: 'active', schoolId: 1 },
        { id: 3, name: 'Elena Rostova', email: 'elena.rostova@stignatius.edu', phone: '+919876543203', subject: 'Computer Science', qualification: 'M.S. Computer Engineering', classes: ['Class 9-A', 'Class 10-A', 'Class 10-B', 'Class 11-A'], status: 'active', schoolId: 1 },
        { id: 4, name: 'David Reynolds', email: 'david.reynolds@stignatius.edu', phone: '+919876543204', subject: 'English Literature', qualification: 'M.A. English', classes: ['Class 8-A', 'Class 9-A', 'Class 10-A'], status: 'active', schoolId: 1 },
        { id: 5, name: 'Dr. Anita Sharma', email: 'anita.sharma@stignatius.edu', phone: '+919876543205', subject: 'Chemistry', qualification: 'Ph.D. Organic Chemistry', classes: ['Class 10-A', 'Class 11-A', 'Class 12-A'], status: 'active', schoolId: 1 },
        { id: 6, name: 'Carlos Mendez', email: 'carlos.mendez@stignatius.edu', phone: '+919876543206', subject: 'Biology', qualification: 'M.Sc. Life Sciences', classes: ['Class 9-A', 'Class 10-B', 'Class 11-A'], status: 'active', schoolId: 1 }
    ];

    const initialClasses = ['Class 8-A', 'Class 9-A', 'Class 10-A', 'Class 10-B', 'Class 11-A', 'Class 12-A'];

    const initialFees = [
        { id: 1, studentId: 101, student_id: 101, studentName: 'Alex Rivera', student_name: 'Alex Rivera', class: 'Class 10-A', totalFee: 45000, total_fee: 45000, paid: 45000, due: 0, status: 'paid', lastPaymentDate: '2026-08-10', schoolId: 1 },
        { id: 2, studentId: 102, student_id: 102, studentName: 'Sophia Chen', student_name: 'Sophia Chen', class: 'Class 10-A', totalFee: 45000, total_fee: 45000, paid: 45000, due: 0, status: 'paid', lastPaymentDate: '2026-08-12', schoolId: 1 },
        { id: 3, studentId: 103, student_id: 103, studentName: 'Liam Patel', student_name: 'Liam Patel', class: 'Class 10-A', totalFee: 45000, total_fee: 45000, paid: 25000, due: 20000, status: 'partial', lastPaymentDate: '2026-08-05', schoolId: 1 },
        { id: 4, studentId: 104, student_id: 104, studentName: 'Emma Watson', student_name: 'Emma Watson', class: 'Class 10-A', totalFee: 45000, total_fee: 45000, paid: 45000, due: 0, status: 'paid', lastPaymentDate: '2026-08-14', schoolId: 1 },
        { id: 5, studentId: 105, student_id: 105, studentName: 'Noah Miller', student_name: 'Noah Miller', class: 'Class 10-B', totalFee: 45000, total_fee: 45000, paid: 0, due: 45000, status: 'due', lastPaymentDate: null, schoolId: 1 },
        { id: 6, studentId: 106, student_id: 106, studentName: 'Olivia Taylor', student_name: 'Olivia Taylor', class: 'Class 10-B', totalFee: 45000, total_fee: 45000, paid: 45000, due: 0, status: 'paid', lastPaymentDate: '2026-08-15', schoolId: 1 },
        { id: 7, studentId: 109, student_id: 109, studentName: 'Lucas Garcia', student_name: 'Lucas Garcia', class: 'Class 11-A', totalFee: 50000, total_fee: 50000, paid: 15000, due: 35000, status: 'partial', lastPaymentDate: '2026-08-02', schoolId: 1 }
    ];

    const initialAnnouncements = [
        { id: 1, title: 'Annual Science & Technology Fair 2026', content: 'Submissions for the Annual STEM Expo are now open for Classes 8 through 12. Cash prizes and regional exhibition slots available.', date: '2026-09-01', author: 'Dr. Robert Sterling', badge: 'Event', schoolId: 1 },
        { id: 2, title: 'Term 1 Parent-Teacher Conference', content: 'Parent-Teacher meetings are scheduled for this Saturday from 9:00 AM to 2:00 PM. Book your 15-minute slot in the student portal.', date: '2026-08-28', author: 'Academic Office', badge: 'Important', schoolId: 1 },
        { id: 3, title: 'Smart WhatsApp Alerts Now Active', content: 'Real-time attendance notifications, exam marksheets, and fee receipts are now delivered directly to parents via automated WhatsApp.', date: '2026-08-25', author: 'IT Department', badge: 'Update', schoolId: 1 }
    ];

    const initialEvents = [
        { id: 1, title: 'Annual Sports Meet 2026', description: 'Inter-house athletic competitions & medal ceremony', event_type: 'sports', startDate: '2026-09-15', endDate: '2026-09-16', start_date: '2026-09-15', end_date: '2026-09-16', color: '#10B981' },
        { id: 2, title: 'Term 1 Mid-Term Examination', description: 'Mandatory exams for Classes 8 through 12', event_type: 'exam', startDate: '2026-09-22', endDate: '2026-09-29', start_date: '2026-09-22', end_date: '2026-09-29', color: '#EF4444' },
        { id: 3, title: 'Robotics & STEM Exhibition', description: 'Student innovation showcase with live demos', event_type: 'cultural', startDate: '2026-10-05', endDate: '2026-10-05', start_date: '2026-10-05', end_date: '2026-10-05', color: '#6366F1' },
        { id: 4, title: 'Parent-Teacher Meeting', description: 'Term 1 progress card review & mentoring', event_type: 'meeting', startDate: '2026-10-12', endDate: '2026-10-12', start_date: '2026-10-12', end_date: '2026-10-12', color: '#F59E0B' }
    ];

    const initialMessageHistory = [
        { id: 1, recipient: '+919876543212', recipient_phone: '+919876543212', recipient_name: 'Marcus Rivera (Alex Rivera)', channel: 'whatsapp', message: 'Fee payment receipt for ₹45,000 confirmed for Alex Rivera.', status: 'delivered', provider_message_id: 'WAS_MSG_A101', created_at: '2026-08-30 10:14' },
        { id: 2, recipient: '+919876543214', recipient_phone: '+919876543214', recipient_name: 'David Chen (Sophia Chen)', channel: 'whatsapp', message: 'Term 1 Mid-Term marksheet published for Sophia Chen.', status: 'delivered', provider_message_id: 'WAS_MSG_A102', created_at: '2026-08-29 15:30' },
        { id: 3, recipient: '+919876543220', recipient_phone: '+919876543220', recipient_name: 'Thomas Miller (Noah Miller)', channel: 'whatsapp', message: 'Term 1 fee reminder for Noah Miller (Class 10-B).', status: 'delivered', provider_message_id: 'WAS_MSG_A103', created_at: '2026-08-28 09:00' },
        { id: 4, recipient: '+919876543228', recipient_phone: '+919876543228', recipient_name: 'Elena Garcia (Lucas Garcia)', channel: 'sms', message: 'Parent-Teacher conference scheduled for this Saturday.', status: 'delivered', provider_message_id: 'SMS_MSG_A104', created_at: '2026-08-27 11:20' }
    ];

    // ── Persistent Data Stores ────────────────────────────────
    let students       = getStored('students', initialStudents);
    let teachers       = getStored('teachers', initialTeachers);
    let classes        = getStored('classes', initialClasses);
    let fees           = getStored('fees', initialFees);
    let announcements  = getStored('announcements', initialAnnouncements);
    let events         = getStored('events', initialEvents);
    let messageHistory = getStored('messageHistory', initialMessageHistory);
    let attendanceMap  = getStored('attendanceMap', {}); // { "YYYY-MM-DD": [ { studentId, present, class, name } ] }
    let schools        = initialSchools;

    // ── Student CRUD ──────────────────────────────────────────
    const getStudents = () => students;
    const addStudent = (s) => {
        const newId = s.id || (Date.now() % 100000);
        const studentObj = {
            id: newId,
            name: s.name,
            class: s.class || 'Class 10-A',
            roll: s.roll || String(students.length + 101),
            gender: s.gender || 'Male',
            email: s.email || (s.name.toLowerCase().replace(/\s+/g, '.') + '@stignatius.edu'),
            phone: s.phone || '',
            guardian: s.guardian || s.parentName || 'Parent',
            guardianPhone: s.guardianPhone || s.phone || '',
            parentName: s.guardian || s.parentName || 'Parent',
            parentPhone: s.guardianPhone || s.phone || '',
            dob: s.dob || null,
            bloodGroup: s.bloodGroup || 'O+',
            address: s.address || '',
            avatar: s.avatar || '',
            attendance: 100,
            attendance_pct: 100,
            avgMarks: 88,
            avg_marks: 88,
            feeStatus: 'Due',
            schoolId: 1,
            status: 'active'
        };
        students = [studentObj, ...students];
        saveStored('students', students);

        // Also add a fee record for the student
        const feeObj = {
            id: newId,
            studentId: newId,
            student_id: newId,
            studentName: studentObj.name,
            student_name: studentObj.name,
            class: studentObj.class,
            totalFee: 45000,
            total_fee: 45000,
            paid: 0,
            due: 45000,
            status: 'due',
            lastPaymentDate: null,
            schoolId: 1
        };
        fees = [feeObj, ...fees];
        saveStored('fees', fees);

        // Sync globally
        if (typeof window !== 'undefined') {
            window._saStudents = students;
            window._saFees = fees;
        }

        return studentObj;
    };

    const updateStudent = (id, data) => {
        students = students.map(s => s.id == id ? { ...s, ...data } : s);
        saveStored('students', students);
        if (typeof window !== 'undefined') window._saStudents = students;
        return students.find(s => s.id == id);
    };

    const deleteStudent = (id) => {
        students = students.filter(s => s.id != id);
        saveStored('students', students);
        if (typeof window !== 'undefined') window._saStudents = students;
    };

    // ── Teacher CRUD ──────────────────────────────────────────
    const getTeachers = () => teachers;
    const addTeacher = (t) => {
        const newId = t.id || (Date.now() % 100000);
        const teacherObj = {
            id: newId,
            name: t.name,
            email: t.email || (t.name.toLowerCase().replace(/\s+/g, '.') + '@stignatius.edu'),
            phone: t.phone || '',
            subject: t.subject || 'General Education',
            qualification: t.qualification || 'M.Ed',
            classes: t.classes || ['Class 10-A'],
            status: 'active',
            schoolId: 1
        };
        teachers = [teacherObj, ...teachers];
        saveStored('teachers', teachers);
        if (typeof window !== 'undefined') window._saTeachers = teachers;
        return teacherObj;
    };

    // ── Classes ───────────────────────────────────────────────
    const getClasses = () => classes;
    const addClass = (clsName) => {
        if (clsName && !classes.includes(clsName)) {
            classes = [...classes, clsName].sort();
            saveStored('classes', classes);
            if (typeof window !== 'undefined') window._saClasses = classes;
        }
        return classes;
    };

    // ── Announcements & Events ────────────────────────────────
    const getAnnouncements = () => announcements;
    const addAnnouncement = (a) => {
        const newAnn = {
            id: Date.now(),
            title: a.title || 'School Notice',
            content: a.content || a.notes || '',
            date: new Date().toISOString().split('T')[0],
            author: a.author || 'Administrative Desk',
            badge: a.badge || 'Notice',
            schoolId: 1
        };
        announcements = [newAnn, ...announcements];
        saveStored('announcements', announcements);
        return newAnn;
    };

    const getEvents = () => events;
    const addEvent = (ev) => {
        const newEv = {
            id: Date.now(),
            title: ev.title || 'School Event',
            description: ev.description || '',
            event_type: ev.event_type || 'general',
            startDate: ev.startDate || ev.start_date || new Date().toISOString().split('T')[0],
            endDate: ev.endDate || ev.end_date || new Date().toISOString().split('T')[0],
            color: ev.color || '#3B82F6'
        };
        events = [newEv, ...events];
        saveStored('events', events);
        return newEv;
    };

    // ── Attendance Engine ─────────────────────────────────────
    const getAttendance = (date) => {
        const d = date || new Date().toISOString().split('T')[0];
        const saved = attendanceMap[d];

        // Merge saved state with ALL current students so newly added students are present
        const result = students.map(s => {
            const match = saved ? saved.find(r => r.studentId == s.id || r.student_id == s.id) : null;
            return {
                id: s.id,
                studentId: s.id,
                student_id: s.id,
                name: s.name,
                class: s.class,
                date: d,
                present: match ? Boolean(match.present) : (s.id !== 105 && s.id !== 109),
                status: match ? (match.present ? 'present' : 'absent') : ((s.id === 105 || s.id === 109) ? 'absent' : 'present')
            };
        });
        return result;
    };

    const saveAttendance = (date, records) => {
        const d = date || new Date().toISOString().split('T')[0];
        attendanceMap[d] = records.map(r => ({
            studentId: r.studentId,
            student_id: r.studentId,
            class: r.class,
            present: Boolean(r.present)
        }));
        saveStored('attendanceMap', attendanceMap);

        // Update overall attendance percentage for each student
        students = students.map(s => {
            const rec = records.find(r => r.studentId == s.id);
            if (rec) {
                const currentPct = s.attendance || s.attendance_pct || 95;
                const newPct = rec.present ? Math.min(100, Math.max(90, currentPct + 1)) : Math.max(50, currentPct - 4);
                return { ...s, attendance: newPct, attendance_pct: newPct };
            }
            return s;
        });
        saveStored('students', students);
        if (typeof window !== 'undefined') window._saStudents = students;

        return { success: true, count: records.length, date: d };
    };

    // ── Messaging & WhatsApp Engine ───────────────────────────
    const getMessagesHistory = () => messageHistory;

    const sendMessage = (data) => {
        const phone = data.phone || data.recipientPhone || '+919876543210';
        const name  = data.recipientName || 'Recipient';
        const msgId = 'WAS_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6).toUpperCase();

        const logEntry = {
            id: Date.now(),
            recipient: phone,
            recipient_phone: phone,
            recipient_name: name,
            channel: data.channel || 'whatsapp',
            message: data.message || '',
            status: 'delivered',
            provider_message_id: msgId,
            created_at: new Date().toISOString()
        };

        messageHistory = [logEntry, ...messageHistory];
        saveStored('messageHistory', messageHistory);

        return {
            success: true,
            deliveryConfirmed: true,
            status: 'delivered',
            providerMessageId: msgId,
            messageId: msgId,
            data: logEntry
        };
    };

    const sendBulkMessages = (data) => {
        const { recipientGroup, classFilter, recipientType, channel, message } = data;
        let targetStudents = [...students];

        // If filtering for only absent students
        if (recipientGroup === 'absent' || data.onlyAbsent || classFilter === 'absent') {
            const todayRecords = getAttendance();
            const absentIds = todayRecords.filter(r => !r.present).map(r => String(r.studentId));
            targetStudents = targetStudents.filter(s => absentIds.includes(String(s.id)));
        } else if (classFilter && classFilter !== 'all') {
            targetStudents = targetStudents.filter(s => s.class === classFilter);
        }

        const now = new Date().toISOString();
        const dateStr = new Date().toLocaleDateString();
        const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
        const schoolName = user.schoolName || user.school || 'St. Ignatius Academy';

        const newLogs = [];

        if (recipientGroup === 'teachers') {
            teachers.forEach(t => {
                const phone = t.phone || '+919876543201';
                const body = (message || '')
                    .replace(/{{\s*student_name\s*}}/g, t.name)
                    .replace(/{{\s*parent_name\s*}}/g, t.name)
                    .replace(/{{\s*school_name\s*}}/g, schoolName)
                    .replace(/{{\s*date\s*}}/g, dateStr);

                const msgId = 'WAS_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6).toUpperCase();
                newLogs.push({
                    id: Date.now() + Math.floor(Math.random() * 1000),
                    recipient: phone,
                    recipient_phone: phone,
                    recipient_name: t.name + ' (Staff)',
                    channel: channel || 'whatsapp',
                    message: body,
                    status: 'delivered',
                    provider_message_id: msgId,
                    created_at: now
                });
            });
        } else {
            targetStudents.forEach(s => {
                const isParent = recipientType === 'parent';
                const phone = isParent ? (s.guardianPhone || s.parentPhone || s.phone) : s.phone;
                const name  = isParent ? `${s.guardian || s.parentName || 'Parent'} (${s.name})` : s.name;

                const body = (message || '')
                    .replace(/{{\s*student_name\s*}}/g, s.name)
                    .replace(/{{\s*parent_name\s*}}/g, s.guardian || s.parentName || 'Parent')
                    .replace(/{{\s*class\s*}}/g, s.class || '')
                    .replace(/{{\s*school_name\s*}}/g, schoolName)
                    .replace(/{{\s*amount_due\s*}}/g, '45,000')
                    .replace(/{{\s*percentage\s*}}/g, `${s.avgMarks || s.attendance || 95}%`)
                    .replace(/{{\s*date\s*}}/g, dateStr);

                const msgId = 'WAS_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6).toUpperCase();
                newLogs.push({
                    id: Date.now() + Math.floor(Math.random() * 1000),
                    recipient: phone || '+919876543210',
                    recipient_phone: phone || '+919876543210',
                    recipient_name: name,
                    channel: channel || 'whatsapp',
                    message: body,
                    status: 'delivered',
                    provider_message_id: msgId,
                    created_at: now
                });
            });
        }

        messageHistory = [...newLogs, ...messageHistory];
        saveStored('messageHistory', messageHistory);

        return {
            success: true,
            totalRecipients: newLogs.length,
            message: `Dispatched ${newLogs.length} messages via ${channel || 'whatsapp'}`
        };
    };

    // ── Subjects & Exams ──────────────────────────────────────
    const subjects = [
        { id: 1, name: 'Mathematics', code: 'MATH101', type: 'Core', classes: ['Class 9-A', 'Class 10-A', 'Class 10-B', 'Class 11-A', 'Class 12-A'] },
        { id: 2, name: 'Physics', code: 'PHY101', type: 'Core', classes: ['Class 10-A', 'Class 11-A', 'Class 12-A'] },
        { id: 3, name: 'Chemistry', code: 'CHEM101', type: 'Core', classes: ['Class 10-A', 'Class 11-A', 'Class 12-A'] },
        { id: 4, name: 'Computer Science & AI', code: 'CS201', type: 'Elective', classes: ['Class 9-A', 'Class 10-A', 'Class 11-A', 'Class 12-A'] },
        { id: 5, name: 'English Literature', code: 'ENG101', type: 'Core', classes: ['Class 8-A', 'Class 9-A', 'Class 10-A', 'Class 10-B'] },
        { id: 6, name: 'Biology', code: 'BIO101', type: 'Core', classes: ['Class 9-A', 'Class 10-B', 'Class 11-A'] }
    ];

    const exams = [
        {
            id: 1,
            name: 'Term 1 Mid-Term Examination',
            class: '10-A',
            academicYear: '2025-26',
            totalMarks: 500,
            subjects: ['Mathematics', 'Physics', 'Chemistry', 'English', 'Computer Science'],
            results: [
                { studentId: 101, studentName: 'Alex Rivera', roll: '101', totalObtained: 467, maxTotal: 500, percentage: 93.4, grade: 'A+', rank: 2, marks: { 'Mathematics': 94, 'Physics': 88, 'Chemistry': 91, 'English': 86, 'Computer Science': 98 } },
                { studentId: 102, studentName: 'Sophia Chen', roll: '102', totalObtained: 485, maxTotal: 500, percentage: 97.0, grade: 'O', rank: 1, marks: { 'Mathematics': 99, 'Physics': 96, 'Chemistry': 95, 'English': 97, 'Computer Science': 98 } },
                { studentId: 103, studentName: 'Liam Patel', roll: '103', totalObtained: 412, maxTotal: 500, percentage: 82.4, grade: 'A', rank: 4, marks: { 'Mathematics': 85, 'Physics': 80, 'Chemistry': 82, 'English': 81, 'Computer Science': 84 } },
                { studentId: 104, studentName: 'Emma Watson', roll: '104', totalObtained: 448, maxTotal: 500, percentage: 89.6, grade: 'A+', rank: 3, marks: { 'Mathematics': 92, 'Physics': 87, 'Chemistry': 89, 'English': 90, 'Computer Science': 90 } }
            ]
        },
        {
            id: 2,
            name: 'Quarterly Progress Assessment 2026',
            class: '9-A',
            academicYear: '2025-26',
            totalMarks: 300,
            subjects: ['Mathematics', 'Science', 'English'],
            results: [
                { studentId: 107, studentName: 'Ethan Davis', roll: '107', totalObtained: 275, maxTotal: 300, percentage: 91.6, grade: 'A+', rank: 1, marks: { 'Mathematics': 95, 'Science': 90, 'English': 90 } },
                { studentId: 108, studentName: 'Ava Martinez', roll: '108', totalObtained: 268, maxTotal: 300, percentage: 89.3, grade: 'A+', rank: 2, marks: { 'Mathematics': 88, 'Science': 92, 'English': 88 } }
            ]
        }
    ];

    const academicYears = [
        { id: 1, name: '2025-26', is_current: true, isCurrent: true, startDate: '2025-06-01', endDate: '2026-04-30', status: 'active' },
        { id: 2, name: '2024-25', is_current: false, isCurrent: false, startDate: '2024-06-01', endDate: '2025-04-30', status: 'completed' },
        { id: 3, name: '2026-27 (Upcoming)', is_current: false, isCurrent: false, startDate: '2026-06-01', endDate: '2027-04-30', status: 'planning' }
    ];

    const messageTemplates = [
        { id: 1, name: 'Attendance Absent Alert', category: 'attendance', channel: 'both', content: 'Dear Parent, Your child {{student_name}} was marked absent today ({{date}}) at {{school_name}}. Please contact the school office if unexpected.', variables: ['student_name', 'date', 'school_name'] },
        { id: 2, name: 'Fee Payment Due Reminder', category: 'fee', channel: 'both', content: 'Dear Parent, This is a reminder that ₹{{amount_due}} is pending for {{student_name}}. Please clear dues at the earliest. Regards, {{school_name}}', variables: ['student_name', 'amount_due', 'school_name'] },
        { id: 3, name: 'Exam Result Notification', category: 'exam', channel: 'both', content: 'Dear Parent, The exam results for {{student_name}} are published! Score: {{percentage}}. Regards, {{school_name}}', variables: ['student_name', 'percentage', 'school_name'] },
        { id: 4, name: 'School Closed Notice', category: 'notice', channel: 'both', content: 'Notice: School will remain closed tomorrow ({{date}}). Online classes will proceed as scheduled. {{school_name}}', variables: ['date', 'school_name'] }
    ];

    const messagePreferences = [
        { id: 1, phone: '+919876543212', whatsapp_enabled: true, sms_enabled: true, updated_at: new Date().toISOString() },
        { id: 2, phone: '+919876543214', whatsapp_enabled: true, sms_enabled: true, updated_at: new Date().toISOString() }
    ];

    const holidays = [
        { id: 1, name: 'Independence Day', fromDate: '2026-07-04', toDate: '2026-07-04', description: 'National Holiday' },
        { id: 2, name: 'Labor Day', fromDate: '2026-09-07', toDate: '2026-09-07', description: 'School Closed' },
        { id: 3, name: 'Thanksgiving Break', fromDate: '2026-11-26', toDate: '2026-11-28', description: 'Holiday Break' },
        { id: 4, name: 'Winter Vacation', fromDate: '2026-12-23', toDate: '2027-01-03', description: 'Winter Holidays' }
    ];

    // ── AI Timetable Generator Mock ───────────────────────────
    const generateTimetableGrid = (className = 'Class 10-A') => {
        return [
            { time: '08:30 AM - 09:15 AM', mon: 'Mathematics (Sarah J.)', tue: 'Physics (Michael S.)', wed: 'Chemistry (Anita S.)', thu: 'Mathematics (Sarah J.)', fri: 'Computer Sci (Elena R.)', isBreak: false },
            { time: '09:15 AM - 10:00 AM', mon: 'Physics (Michael S.)', tue: 'Chemistry (Anita S.)', wed: 'Mathematics (Sarah J.)', thu: 'English Lit (David R.)', fri: 'Biology (Carlos M.)', isBreak: false },
            { time: '10:00 AM - 10:15 AM', mon: 'SHORT BREAK', tue: 'SHORT BREAK', wed: 'SHORT BREAK', thu: 'SHORT BREAK', fri: 'SHORT BREAK', isBreak: true },
            { time: '10:15 AM - 11:00 AM', mon: 'Chemistry (Anita S.)', tue: 'Mathematics (Sarah J.)', wed: 'Physics (Michael S.)', thu: 'Computer Sci (Elena R.)', fri: 'English Lit (David R.)', isBreak: false },
            { time: '11:00 AM - 11:45 AM', mon: 'English Lit (David R.)', tue: 'Biology (Carlos M.)', wed: 'Computer Sci (Elena R.)', thu: 'Physics (Michael S.)', fri: 'Mathematics (Sarah J.)', isBreak: false },
            { time: '11:45 AM - 12:30 PM', mon: 'LUNCH BREAK', tue: 'LUNCH BREAK', wed: 'LUNCH BREAK', thu: 'LUNCH BREAK', fri: 'LUNCH BREAK', isBreak: true },
            { time: '12:30 PM - 01:15 PM', mon: 'Computer Sci (Elena R.)', tue: 'English Lit (David R.)', wed: 'Biology (Carlos M.)', thu: 'Chemistry (Anita S.)', fri: 'Physical Ed (Coach Mike)', isBreak: false },
            { time: '01:15 PM - 02:00 PM', mon: 'Biology (Carlos M.)', tue: 'Computer Sci (Elena R.)', wed: 'English Lit (David R.)', thu: 'Library & Mentoring', fri: 'Robotics Lab', isBreak: false }
        ];
    };

    // ── AI Helper Fallback ────────────────────────────────────
    const getAiResponse = (action, payload = {}) => {
        if (action === 'chat') {
            const raw = payload.message || '';
            const query = raw.toLowerCase();

            if (query === 'hi' || query === 'hello' || query === 'hey' || query.startsWith('hi ') || query.startsWith('hello ') || query.includes('good morning') || query.includes('how are you')) {
                return `👋 **Hello! How can I help you today?**\n\nI am your **Google Gemini AI Assistant**. You can ask me anything, such as:\n\n- 🔬 **Science & Math**: *"Explain the theory of relativity"* or *"Step-by-step calculus integration"*\n- 💻 **Programming & Tech**: *"Write a Python script to sort students"* or *"Debug my JavaScript"*\n- 📝 **Writing & Academic Papers**: *"Prepare a 5th grade model science exam paper"* or *"Draft a PTM welcome speech"*\n- 📊 **School Management**: *"Summarize Term 1 fee collections and attendance rate"*`;
            }

            return `Hello! I am ready to assist you with "${raw}". Let me know if you would like me to provide explanations, question papers, code solutions, or analytics!`;
        }

        if (action === 'announcement') {
            return `📢 **Official Notice**: ${payload.notes || 'Please be advised that scheduled academic activities will proceed as planned.'}`;
        }

        if (action === 'insights') {
            return {
                title: 'Executive AI School Health Summary',
                score: '96/100',
                highlights: [
                    'Attendance improved by +3.4% over last 30 days',
                    'Fee recovery rate is 12% faster than last academic year',
                    'Top academic performers in Science & Math'
                ]
            };
        }

        if (action === 'timetable') {
            return {
                success: true,
                grid: generateTimetableGrid(payload.className || 'Class 10-A')
            };
        }

        return { status: 'ok', response: 'Generated successfully' };
    };

    return {
        isDemoActive,
        setDemoActive,
        users,
        schools,
        get students() { return students; },
        get teachers() { return teachers; },
        get classes() { return classes; },
        get fees() { return fees; },
        get announcements() { return announcements; },
        get events() { return events; },
        getStudents,
        addStudent,
        updateStudent,
        deleteStudent,
        getTeachers,
        addTeacher,
        getClasses,
        addClass,
        getAnnouncements,
        addAnnouncement,
        getEvents,
        addEvent,
        getAttendance,
        saveAttendance,
        getMessagesHistory,
        sendMessage,
        sendBulkMessages,
        subjects,
        exams,
        academicYears,
        get messageTemplates() { return messageTemplates; },
        get messageHistory() { return messageHistory; },
        get messagePreferences() { return messagePreferences; },
        holidays,
        get attendanceRecords() { return getAttendance(); },
        generateTimetableGrid,
        getAiResponse
    };
})();

// Attach globally
if (typeof window !== 'undefined') {
    window.DemoStore = DemoStore;
}
