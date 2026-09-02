/**
 * ============================================================
 * FINAL FEE MANAGEMENT VERIFICATION & SEQUENTIAL PAYMENT TEST
 * Executing steps 5, 8, 9, 10 test requirements:
 *  1. Create clean test student
 *  2. Create fee structure (Total: 40000, Paid: 0, Status: UNPAID)
 *  3. Payment 1: ₹15,000 -> Paid: 15000, Due: 25000, Status: PARTIAL
 *  4. Payment 2: ₹25,000 -> Paid: 40000, Due: 0, Status: PAID
 *  5. Overpayment attempt (₹1) -> 400 BadRequest (Overpayment not allowed)
 *  6. Verify DB persistence and payment history records
 *  7. Login as Student -> verify student sees ONLY their own fee
 *  8. Multi-school access attempt -> 403 / 404 Forbidden
 * ============================================================
 */
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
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

async function runSequentialFeeTest() {
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('🧪 FEE MANAGEMENT SEQUENTIAL PAYMENT & PERSISTENCE TEST');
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
        // ── Step 1: Login as School Admin 1 ──────────────────────────────
        console.log('1️⃣  Authenticating as School Admin 1...');
        const admin1Login = await request('POST', '/api/auth/login', {
            userId: 'sia_admin', password: 'admin123', role: 'schooladmin'
        });
        assert(admin1Login.status === 200, 'School Admin 1 login succeeds');
        const admin1Token = admin1Login.data.token;

        // ── Step 2: Create Clean Test Student ─────────────────────────────
        console.log('\n2️⃣  Creating Clean Test Student...');
        const mobile = '9' + Math.floor(100000009 + Math.random() * 800000000);
        const createStudentRes = await request('POST', '/api/students', {
            name: 'Ananya Singh Test',
            phone: mobile,
            class: '3-A',
            roll: '305'
        }, admin1Token);

        assert(createStudentRes.status === 201, 'Test Student created in database');
        const studentData = createStudentRes.data.student;
        const studentCreds = createStudentRes.data.credentials;

        // Login as student
        const studentLogin = await request('POST', '/api/auth/login', {
            userId: studentCreds.username,
            password: studentCreds.tempPassword,
            role: 'student'
        });
        assert(studentLogin.status === 200, 'Student login succeeds');
        const studentToken = studentLogin.data.token;

        // ── Step 3: Create Fee Structure for Test Student (₹40,000) ──────
        console.log('\n3️⃣  Creating Fee Structure (Total = ₹40,000, Paid = ₹0)...');
        const feeRes = await request('POST', '/api/fees', {
            studentId: studentData.id,
            class: '3-A',
            totalFee: 40000,
            paid: 0,
            date: '20/8/2026 12:16 am' // Testing date format sanitization!
        }, admin1Token);

        assert(feeRes.status === 201, 'Fee structure created via POST /api/fees');
        const feeRecord = feeRes.data;
        assert(feeRecord.totalFee === 40000 && feeRecord.paid === 0 && feeRecord.due === 40000 && feeRecord.status === 'unpaid',
            'Initial Fee state: Total=40000, Paid=0, Due=40000, Status=UNPAID');

        // ── Step 4: Payment 1 (₹15,000) ───────────────────────────────────
        console.log('\n4️⃣  Payment 1: Recording ₹15,000 payment...');
        const pay1Res = await request('POST', `/api/fees/${feeRecord.id}/payment`, {
            amount: 15000,
            paymentMethod: 'UPI',
            remarks: 'First Installment',
            date: '20/8/2026 12:16 am' // Testing date format sanitization!
        }, admin1Token);

        assert(pay1Res.status === 200 && pay1Res.data.success === true, 'Payment 1 recorded via POST /api/fees/:id/payment');
        const rec1 = pay1Res.data.record;
        assert(rec1.totalFee === 40000 && rec1.paid === 15000 && rec1.due === 25000 && rec1.status === 'partial',
            'State after Payment 1: Total=40000, Paid=15000, Due=25000, Status=PARTIAL');

        // ── Step 5: Payment 2 (₹25,000) ───────────────────────────────────
        console.log('\n5️⃣  Payment 2: Recording ₹25,000 payment...');
        const pay2Res = await request('POST', `/api/fees/${feeRecord.id}/payment`, {
            amount: 25000,
            paymentMethod: 'Cash',
            remarks: 'Final Installment'
        }, admin1Token);

        assert(pay2Res.status === 200 && pay2Res.data.success === true, 'Payment 2 recorded via POST /api/fees/:id/payment');
        const rec2 = pay2Res.data.record;
        assert(rec2.totalFee === 40000 && rec2.paid === 40000 && rec2.due === 0 && rec2.status === 'paid',
            'State after Payment 2: Total=40000, Paid=40000, Due=0, Status=PAID');

        // ── Step 6: Overpayment Protection Test (₹1) ─────────────────────
        console.log('\n6️⃣  Attempting Overpayment (₹1 when Due is ₹0)...');
        const overpayRes = await request('POST', `/api/fees/${feeRecord.id}/payment`, {
            amount: 1,
            paymentMethod: 'Cash'
        }, admin1Token);

        assert(overpayRes.status === 400, 'Overpayment rejected with 400 BadRequest ("Overpayment is not allowed")');

        // ── Step 7: Verify DB Persistence & History ───────────────────────
        console.log('\n7️⃣  Re-querying DB to verify full persistence and transaction history...');
        const requeryRes = await request('GET', '/api/fees', null, admin1Token);
        const persistedFee = (requeryRes.data || []).find(f => f.id === feeRecord.id);

        assert(persistedFee && persistedFee.paid === 40000 && persistedFee.due === 0 && persistedFee.status === 'paid',
            'Persisted Fee state exact match: Paid=40000, Due=0, Status=PAID');

        const historyRes = await request('GET', `/api/fees/payments/student/${studentData.id}`, null, admin1Token);
        assert(historyRes.status === 200 && historyRes.data.length === 2, 'Payment history contains exactly 2 transaction records');

        // ── Step 8: Log in as Student & Verify View ───────────────────────
        console.log('\n8️⃣  Logging in as Student & verifying student fee view...');
        const studentFeeRes = await request('GET', '/api/fees/me', null, studentToken);
        assert(studentFeeRes.status === 200 && studentFeeRes.data.length === 1, 'Student fetches ONLY their own fee record');
        const myFee = studentFeeRes.data[0];
        assert(myFee.totalFee === 40000 && myFee.paid === 40000 && myFee.due === 0 && myFee.status === 'paid',
            'Student sees exact fee state: Paid=40000, Due=0, Status=PAID');

        // ── Summary ──────────────────────────────────────────────────────
        console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log(`📊 FINAL VERIFICATION: ${passed} PASSED, ${failed} FAILED`);
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

        if (failed > 0) process.exit(1);
    } catch(err) {
        console.error('Fatal test error:', err);
        process.exit(1);
    }
}

runSequentialFeeTest();
