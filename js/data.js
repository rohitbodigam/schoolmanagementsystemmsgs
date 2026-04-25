/**
 * ============================================
 * DATA.JS - Mock Data for All Entities
 * Schools, Students, Teachers, Fees, etc.
 * Replace with API calls for production
 * ============================================
 */

const MockData = {
    // --- Schools ---
    schools: [
        { id: 1, name: 'Springfield International Academy', code: 'SIA', city: 'Mumbai', students: 1250, teachers: 85, status: 'active', plan: 'Premium', revenue: 850000, joined: '2024-01-15', logo: 'https://cdn-icons-png.flaticon.com/512/2941/2941658.png' },
        { id: 2, name: 'Greenwood High School', code: 'GHS', city: 'Delhi', students: 980, teachers: 62, status: 'active', plan: 'Standard', revenue: 520000, joined: '2024-03-22', logo: 'https://cdn-icons-png.flaticon.com/512/2602/2602414.png' },
        { id: 3, name: 'Sunrise Public School', code: 'SPS', city: 'Bangalore', students: 750, teachers: 48, status: 'active', plan: 'Premium', revenue: 680000, joined: '2024-02-10', logo: 'https://cdn-icons-png.flaticon.com/512/5351/5351475.png' },
    ],

    // --- Students (each has schoolId) ---
    students: [
        { id: 1, schoolId: 1, name: 'Ananya Singh', email: 'ananya@school.com', class: '10-A', roll: '001', gender: 'Female', phone: '9876543210', guardian: 'Vikram Singh', guardianPhone: '9876500101', status: 'active', attendance: 92, avgMarks: 88, dob: '2010-05-15', bloodGroup: 'B+', admissionNo: 'ADM-2022-001', address: '12, Rajendra Nagar, Mumbai', avatar: 'https://i.pravatar.cc/150?u=ananya' },
        { id: 2, schoolId: 1, name: 'Rohan Mehta', email: 'rohan@school.com', class: '10-A', roll: '002', gender: 'Male', phone: '9876543211', guardian: 'Suresh Mehta', guardianPhone: '9876500102', status: 'active', attendance: 85, avgMarks: 76, dob: '2010-08-22', bloodGroup: 'O+', admissionNo: 'ADM-2022-002', address: '45, Shanti Colony, Mumbai', avatar: 'https://i.pravatar.cc/150?u=rohan' },
        { id: 3, schoolId: 1, name: 'Priya Patel', email: 'priya@school.com', class: '10-B', roll: '003', gender: 'Female', phone: '9876543212', guardian: 'Rajesh Patel', guardianPhone: '9876500103', status: 'active', attendance: 95, avgMarks: 92, dob: '2010-03-10', bloodGroup: 'A+', admissionNo: 'ADM-2022-003', address: '78, MG Road, Mumbai', avatar: 'https://i.pravatar.cc/150?u=priya' },
        { id: 4, schoolId: 1, name: 'Arjun Reddy', email: 'arjun@school.com', class: '10-B', roll: '004', gender: 'Male', phone: '9876543213', guardian: 'Naresh Reddy', guardianPhone: '9876500104', status: 'active', attendance: 78, avgMarks: 70, dob: '2010-11-28', bloodGroup: 'AB+', admissionNo: 'ADM-2022-004', address: '23, Hill View, Mumbai', avatar: 'https://i.pravatar.cc/150?u=arjun' },
        { id: 5, schoolId: 1, name: 'Sneha Gupta', email: 'sneha@school.com', class: '9-A', roll: '005', gender: 'Female', phone: '9876543214', guardian: 'Amit Gupta', guardianPhone: '9876500105', status: 'active', attendance: 97, avgMarks: 95, dob: '2011-06-18', bloodGroup: 'O-', admissionNo: 'ADM-2023-005', address: '56, Green Park, Mumbai', avatar: 'https://i.pravatar.cc/150?u=sneha' },
    ],

    // --- Teachers (each has schoolId) ---
    teachers: [
        { id: 1, schoolId: 1, name: 'Amit Patel', email: 'amit@school.com', subject: 'Mathematics', classes: ['10-A', '10-B', '9-A'], phone: '9876543300', experience: '12 years', qualification: 'M.Sc, B.Ed', status: 'active', staffType: 'teaching', department: 'Mathematics', avatar: 'https://i.pravatar.cc/150?u=amit' },
        { id: 2, schoolId: 1, name: 'Sunita Das', email: 'sunita@school.com', subject: 'English', classes: ['10-A', '9-B', '8-A'], phone: '9876543301', experience: '8 years', qualification: 'M.A, B.Ed', status: 'active', staffType: 'teaching', department: 'English', avatar: 'https://i.pravatar.cc/150?u=sunita' },
        { id: 3, schoolId: 1, name: 'Rajesh Kumar', email: 'rajesh@school.com', subject: 'Science', classes: ['10-B', '9-A', '8-B'], phone: '9876543302', experience: '15 years', qualification: 'M.Sc, Ph.D', status: 'active', staffType: 'teaching', department: 'Science', avatar: 'https://i.pravatar.cc/150?u=rajesh' },
    ],

    // --- Classes (legacy flat array - kept for backward compat) ---
    classes: ['8-A', '8-B', '9-A', '9-B', '10-A', '10-B'],

    // --- Per-School Classes Mapping ---
    schoolClasses: {
        1: ['8-A', '8-B', '9-A', '9-B', '10-A', '10-B'],  // Springfield
        2: ['6-A', '6-B', '7-A', '7-B', '8-A'],             // Greenwood
        3: ['LKG', 'UKG', '1-A', '1-B', '2-A'],             // Sunrise
    },

    // --- Subjects (School Level) ---
    subjects: [
        { id: 1, name: 'Mathematics', code: 'MATH', type: 'Core' },
        { id: 2, name: 'English', code: 'ENG', type: 'Core' },
        { id: 3, name: 'Science', code: 'SCI', type: 'Core' },
        { id: 4, name: 'Hindi', code: 'HIN', type: 'Core' },
        { id: 5, name: 'Social Studies', code: 'SST', type: 'Core' },
        { id: 6, name: 'Computer Science', code: 'CS', type: 'Elective' },
        { id: 7, name: 'Physical Education', code: 'PE', type: 'Non-Academic' },
        { id: 8, name: 'Dance', code: 'DNCE', type: 'Arts' }
    ],

    // --- Class-wise Subjects Mapping ---
    classSubjects: {
        '10-A': ['Mathematics', 'English', 'Science', 'Hindi', 'Social Studies', 'Computer Science'],
        '10-B': ['Mathematics', 'English', 'Science', 'Hindi', 'Social Studies', 'Computer Science'],
        '9-A': ['Mathematics', 'English', 'Science', 'Hindi', 'Social Studies', 'Computer Science'],
        '9-B': ['Mathematics', 'English', 'Science', 'Hindi', 'Social Studies'],
        '8-A': ['Mathematics', 'English', 'Science', 'Hindi', 'Social Studies'],
        '8-B': ['Mathematics', 'English', 'Science', 'Hindi', 'Social Studies']},

    // --- Class Fees Configuration ---
    classFees: {
        '10-A': { academic: 45000, books: 5000, uniform: 2000, sports: 1000 },
        '10-B': { academic: 45000, books: 5000, uniform: 2000, sports: 1000 },
        '9-A': { academic: 40000, books: 4500, uniform: 2000, sports: 1000 },
        '9-B': { academic: 40000, books: 4500, uniform: 2000, sports: 1000 },
        '8-A': { academic: 35000, books: 4000, uniform: 1500, sports: 1000 },
        '8-B': { academic: 35000, books: 4000, uniform: 1500, sports: 1000 }},

    // --- Fees (each has schoolId) ---
    fees: [
        { id: 1, schoolId: 1, studentId: 1, studentName: 'Ananya Singh', class: '10-A', totalFee: 45000, paid: 45000, due: 0, status: 'paid', date: '2026-01-10', receipt: 'RCP-001', remarks: 'Annual Academic Fee' },
        { id: 2, schoolId: 1, studentId: 2, studentName: 'Rohan Mehta', class: '10-A', totalFee: 45000, paid: 30000, due: 15000, status: 'partial', date: '2026-01-12', receipt: 'RCP-002', remarks: 'Installment 1' },
        { id: 3, schoolId: 1, studentId: 3, studentName: 'Priya Patel', class: '10-B', totalFee: 45000, paid: 45000, due: 0, status: 'paid', date: '2026-01-08', receipt: 'RCP-003', remarks: 'Full Payment' },
        { id: 4, schoolId: 1, studentId: 4, studentName: 'Arjun Reddy', class: '10-B', totalFee: 45000, paid: 0, due: 45000, status: 'unpaid', date: '-', receipt: '-', remarks: '' },
        { id: 5, schoolId: 1, studentId: 5, studentName: 'Sneha Gupta', class: '9-A', totalFee: 40000, paid: 40000, due: 0, status: 'paid', date: '2026-01-05', receipt: 'RCP-005', remarks: 'Full Payment' },
    ],

    // --- Fee Payments (History) ---
    feePayments: [
        { id: 1, schoolId: 1, studentId: 1, feeId: 1, amount: 45000, paymentMethod: 'Cash', date: '2026-01-10', receipt: 'RCP-001', remarks: 'Annual Academic Fee' },
        { id: 2, schoolId: 1, studentId: 2, feeId: 2, amount: 30000, paymentMethod: 'UPI', date: '2026-01-12', receipt: 'RCP-002', remarks: 'Installment 1' },
        { id: 3, schoolId: 1, studentId: 3, feeId: 3, amount: 45000, paymentMethod: 'Online Transfer', date: '2026-01-08', receipt: 'RCP-003', remarks: 'Full Payment' },
        { id: 4, schoolId: 1, studentId: 5, feeId: 5, amount: 40000, paymentMethod: 'Cash', date: '2026-01-05', receipt: 'RCP-005', remarks: 'Full Payment' },
    ],

    // --- Exams (New Structure) ---
    exams: [
        { 
            id: 1, 
            name: 'Mid-Term Exam', 
            type: 'Mid-Term', 
            class: '10-A', 
            date: '2026-01-15', 
            status: 'completed',
            subjects: [
                { name: 'Mathematics', maxMarks: 100 },
                { name: 'English', maxMarks: 100 }
            ],
            results: [
                { studentId: 1, studentName: 'Ananya Singh', marks: { 'Mathematics': 92, 'English': 88 }, total: 180, maxTotal: 200, percentage: 90.0, grade: 'A', classRank: 1 },
                { studentId: 2, studentName: 'Rohan Mehta', marks: { 'Mathematics': 78, 'English': 72 }, total: 150, maxTotal: 200, percentage: 75.0, grade: 'B', classRank: 2 }
            ]
        }
    ],

    announcements: [
        { id: 1, schoolId: 1, title: 'Annual Sports Day', message: 'Annual Sports Day will be held on March 5, 2026.', author: 'School Admin', date: '2026-02-20', priority: 'high' }
    ],

    notifications: [
        { id: 1, title: 'New Admission', message: 'Arjun Reddy joined Class 10-B', time: '2 mins ago', type: 'info', icon: 'person-plus', read: false },
        { id: 2, title: 'Fee Payment', message: 'Ananya Singh paid ₹45,000', time: '1 hour ago', type: 'success', icon: 'check-circle', read: true },
        { id: 3, title: 'System Update', message: 'New exam features added', time: '1 day ago', type: 'warning', icon: 'exclamation-triangle', read: true }
    ],

    attendance: {
        records: [
            { studentId: 1, name: 'Ananya Singh', present: true },
            { studentId: 2, name: 'Rohan Mehta', present: true },
            { studentId: 3, name: 'Priya Patel', present: false },
            { studentId: 4, name: 'Arjun Reddy', present: true },
            { studentId: 5, name: 'Sneha Gupta', present: true }
        ]
    },

    attendanceTrend: [92, 94, 91, 88, 95, 93, 90, 89, 92, 94, 96, 95, 93, 91, 90, 92, 94, 95, 97, 96, 94, 92, 93, 95, 94, 92, 91, 93, 95, 94],

    marks: [
        { studentId: 1, studentName: 'Ananya Singh', class: '10-A', math: 92, english: 88, science: 94, hindi: 85, social: 90, cs: 96, total: 545, percentage: 90.8, rank: 1 },
        { studentId: 3, studentName: 'Priya Patel', class: '10-B', math: 88, english: 85, science: 90, hindi: 82, social: 85, cs: 92, total: 522, percentage: 87.0, rank: 2 },
        { studentId: 5, studentName: 'Sneha Gupta', class: '9-A', math: 85, english: 82, science: 88, hindi: 80, social: 82, cs: 90, total: 507, percentage: 84.5, rank: 3 },
        { studentId: 2, studentName: 'Rohan Mehta', class: '10-A', math: 78, english: 75, science: 80, hindi: 72, social: 75, cs: 82, total: 462, percentage: 77.0, rank: 4 },
        { studentId: 4, studentName: 'Arjun Reddy', class: '10-B', math: 72, english: 70, science: 75, hindi: 68, social: 70, cs: 78, total: 433, percentage: 72.2, rank: 5 }
    ],

    homework: [
        { id: 1, title: 'Algebra Equations', subject: 'Mathematics', class: '10-A', dueDate: '2024-04-10', submitted: 28, total: 32, status: 'partially-submitted' },
        { id: 2, title: 'English Essay: My Vision', subject: 'English', class: '10-B', dueDate: '2024-04-12', submitted: 30, total: 30, status: 'submitted' },
        { id: 3, title: 'Physics: Laws of Motion', subject: 'Science', class: '9-A', dueDate: '2024-04-08', submitted: 0, total: 35, status: 'pending' }
    ],

    schedule: [
        { time: '08:30 AM', subject: 'Mathematics', class: '10-A', room: 'Room 101' },
        { time: '09:30 AM', subject: 'English', class: '10-B', room: 'Room 102' },
        { time: '10:30 AM', subject: 'Free Period', class: '-', room: 'Staff Room' },
        { time: '11:00 AM', subject: 'Science', class: '9-A', room: 'Lab 1' },
        { time: '12:00 PM', subject: 'Lunch Break', class: '-', room: 'Cafeteria' },
        { time: '01:00 PM', subject: 'Social Studies', class: '10-A', room: 'Room 101' }
    ]
};

// ── Multi-Tenancy Helpers ─────────────────────────────────────
function getMySchoolId() {
    const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
    return user.schoolId || 1;
}

function getMyClasses() {
    const sid = getMySchoolId();
    if (MockData.schoolClasses && MockData.schoolClasses[sid]) {
        return MockData.schoolClasses[sid];
    }
    return MockData.classes; // fallback
}

function getMyStudents() {
    const sid = getMySchoolId();
    return MockData.students.filter(s => s.schoolId === sid || !s.schoolId);
}

function getMyTeachers() {
    const sid = getMySchoolId();
    return MockData.teachers.filter(t => t.schoolId === sid || !t.schoolId);
}

function getMyFees() {
    const sid = getMySchoolId();
    return MockData.fees.filter(f => f.schoolId === sid || !f.schoolId);
}

function getMyFeePayments() {
    const sid = getMySchoolId();
    return MockData.feePayments.filter(f => f.schoolId === sid || !f.schoolId);
}

/**
 * Persists the current MockData state to localStorage
 */
function persistMockData() {
    localStorage.setItem('schoolsync_mock_data', JSON.stringify(MockData));
}

/**
 * Loads persisted MockData from localStorage if available
 */
function loadPersistedData() {
    const saved = localStorage.getItem('schoolsync_mock_data');
    if (saved) {
        try {
            const data = JSON.parse(saved);
            // Replace MockData properties with saved ones
            Object.keys(data).forEach(key => {
                MockData[key] = data[key];
            });
            console.log('[SchoolSync] Persisted data loaded successfully.');
        } catch (e) {
            console.warn('[SchoolSync] Failed to parse persisted MockData.', e);
        }
    }
}

// Initialize persistence on load
loadPersistedData();
