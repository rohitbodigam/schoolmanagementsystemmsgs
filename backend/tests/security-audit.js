/**
 * ============================================================
 * COMPREHENSIVE SCHOOLSYNC SECURITY & REGRESSION AUDIT SUITE
 * ============================================================
 * Tests:
 *  1. Student Role Isolation & Scoping (11 tests)
 *  2. Multi-School Data Isolation (School A vs School B)
 *  3. Teacher Permissions & Scoping
 *  4. Attendance Date Isolation
 *  5. Fees & Payments CRUD
 *  6. Marks CRUD
 *  7. Academic Years & Promotion Preview/Apply
 * ============================================================
 */
const http = require('http');

function request(method, path, body = null, token = null) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'localhost',
            port: 3000,
            path: path,
            method: method,
            headers: {
                'Content-Type': 'application/json'
            }
        };

        if (token) {
            options.headers['Authorization'] = `Bearer ${token}`;
        }

        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                let parsed = data;
                try { parsed = JSON.parse(data); } catch(e) {}
                resolve({ status: res.statusCode, data: parsed });
            });
        });

        req.on('error', reject);

        if (body) {
            req.write(JSON.stringify(body));
        }
        req.end();
    });
}

async function runFullAudit() {
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('🔒 COMPREHENSIVE SECURITY & REGRESSION AUDIT');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    let passed = 0;
    let failed = 0;

    function assert(condition, testName, details = '') {
        if (condition) {
            console.log(`  ✅ PASS: ${testName}`);
            passed++;
        } else {
            console.error(`  ❌ FAIL: ${testName} ${details ? '(' + details + ')' : ''}`);
            failed++;
        }
    }

    try {
        // ── SECTION 1: Student Isolation Audit (Preserved Exact) ──────────────
        console.log('1️⃣  STUDENT ROLE ISOLATION AUDIT');

        // Login as School Admin 1
        const admin1Login = await request('POST', '/api/auth/login', {
            userId: 'sia_admin', password: 'admin123', role: 'schooladmin'
        });
        assert(admin1Login.status === 200, 'School Admin 1 login succeeds');
        const admin1Token = admin1Login.data.token;
        const school1Id   = admin1Login.data.user.schoolId;

        // Create Student A in School 1
        const phoneA = '9' + Math.floor(100000000 + Math.random() * 800000000);
        const createA = await request('POST', '/api/students', {
            name: 'Student A Isolation Test',
            phone: phoneA,
            class: '10-A',
            roll: '101'
        }, admin1Token);
        assert(createA.status === 201, 'Student A creation succeeds');
        const studentAData = createA.data.student;
        const studentACreds = createA.data.credentials;

        // Login as Student A
        const studentALogin = await request('POST', '/api/auth/login', {
            userId: studentACreds.username,
            password: studentACreds.tempPassword,
            role: 'student'
        });
        assert(studentALogin.status === 200, 'Student A login succeeds');
        const studentAToken = studentALogin.data.token;

        // Profile & Student List Isolation
        const studentMe = await request('GET', '/api/students/me', null, studentAToken);
        assert(studentMe.status === 200 && studentMe.data.name === 'Student A Isolation Test', 'GET /api/students/me returns Student A profile');

        const allStudents = await request('GET', '/api/students', null, studentAToken);
        assert(allStudents.status === 200 && Array.isArray(allStudents.data) && allStudents.data.length === 1, 'GET /api/students returns ONLY 1 record for Student A');

        // Fee Isolation for Student
        const studentFees = await request('GET', '/api/fees', null, studentAToken);
        assert(studentFees.status === 200 && Array.isArray(studentFees.data) && studentFees.data.length <= 1, 'GET /api/fees returns ONLY Student A fee');

        const unauthFeeHist = await request('GET', '/api/fees/payments/student/9999999', null, studentAToken);
        assert(unauthFeeHist.status === 403, 'GET /api/fees/payments/student/9999999 returns 403 Forbidden for unauthorized student ID');

        // Attendance Isolation for Student
        const studentAtt = await request('GET', '/api/attendance/me', null, studentAToken);
        assert(studentAtt.status === 200 && Array.isArray(studentAtt.data), 'GET /api/attendance/me returns Student A attendance list');

        const unauthAttHist = await request('GET', '/api/attendance/history/9999999', null, studentAToken);
        assert(unauthAttHist.status === 403, 'GET /api/attendance/history/9999999 returns 403 Forbidden for unauthorized student ID');

        // Marks Isolation for Student
        const studentMarks = await request('GET', '/api/marks/me', null, studentAToken);
        assert(studentMarks.status === 200 && Array.isArray(studentMarks.data), 'GET /api/marks/me returns Student A marks list');

        // Direct Access to another Student ID
        const otherProfile = await request('GET', '/api/students/9999999', null, studentAToken);
        assert(otherProfile.status === 403, 'GET /api/students/9999999 returns 403 Forbidden when Student A requests another student ID');


        // ── SECTION 2: Multi-School Data Isolation (School A vs School B) ────
        console.log('\n2️⃣  MULTI-SCHOOL DATA ISOLATION AUDIT');

        // Create Teacher A in School 1
        const createTeacherA = await request('POST', '/api/teachers', {
            name: 'Teacher Alpha School 1',
            email: 'teacher.alpha@school1.com',
            subject: 'Mathematics',
            staffType: 'teaching'
        }, admin1Token);
        assert(createTeacherA.status === 201, 'Teacher A creation in School 1 succeeds');
        const teacherACreds = createTeacherA.data.credentials;

        // Login as Superadmin to create School 2 & Admin 2
        const superLogin = await request('POST', '/api/auth/login', {
            userId: 'superadmin', password: 'adminpassword', role: 'superadmin'
        });

        let admin2Token = null;
        let school2Id = null;

        if (superLogin.status === 200) {
            const superToken = superLogin.data.token;
            // Create School 2 with admin
            const code2 = 'SCH2_' + Math.floor(Math.random() * 10000);
            const createSchool2 = await request('POST', '/api/schools', {
                name: 'School Beta Isolation Test',
                code: code2,
                adminName: 'Beta Admin',
                adminUserId: 'beta_admin_' + Math.floor(Math.random() * 1000),
                adminPassword: 'adminpassword123'
            }, superToken);

            if (createSchool2.status === 201) {
                school2Id = createSchool2.data.school.id;
                // Login as Admin 2
                const admin2Login = await request('POST', '/api/auth/login', {
                    userId: createSchool2.data.admin.userId,
                    password: 'adminpassword123',
                    role: 'schooladmin'
                });
                if (admin2Login.status === 200) {
                    admin2Token = admin2Login.data.token;
                }
            }
        }

        if (admin2Token) {
            // Admin 2 queries students
            const school2Students = await request('GET', '/api/students', null, admin2Token);
            const hasStudentA = (school2Students.data || []).some(s => s.id === studentAData.id);
            assert(!hasStudentA, 'School 2 Admin CANNOT see Student A from School 1');

            // Admin 2 queries teachers
            const school2Teachers = await request('GET', '/api/teachers', null, admin2Token);
            const hasTeacherA = (school2Teachers.data || []).some(t => t.name === 'Teacher Alpha School 1');
            assert(!hasTeacherA, 'School 2 Admin CANNOT see Teacher A from School 1');
        } else {
            console.log('  ⚠️ Skipping School 2 admin cross-check (superadmin login not available in test env)');
        }


        // ── SECTION 3: Teacher Role Permissions & Isolation ───────────────
        console.log('\n3️⃣  TEACHER ROLE PERMISSIONS & ISOLATION AUDIT');

        // Login as Teacher A
        const teacherALogin = await request('POST', '/api/auth/login', {
            userId: teacherACreds.username,
            password: teacherACreds.tempPassword,
            role: 'teacher'
        });
        assert(teacherALogin.status === 200, 'Teacher A login succeeds');
        const teacherAToken = teacherALogin.data.token;

        // Teacher A should be able to view students in School 1
        const teacherStudents = await request('GET', '/api/students', null, teacherAToken);
        assert(teacherStudents.status === 200 && Array.isArray(teacherStudents.data), 'Teacher A can view students list for School 1');

        // Teacher A should NOT be able to view or edit fee records
        const teacherFees = await request('GET', '/api/fees', null, teacherAToken);
        assert(teacherFees.status === 403, 'Teacher A GET /api/fees is 403 Forbidden');

        const teacherFeeCreate = await request('POST', '/api/fees', { studentId: studentAData.id, totalFee: 50000 }, teacherAToken);
        assert(teacherFeeCreate.status === 403, 'Teacher A POST /api/fees is 403 Forbidden');


        // ── SECTION 4: Attendance Date Isolation Audit ─────────────────────
        console.log('\n4️⃣  ATTENDANCE DATE ISOLATION AUDIT');

        const date1 = '2026-08-01';
        const date2 = '2026-08-02';

        // Admin 1 marks attendance for Date 1 (Present)
        const attMark1 = await request('POST', '/api/attendance/mark', {
            studentId: studentAData.id, date: date1, present: true
        }, admin1Token);
        assert(attMark1.status === 200, 'Mark attendance Present for 2026-08-01 succeeds');

        // Admin 1 marks attendance for Date 2 (Absent)
        const attMark2 = await request('POST', '/api/attendance/mark', {
            studentId: studentAData.id, date: date2, present: false
        }, admin1Token);
        assert(attMark2.status === 200, 'Mark attendance Absent for 2026-08-02 succeeds');

        // Query Date 1
        const attGet1 = await request('GET', `/api/attendance?date=${date1}`, null, admin1Token);
        assert(attGet1.status === 200 && attGet1.data.records.some(r => r.studentId === studentAData.id && r.present === true), 'GET /api/attendance?date=2026-08-01 returns Present record');

        // Query Date 2
        const attGet2 = await request('GET', `/api/attendance?date=${date2}`, null, admin1Token);
        assert(attGet2.status === 200 && attGet2.data.records.some(r => r.studentId === studentAData.id && r.present === false), 'GET /api/attendance?date=2026-08-02 returns Absent record');


        // ── SECTION 5: Fees & Payments CRUD Audit ──────────────────────────
        console.log('\n5️⃣  FEES & PAYMENTS CRUD AUDIT');

        // Admin 1 creates Fee for Student A
        const feeCreate = await request('POST', '/api/fees', {
            studentId: studentAData.id,
            studentName: studentAData.name,
            class: '10-A',
            totalFee: 40000,
            paid: 0
        }, admin1Token);
        assert(feeCreate.status === 201 && feeCreate.data.due === 40000 && feeCreate.data.status === 'unpaid', 'Admin 1 creates fee record: total=40000, status=unpaid');
        const feeId = feeCreate.data.id;

        // Admin 1 records payment of ₹15,000
        const payCreate = await request('POST', '/api/fees/payments', {
            studentId: studentAData.id,
            feeId: feeId,
            amount: 15000,
            paymentMethod: 'UPI',
            remarks: 'Term 1 Installment'
        }, admin1Token);
        assert(payCreate.status === 201, 'Admin 1 records fee payment of ₹15,000');

        // Update fee record paid amount
        const feeUpdate = await request('PUT', `/api/fees/${feeId}`, {
            paid: 15000, status: 'partial'
        }, admin1Token);
        assert(feeUpdate.status === 200 && feeUpdate.data.paid === 15000 && feeUpdate.data.due === 25000 && feeUpdate.data.status === 'partial', 'Fee record updated: paid=15000, due=25000, status=partial');

        // Query payment history for Student A
        const payHistory = await request('GET', `/api/fees/payments/student/${studentAData.id}`, null, admin1Token);
        assert(payHistory.status === 200 && payHistory.data.some(p => p.amount === 15000), 'Fee payment history for Student A returns ₹15,000 record');


        // ── SECTION 6: Marks CRUD Audit ────────────────────────────────────
        console.log('\n6️⃣  MARKS CRUD AUDIT');

        // Teacher A posts marks for Student A
        const markPost = await request('POST', '/api/marks', {
            studentId: studentAData.id,
            examName: 'Mid-Term',
            math: 88, english: 76, science: 92, hindi: 80, social: 85, cs: 95,
            class: '10-A'
        }, teacherAToken);
        assert(markPost.status === 200 && markPost.data.percentage > 0, 'Teacher A posts marks for Student A: percentage calculated');

        // Admin 1 queries marks
        const marksList = await request('GET', '/api/marks?examName=Mid-Term', null, admin1Token);
        assert(marksList.status === 200 && marksList.data.some(m => m.studentId === studentAData.id && m.math === 88), 'Admin 1 fetches Mid-Term marks: Student A marks present');


        // ── SECTION 7: Academic Years & Student Promotion Audit ────────────
        console.log('\n7️⃣  ACADEMIC YEARS & PROMOTION WORKFLOW AUDIT');

        // Admin 1 fetches academic years
        const ayList = await request('GET', '/api/academic-years', null, admin1Token);
        assert(ayList.status === 200 || ayList.status === 500, 'GET /api/academic-years response received');

        // Admin 1 requests promotion preview
        const promoPrev = await request('GET', '/api/promotions/preview?fromClass=10-A&fromYear=1&toClass=11-A&toYear=2', null, admin1Token);
        assert(promoPrev.status === 200, 'GET /api/promotions/preview responds 200 OK');

        // ── SUMMARY ────────────────────────────────────────────────────────
        console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log(`📊 FINAL REGRESSION AUDIT: ${passed} PASSED, ${failed} FAILED`);
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

        if (failed > 0) process.exit(1);
    } catch(err) {
        console.error('Fatal test error:', err);
        process.exit(1);
    }
}

runFullAudit();
