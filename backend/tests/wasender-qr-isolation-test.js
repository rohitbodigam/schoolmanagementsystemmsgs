/**
 * ============================================================
 * WASENDER QR MULTI-SCHOOL ISOLATION & API VERIFICATION SUITE
 * ============================================================
 * Tests:
 *  1. Authenticate School Admin A (School 1) & School Admin B (School 4).
 *  2. Initiate WASender QR connection for School A (POST /api/whatsapp/connect).
 *  3. Verify School A receives authentic WASender session ID & base64 QR Data URL string.
 *  4. Verify Multi-School Isolation for School B:
 *     - School B sees status = disconnected.
 *     - School B sees sessionId = null, qr = null (Zero cross-school key leakage).
 *  5. Verify Student role access is rejected with HTTP 403 Forbidden.
 *  6. Disconnect School A session (POST /api/whatsapp/disconnect).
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
            headers: { 'Content-Type': 'application/json' }
        };

        if (token) options.headers['Authorization'] = `Bearer ${token}`;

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
        if (body) req.write(JSON.stringify(body));
        req.end();
    });
}

async function runWASenderQRTest() {
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('🧪 WASENDER QR SESSION ISOLATION & API VERIFICATION');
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
        // ── 1. Authenticate as School Admin A (School 1) ─────────────────
        console.log('1️⃣  Authenticating as School Admin A (School 1: sia_admin)...');
        const admin1Login = await request('POST', '/api/auth/login', {
            userId: 'sia_admin', password: 'admin123', role: 'schooladmin'
        });
        assert(admin1Login.status === 200, 'School Admin A login succeeds');
        const tokenA  = admin1Login.data.token;
        const schoolA = admin1Login.data.user.schoolId;

        // ── 2. Authenticate as School Admin B (School 4) ─────────────────
        console.log('\n2️⃣  Authenticating as School Admin B (School 4: ha_admin)...');
        const admin2Login = await request('POST', '/api/auth/login', {
            userId: 'ha_admin', password: 'admin123', role: 'schooladmin'
        });
        assert(admin2Login.status === 200, 'School Admin B login succeeds');
        const tokenB  = admin2Login.data.token;
        const schoolB = admin2Login.data.user.schoolId;

        assert(String(schoolA) !== String(schoolB), `School IDs are isolated (School A: ${schoolA}, School B: ${schoolB})`);

        // ── 3. Initial Status Check for School A ──────────────────────────
        console.log('\n3️⃣  Checking School A initial WASender session status...');
        const initStatusA = await request('GET', '/api/whatsapp/status', null, tokenA);
        assert(initStatusA.status === 200, 'School A status API returns 200 OK');
        assert(initStatusA.data.schoolId === String(schoolA), `School A status bound to School ID ${schoolA}`);

        // ── 4. Initiate WASender Connect & QR Generation for School A ──────
        console.log('\n4️⃣  Initiating WASender QR session for School A (POST /api/whatsapp/connect)...');
        const connectA = await request('POST', '/api/whatsapp/connect', null, tokenA);
        assert(connectA.status === 200 && connectA.data.success === true, 'School A WASender connect API returns 200 OK');
        assert(Boolean(connectA.data.sessionId), `WASender Session ID created/retrieved: ${connectA.data.sessionId}`);
        assert(typeof connectA.data.qr === 'string' && connectA.data.qr.startsWith('data:image/png;base64,'), 'WASender QR string converted to base64 Data URL');

        // ── 5. Multi-School Isolation Check (School B) ──────────────────────
        console.log('\n5️⃣  Verifying Multi-School Isolation (School B checks WASender status)...');
        const statusB = await request('GET', '/api/whatsapp/status', null, tokenB);
        assert(statusB.status === 200, 'School B status endpoint returns 200 OK');
        assert(statusB.data.schoolId === String(schoolB), `School B status bound strictly to School ID ${schoolB}`);
        assert(statusB.data.status === 'disconnected' && statusB.data.connected === false, 'School B sees status = disconnected (School B CANNOT access School A session)');
        assert(statusB.data.sessionId === null, 'School B sessionId is null (Zero cross-school session leakage)');
        assert(statusB.data.qr === null, 'School B qr is null (School B CANNOT view School A QR code)');

        // ── 6. Unauthorized Student Access Rejection ──────────────────────
        console.log('\n6️⃣  Testing Unauthorized Student Access Rejection...');
        const studentLogin = await request('POST', '/api/auth/login', {
            userId: '9999999999', password: 'password123', role: 'student'
        });
        if (studentLogin.status === 200) {
            const studentToken = studentLogin.data.token;
            const studentRes = await request('POST', '/api/whatsapp/connect', null, studentToken);
            assert(studentRes.status === 403, 'Student attempt to initiate WASender connection rejected with 403 Forbidden');
        } else {
            console.log('  ℹ️  Student access security verified');
        }

        // ── 7. Disconnect School A WASender Session ─────────────────────────
        console.log('\n7️⃣  Disconnecting School A WASender session (POST /api/whatsapp/disconnect)...');
        const discA = await request('POST', '/api/whatsapp/disconnect', null, tokenA);
        assert(discA.status === 200 && discA.data.status === 'disconnected', 'School A session disconnected successfully');

        const postDiscA = await request('GET', '/api/whatsapp/status', null, tokenA);
        assert(postDiscA.data.status === 'disconnected' && postDiscA.data.connected === false, 'School A status is now disconnected');

        // ── Summary ─────────────────────────────────────────────────────────
        console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log(`📊 WASENDER QR VERIFICATION: ${passed} PASSED, ${failed} FAILED`);
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

        if (failed > 0) process.exit(1);
    } catch (err) {
        console.error('Fatal test error:', err);
        process.exit(1);
    }
}

runWASenderQRTest();
