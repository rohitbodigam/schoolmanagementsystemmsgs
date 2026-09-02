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

    // ── Marks Database ────────────────────────────────────────
    const marks = [
        { id: 1, studentId: 101, studentName: 'Alex Rivera', class: 'Class 10-A', examName: 'Term 1 Mid-Term', subject: 'Mathematics', marks: 94, maxMarks: 100, grade: 'A+' },
        { id: 2, studentId: 101, studentName: 'Alex Rivera', class: 'Class 10-A', examName: 'Term 1 Mid-Term', subject: 'Physics', marks: 88, maxMarks: 100, grade: 'A' },
        { id: 3, studentId: 101, studentName: 'Alex Rivera', class: 'Class 10-A', examName: 'Term 1 Mid-Term', subject: 'Chemistry', marks: 91, maxMarks: 100, grade: 'A+' },
        { id: 4, studentId: 101, studentName: 'Alex Rivera', class: 'Class 10-A', examName: 'Term 1 Mid-Term', subject: 'Computer Science', marks: 98, maxMarks: 100, grade: 'O' },
        { id: 5, studentId: 101, studentName: 'Alex Rivera', class: 'Class 10-A', examName: 'Term 1 Mid-Term', subject: 'English', marks: 86, maxMarks: 100, grade: 'A' }
    ];

    // ── Attendance Mock Logs ──────────────────────────────────
    const today = new Date().toISOString().split('T')[0];
    const attendanceRecords = students.map((s, idx) => ({
        id: idx + 1,
        studentId: s.id,
        studentName: s.name,
        class: s.class,
        date: today,
        present: s.id !== 105 && s.id !== 109, // 2 absentees for realistic data
        status: (s.id === 105 || s.id === 109) ? 'absent' : 'present'
    }));

    // ── AI Generator Mock Helpers ─────────────────────────────
    const getAiResponse = (action, payload = {}) => {
        if (action === 'chat') {
            const query = (payload.message || '').toLowerCase();
            if (query.includes('fee') || query.includes('revenue')) {
                return "📊 **Fee Collection Insights**:\nTotal Term 1 collection is at **88.4%** (₹184,200 collected out of ₹208,000). There are currently 2 high-priority fee defaulters in Class 10-B and 11-A. Automated WhatsApp reminders have been queued.";
            }
            if (query.includes('attendance')) {
                return "📈 **Attendance Summary**:\nToday's school-wide attendance is **94.2%** (984 present, 60 absent). Class 10-A achieved the highest attendance at 97.5%.";
            }
            if (query.includes('lesson') || query.includes('plan')) {
                return "📚 **AI Lesson Plan: Newton's Laws of Motion (Class 10)**\n- **Objective**: Understand F=ma and real-world friction.\n- **Hook (5 min)**: Interactive car crash simulation.\n- **Core Concept (20 min)**: Free body diagrams & mass acceleration derivation.\n- **Group Activity (15 min)**: Calculating momentum of rolling spheres.\n- **Formative Quiz (5 min)**: 3-question live Kahoot poll.";
            }
            return `🤖 **SchoolSync AI**: I have analyzed your query "${payload.message}". Everything across Academics, Attendance, and Fees is running smoothly in St. Ignatius Academy with an operational efficiency score of 98.4%.`;
        }

        if (action === 'announcement') {
            return `📢 **Official Notice**: ${payload.notes || 'Please be advised that school operations and scheduled academic activities will proceed as planned. For any queries, reach out to the administrative desk.'}`;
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
        marks,
        attendanceRecords,
        getAiResponse
    };
})();

// Attach globally
if (typeof window !== 'undefined') {
    window.DemoStore = DemoStore;
}
