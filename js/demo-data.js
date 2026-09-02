/**
 * ============================================================
 * DEMO-DATA.JS — Comprehensive Pitch Demo & Offline Store
 * ============================================================
 * Provides rich, realistic data for pitch competitions,
 * demonstrations, and offline fallback scenarios.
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

    // ── Schools Database ──────────────────────────────────────
    const schools = [
        {
            id: 1,
            name: 'St. Ignatius Academy',
            code: 'SIA',
            status: 'active',
            plan: 'Enterprise Tier',
            students: 1248,
            teachers: 64,
            revenue: 184200,
            location: 'New York, NY',
            email: 'contact@stignatius.edu',
            phone: '+1 (212) 555-0144',
            created_at: '2024-01-15'
        },
        {
            id: 2,
            name: 'Greenwood International School',
            code: 'GIS',
            status: 'active',
            plan: 'Pro Tier',
            students: 890,
            teachers: 48,
            revenue: 125000,
            location: 'Austin, TX',
            email: 'info@greenwood.edu',
            phone: '+1 (512) 555-0182',
            created_at: '2024-03-10'
        },
        {
            id: 3,
            name: 'Oakridge STEM Academy',
            code: 'OSA',
            status: 'active',
            plan: 'Pro Tier',
            students: 620,
            teachers: 36,
            revenue: 94000,
            location: 'Seattle, WA',
            email: 'admissions@oakridge.edu',
            phone: '+1 (206) 555-0199',
            created_at: '2024-06-01'
        }
    ];

    // ── Students Database ─────────────────────────────────────
    const students = [
        { id: 101, name: 'Alex Rivera', roll: '101', class: 'Class 10-A', gender: 'Male', email: 'alex.rivera@stignatius.edu', phone: '+1 555-0101', parentName: 'Marcus Rivera', parentPhone: '+1 555-0102', attendance: 96, feeStatus: 'Paid', schoolId: 1, status: 'active' },
        { id: 102, name: 'Sophia Chen', roll: '102', class: 'Class 10-A', gender: 'Female', email: 'sophia.chen@stignatius.edu', phone: '+1 555-0103', parentName: 'David Chen', parentPhone: '+1 555-0104', attendance: 98, feeStatus: 'Paid', schoolId: 1, status: 'active' },
        { id: 103, name: 'Liam Patel', roll: '103', class: 'Class 10-A', gender: 'Male', email: 'liam.patel@stignatius.edu', phone: '+1 555-0105', parentName: 'Raj Patel', parentPhone: '+1 555-0106', attendance: 92, feeStatus: 'Partial', schoolId: 1, status: 'active' },
        { id: 104, name: 'Emma Watson', roll: '104', class: 'Class 10-A', gender: 'Female', email: 'emma.watson@stignatius.edu', phone: '+1 555-0107', parentName: 'James Watson', parentPhone: '+1 555-0108', attendance: 94, feeStatus: 'Paid', schoolId: 1, status: 'active' },
        { id: 105, name: 'Noah Miller', roll: '105', class: 'Class 10-B', gender: 'Male', email: 'noah.miller@stignatius.edu', phone: '+1 555-0109', parentName: 'Thomas Miller', parentPhone: '+1 555-0110', attendance: 91, feeStatus: 'Due', schoolId: 1, status: 'active' },
        { id: 106, name: 'Olivia Taylor', roll: '106', class: 'Class 10-B', gender: 'Female', email: 'olivia.taylor@stignatius.edu', phone: '+1 555-0111', parentName: 'Robert Taylor', parentPhone: '+1 555-0112', attendance: 97, feeStatus: 'Paid', schoolId: 1, status: 'active' },
        { id: 107, name: 'Ethan Davis', roll: '107', class: 'Class 9-A', gender: 'Male', email: 'ethan.davis@stignatius.edu', phone: '+1 555-0113', parentName: 'William Davis', parentPhone: '+1 555-0114', attendance: 95, feeStatus: 'Paid', schoolId: 1, status: 'active' },
        { id: 108, name: 'Ava Martinez', roll: '108', class: 'Class 9-A', gender: 'Female', email: 'ava.martinez@stignatius.edu', phone: '+1 555-0115', parentName: 'Carlos Martinez', parentPhone: '+1 555-0116', attendance: 93, feeStatus: 'Paid', schoolId: 1, status: 'active' },
        { id: 109, name: 'Lucas Garcia', roll: '109', class: 'Class 11-A', gender: 'Male', email: 'lucas.garcia@stignatius.edu', phone: '+1 555-0117', parentName: 'Elena Garcia', parentPhone: '+1 555-0118', attendance: 89, feeStatus: 'Due', schoolId: 1, status: 'active' },
        { id: 110, name: 'Mia Robinson', roll: '110', class: 'Class 12-A', gender: 'Female', email: 'mia.robinson@stignatius.edu', phone: '+1 555-0119', parentName: 'George Robinson', parentPhone: '+1 555-0120', attendance: 99, feeStatus: 'Paid', schoolId: 1, status: 'active' }
    ];

    // ── Teachers Database ─────────────────────────────────────
    const teachers = [
        { id: 1, name: 'Sarah Johnson', email: 'sarah.johnson@stignatius.edu', phone: '+1 (555) 489-1122', subject: 'Mathematics', qualification: 'M.Sc. Mathematics', classes: ['Class 9-A', 'Class 10-A', 'Class 12-A'], status: 'active', schoolId: 1 },
        { id: 2, name: 'Michael Sterling', email: 'michael.sterling@stignatius.edu', phone: '+1 (555) 489-1123', subject: 'Physics', qualification: 'Ph.D. Applied Physics', classes: ['Class 10-A', 'Class 11-A', 'Class 12-A'], status: 'active', schoolId: 1 },
        { id: 3, name: 'Elena Rostova', email: 'elena.rostova@stignatius.edu', phone: '+1 (555) 489-1124', subject: 'Computer Science', qualification: 'M.S. Computer Engineering', classes: ['Class 9-A', 'Class 10-A', 'Class 10-B', 'Class 11-A'], status: 'active', schoolId: 1 },
        { id: 4, name: 'David Reynolds', email: 'david.reynolds@stignatius.edu', phone: '+1 (555) 489-1125', subject: 'English Literature', qualification: 'M.A. English', classes: ['Class 8-A', 'Class 9-A', 'Class 10-A'], status: 'active', schoolId: 1 },
        { id: 5, name: 'Dr. Anita Sharma', email: 'anita.sharma@stignatius.edu', phone: '+1 (555) 489-1126', subject: 'Chemistry', qualification: 'Ph.D. Organic Chemistry', classes: ['Class 10-A', 'Class 11-A', 'Class 12-A'], status: 'active', schoolId: 1 },
        { id: 6, name: 'Carlos Mendez', email: 'carlos.mendez@stignatius.edu', phone: '+1 (555) 489-1127', subject: 'Biology', qualification: 'M.Sc. Life Sciences', classes: ['Class 9-A', 'Class 10-B', 'Class 11-A'], status: 'active', schoolId: 1 }
    ];

    // ── Fees Database ─────────────────────────────────────────
    const fees = [
        { id: 1, studentId: 101, student_id: 101, studentName: 'Alex Rivera', student_name: 'Alex Rivera', class: 'Class 10-A', totalFee: 45000, total_fee: 45000, paid: 45000, due: 0, status: 'paid', lastPaymentDate: '2026-08-10', schoolId: 1 },
        { id: 2, studentId: 102, student_id: 102, studentName: 'Sophia Chen', student_name: 'Sophia Chen', class: 'Class 10-A', totalFee: 45000, total_fee: 45000, paid: 45000, due: 0, status: 'paid', lastPaymentDate: '2026-08-12', schoolId: 1 },
        { id: 3, studentId: 103, student_id: 103, studentName: 'Liam Patel', student_name: 'Liam Patel', class: 'Class 10-A', totalFee: 45000, total_fee: 45000, paid: 25000, due: 20000, status: 'partial', lastPaymentDate: '2026-08-05', schoolId: 1 },
        { id: 4, studentId: 104, student_id: 104, studentName: 'Emma Watson', student_name: 'Emma Watson', class: 'Class 10-A', totalFee: 45000, total_fee: 45000, paid: 45000, due: 0, status: 'paid', lastPaymentDate: '2026-08-14', schoolId: 1 },
        { id: 5, studentId: 105, student_id: 105, studentName: 'Noah Miller', student_name: 'Noah Miller', class: 'Class 10-B', totalFee: 45000, total_fee: 45000, paid: 0, due: 45000, status: 'due', lastPaymentDate: null, schoolId: 1 },
        { id: 6, studentId: 106, student_id: 106, studentName: 'Olivia Taylor', student_name: 'Olivia Taylor', class: 'Class 10-B', totalFee: 45000, total_fee: 45000, paid: 45000, due: 0, status: 'paid', lastPaymentDate: '2026-08-15', schoolId: 1 },
        { id: 7, studentId: 109, student_id: 109, studentName: 'Lucas Garcia', student_name: 'Lucas Garcia', class: 'Class 11-A', totalFee: 50000, total_fee: 50000, paid: 15000, due: 35000, status: 'partial', lastPaymentDate: '2026-08-02', schoolId: 1 }
    ];

    // ── Announcements Database ────────────────────────────────
    const announcements = [
        { id: 1, title: 'Annual Science & Technology Fair 2026', content: 'Submissions for the Annual STEM Expo are now open for Classes 8 through 12. Cash prizes and regional exhibition slots available.', date: '2026-09-01', author: 'Dr. Robert Sterling', badge: 'Event', schoolId: 1 },
        { id: 2, title: 'Term 1 Parent-Teacher Conference', content: 'Parent-Teacher meetings are scheduled for this Saturday from 9:00 AM to 2:00 PM. Book your 15-minute slot in the student portal.', date: '2026-08-28', author: 'Academic Office', badge: 'Important', schoolId: 1 },
        { id: 3, title: 'Smart WhatsApp Alerts Now Active', content: 'Real-time attendance notifications, exam marksheets, and fee receipts are now delivered directly to parents via automated WhatsApp.', date: '2026-08-25', author: 'IT Department', badge: 'Update', schoolId: 1 }
    ];

    // ── Classes & Subjects ────────────────────────────────────
    const classes = ['Class 8-A', 'Class 9-A', 'Class 10-A', 'Class 10-B', 'Class 11-A', 'Class 12-A'];
    const subjects = [
        { id: 1, name: 'Mathematics', code: 'MATH101', type: 'Core', classes: ['Class 9-A', 'Class 10-A', 'Class 10-B', 'Class 11-A', 'Class 12-A'] },
        { id: 2, name: 'Physics', code: 'PHY101', type: 'Core', classes: ['Class 10-A', 'Class 11-A', 'Class 12-A'] },
        { id: 3, name: 'Chemistry', code: 'CHEM101', type: 'Core', classes: ['Class 10-A', 'Class 11-A', 'Class 12-A'] },
        { id: 4, name: 'Computer Science & AI', code: 'CS201', type: 'Elective', classes: ['Class 9-A', 'Class 10-A', 'Class 11-A', 'Class 12-A'] },
        { id: 5, name: 'English Literature', code: 'ENG101', type: 'Core', classes: ['Class 8-A', 'Class 9-A', 'Class 10-A', 'Class 10-B'] },
        { id: 6, name: 'Biology', code: 'BIO101', type: 'Core', classes: ['Class 9-A', 'Class 10-B', 'Class 11-A'] }
    ];

    // ── Exams & Results Database ──────────────────────────────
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

    // ── Academic Years ────────────────────────────────────────
    const academicYears = [
        { id: 1, name: '2025-26', is_current: true, isCurrent: true, startDate: '2025-06-01', endDate: '2026-04-30', status: 'active' },
        { id: 2, name: '2024-25', is_current: false, isCurrent: false, startDate: '2024-06-01', endDate: '2025-04-30', status: 'completed' },
        { id: 3, name: '2026-27 (Upcoming)', is_current: false, isCurrent: false, startDate: '2026-06-01', endDate: '2027-04-30', status: 'planning' }
    ];

    // ── Calendar Events ───────────────────────────────────────
    const events = [
        { id: 1, title: 'Annual Sports Meet 2026', description: 'Inter-house athletic competitions & medal ceremony', event_type: 'sports', startDate: '2026-09-15', endDate: '2026-09-16', start_date: '2026-09-15', end_date: '2026-09-16', color: '#10B981' },
        { id: 2, title: 'Term 1 Mid-Term Examination', description: 'Mandatory exams for Classes 8 through 12', event_type: 'exam', startDate: '2026-09-22', endDate: '2026-09-29', start_date: '2026-09-22', end_date: '2026-09-29', color: '#EF4444' },
        { id: 3, title: 'Robotics & STEM Exhibition', description: 'Student innovation showcase with live demos', event_type: 'cultural', startDate: '2026-10-05', endDate: '2026-10-05', start_date: '2026-10-05', end_date: '2026-10-05', color: '#6366F1' },
        { id: 4, title: 'Parent-Teacher Meeting', description: 'Term 1 progress card review & mentoring', event_type: 'meeting', startDate: '2026-10-12', endDate: '2026-10-12', start_date: '2026-10-12', end_date: '2026-10-12', color: '#F59E0B' }
    ];

    // ── Messaging Templates & History ─────────────────────────
    const messageTemplates = [
        { id: 1, title: 'Fee Due Reminder', channel: 'whatsapp', content: 'Dear Parent, the fee of ₹{amount} for {student_name} is due by {due_date}. Please pay via the SchoolSync parent portal.', category: 'Fee' },
        { id: 2, title: 'Daily Absence Notification', channel: 'whatsapp', content: 'Dear Parent, your ward {student_name} was marked absent today ({date}). Please contact the school if this was unexpected.', category: 'Attendance' },
        { id: 3, title: 'Exam Hall Ticket Published', channel: 'sms', content: 'Dear Parent, hall tickets for {exam_name} are now available for download on the student portal.', category: 'Exam' },
        { id: 4, title: 'School Closed Notice', channel: 'whatsapp', content: 'Notice: School will remain closed tomorrow ({date}) due to {reason}. Online classes will proceed as scheduled.', category: 'Notice' }
    ];

    const messageHistory = [
        { id: 1, recipient: '+1 (555) 0102', recipient_name: 'Marcus Rivera', channel: 'whatsapp', content: 'Fee payment receipt for ₹45,000 confirmed for Alex Rivera.', status: 'delivered', created_at: '2026-08-30 10:14' },
        { id: 2, recipient: '+1 (555) 0104', recipient_name: 'David Chen', channel: 'whatsapp', content: 'Term 1 Mid-Term marksheet published for Sophia Chen.', status: 'delivered', created_at: '2026-08-29 15:30' },
        { id: 3, recipient: '+1 (555) 0110', recipient_name: 'Thomas Miller', channel: 'whatsapp', content: 'Term 1 fee reminder for Noah Miller (Class 10-B).', status: 'sent', created_at: '2026-08-28 09:00' },
        { id: 4, recipient: '+1 (555) 0118', recipient_name: 'Elena Garcia', channel: 'sms', content: 'Parent-Teacher conference scheduled for this Saturday.', status: 'delivered', created_at: '2026-08-27 11:20' }
    ];

    const messagePreferences = [
        { id: 1, channel: 'whatsapp', enabled: true, autoFeeAlerts: true, autoAttendanceAlerts: true, autoExamAlerts: true },
        { id: 2, channel: 'sms', enabled: true, fallbackToSMS: true }
    ];

    // ── Holidays Database ─────────────────────────────────────
    const holidays = [
        { id: 1, name: 'Independence Day', fromDate: '2026-07-04', toDate: '2026-07-04', description: 'National Holiday' },
        { id: 2, name: 'Labor Day', fromDate: '2026-09-07', toDate: '2026-09-07', description: 'School Closed' },
        { id: 3, name: 'Thanksgiving Break', fromDate: '2026-11-26', toDate: '2026-11-28', description: 'Holiday Break' },
        { id: 4, name: 'Winter Vacation', fromDate: '2026-12-23', toDate: '2027-01-03', description: 'Winter Holidays' }
    ];

    // ── Attendance Mock Logs ──────────────────────────────────
    const today = new Date().toISOString().split('T')[0];
    const attendanceRecords = students.map((s, idx) => ({
        id: idx + 1,
        studentId: s.id,
        studentName: s.name,
        class: s.class,
        date: today,
        present: s.id !== 105 && s.id !== 109,
        status: (s.id === 105 || s.id === 109) ? 'absent' : 'present'
    }));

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

    // ── AI Helper ─────────────────────────────────────────────
    const getAiResponse = (action, payload = {}) => {
        if (action === 'chat') {
            const raw = payload.message || '';
            const query = raw.toLowerCase();

            // Quantum Physics & Science
            if (query.includes('quantum') || query.includes('physics') || query.includes('atom')) {
                return `🔬 **Quantum Physics Overview**:\n\nQuantum physics explores the fundamental behavior of matter and energy at the subatomic scale. At this level, classical rules of physics give way to quantum phenomena:\n\n- **Wave-Particle Duality**: Particles like electrons and photons exhibit both wave-like and particle-like characteristics.\n- **Superposition**: A quantum system can exist in multiple potential states simultaneously until measured (famously illustrated by Schrödinger's Cat).\n- **Quantum Entanglement**: Entangled particles remain instantaneously interconnected regardless of spatial distance.\n\n*Applications*: Powers quantum computing, semiconductors, MRI machines, and laser optics.`;
            }

            // Python & Coding
            if (query.includes('python') || query.includes('code') || query.includes('javascript') || query.includes('function') || query.includes('programming') || query.includes('sort')) {
                return `💻 **Code Solution & Explanation**:\n\nHere is a clean, optimized implementation in Python:\n\n\`\`\`python\n# Sort student records by marks in descending order\nstudents = [\n    {"name": "Sophia Chen", "marks": 98, "class": "10-A"},\n    {"name": "Alex Rivera", "marks": 94, "class": "10-A"},\n    {"name": "Emma Watson", "marks": 90, "class": "10-A"},\n    {"name": "Liam Patel", "marks": 85, "class": "10-A"}\n]\n\n# Sort by marks (highest first) and assign ranks\nranked_students = sorted(students, key=lambda s: s["marks"], reverse=True)\nfor rank, student in enumerate(ranked_students, start=1):\n    student["rank"] = rank\n    print(f"Rank {rank}: {student['name']} - {student['marks']}%")\n\`\`\`\n\n- **Time Complexity**: $O(N \\log N)$ using Timsort.\n- **Flexibility**: Works across arbitrary record sizes with custom key accessors.`;
            }

            // Speeches, Essays, Creative Writing
            if (query.includes('speech') || query.includes('essay') || query.includes('write') || query.includes('letter') || query.includes('draft')) {
                return `📝 **Draft Document**:\n\n**Title**: Welcoming Speech for Annual STEM & Science Exhibition\n\n"Respected Principal, esteemed faculty, enthusiastic students, and honored guests,\n\nIt is a great privilege to welcome you all to the **Annual SchoolSync Innovation & Science Fair**. Today, we gather not just to witness projects, but to celebrate curiosity, critical thinking, and the relentless pursuit of discovery.\n\nFrom robotics models and sustainable energy solutions to computational science prototypes, our students have demonstrated that the future of technology is in capable hands. Let us encourage their ingenuity and continue fostering an environment where imagination meets practical application.\n\nThank you, and enjoy this extraordinary day of learning!"`;
            }

            // Mathematics & Calculations
            if (query.includes('math') || query.includes('calculate') || query.includes('derivative') || query.includes('integral') || query.includes('formula')) {
                return `📐 **Mathematical Solution**:\n\n- **Topic**: Fundamental Calculus & Algebraic Modeling\n- **Key Principle**: $\\frac{d}{dx}[x^n] = n x^{n-1}$\n- **Step 1**: Identify variables and boundary conditions.\n- **Step 2**: Apply continuous integration $\\int_a^b f(x)dx = F(b) - F(a)$.\n- **Interpretation**: Rates of change model real-world phenomena such as student learning velocity, financial growth, and physical trajectories.`;
            }

            // Fee & Financial analytics
            if (query.includes('fee') || query.includes('revenue') || query.includes('due') || query.includes('finance')) {
                return `📊 **Fee Collection Insights**:\nTotal Term 1 collection is at **88.4%** (₹184,200 collected out of ₹208,000). There are currently 2 high-priority fee defaulters in Class 10-B and 11-A. Automated WhatsApp reminders have been dispatched.`;
            }

            // Attendance summary
            if (query.includes('attendance') || query.includes('absent') || query.includes('present')) {
                return `📈 **Attendance Summary**:\nToday's school-wide attendance is **94.2%** (984 present, 60 absent). Class 10-A achieved the highest attendance at 97.5%.`;
            }

            // Model Question Paper / Exam Paper Generation
            if (query.includes('model') || query.includes('paper') || query.includes('exam') || query.includes('test') || query.includes('question')) {
                return `📝 **Model Science Examination Paper — Grade 5**\n\n**Time**: 2 Hours | **Max Marks**: 50 | **Subject**: General Science\n\n---\n\n### **Section A: Multiple Choice Questions (10 Marks)**\n1. Which part of the plant absorbs water and minerals from the soil?\n   *(a) Stem  (b) Root  (c) Leaf  (d) Flower*\n2. Animals that eat only plants are called:\n   *(a) Carnivores  (b) Herbivores  (c) Omnivores  (d) Parasites*\n3. The process by which plants make their own food is known as:\n   *(a) Respiration  (b) Transpiration  (c) Photosynthesis  (d) Germination*\n4. Which gas is essential for human respiration?\n   *(a) Carbon Dioxide  (b) Nitrogen  (c) Oxygen  (d) Hydrogen*\n5. What is the primary source of natural light and energy on Earth?\n   *(a) Moon  (b) Sun  (c) Stars  (d) Lightning*\n\n---\n\n### **Section B: Fill in the Blanks (10 Marks)**\n1. The green pigment in plant leaves is called **__________**.\n2. Water transitions from liquid to gas at **__________ °C**.\n3. The human skeletal system protects vital internal **__________**.\n4. Solar and wind energy are examples of **__________** energy sources.\n5. Boiling water helps eliminate harmful **__________**.\n\n---\n\n### **Section C: Short Answer Questions (15 Marks)** *(Answer any 3)*\n1. Differentiate between living and non-living things with 2 examples each.\n2. Briefly explain the 3 main stages of the Water Cycle (Evaporation, Condensation, Precipitation).\n3. Name the three states of matter and give one common example of each.\n4. Why is a balanced diet critical for physical growth and immune defense?\n\n---\n\n### **Section D: Long Answer & Diagram (15 Marks)**\n1. Describe the human digestive system and explain how nutrients are absorbed.\n2. Draw and label the principal parts of a plant (*Roots, Stem, Leaves, Flower, Fruit*).`;
            }

            // Lesson planning
            if (query.includes('lesson') || query.includes('plan') || query.includes('curriculum')) {
                return `📚 **AI Lesson Plan: Newton's Laws of Motion (Class 10)**\n- **Objective**: Understand F=ma and real-world friction.\n- **Hook (5 min)**: Interactive car crash simulation.\n- **Core Concept (20 min)**: Free body diagrams & mass acceleration derivation.\n- **Group Activity (15 min)**: Calculating momentum of rolling spheres.\n- **Formative Quiz (5 min)**: 3-question live Kahoot poll.`;
            }

            // Natural Greetings
            if (query === 'hi' || query === 'hello' || query === 'hey' || query.startsWith('hi ') || query.startsWith('hello ') || query.includes('good morning') || query.includes('how are you')) {
                return `👋 **Hello! How can I help you today?**\n\nI am your **Google Gemini AI Assistant**. You can ask me anything, such as:\n\n- 🔬 **Science & Math**: *"Explain the theory of relativity"* or *"Step-by-step calculus integration"*\n- 💻 **Programming & Tech**: *"Write a Python script to sort students"* or *"Debug my JavaScript"*\n- 📝 **Writing & Academic Papers**: *"Prepare a 5th grade model science exam paper"* or *"Draft a PTM welcome speech"*\n- 📊 **School Management**: *"Summarize Term 1 fee collections and attendance rate"*`;
            }

            // Universal general response
            return `Hello! I am ready to assist you with "${raw}".\n\nWhether you need comprehensive study material, code implementations, exam question papers, creative writing, or school administration insights, let me know how you'd like me to assist!`;
        }

        if (action === 'announcement') {
            return `📢 **Official Notice**: ${payload.notes || 'Please be advised that scheduled academic activities will proceed as planned. For any queries, reach out to the administrative desk.'}`;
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
        students,
        teachers,
        fees,
        announcements,
        classes,
        subjects,
        exams,
        academicYears,
        events,
        messageTemplates,
        messageHistory,
        messagePreferences,
        holidays,
        attendanceRecords,
        generateTimetableGrid,
        getAiResponse
    };
})();

// Attach globally
if (typeof window !== 'undefined') {
    window.DemoStore = DemoStore;
}
