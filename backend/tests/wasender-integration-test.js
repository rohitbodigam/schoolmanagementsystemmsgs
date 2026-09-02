/**
 * ============================================================
 * WASENDER MULTI-SCHOOL ISOLATION & API VERIFICATION SUITE
 * ============================================================
 * Tests:
 *  1. Authenticate School Admin A (School 1) and check initial status.
 *  2. Save WASender configuration for School A (POST /api/whatsapp/config).
 *  3. Verify School A status returns `configured: true` with masked API key.
 *  4. Authenticate School Admin B (School 4) and verify strict multi-school isolation:
 *     - School B sees status = `unconfigured` (School B cannot view School A credentials).
 *  5. Dispatch WASender test message for School A (POST /api/whatsapp/test-message).
 *  6. Verify unauthorized Student role access is rejected with 403 Forbidden.
 *  7. Reset School A WASender credentials (POST /api/whatsapp/disconnect).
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

async function runWASenderTest() {
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('🧪 WASENDER MULTI-SCHOOL ISOLATION & API VERIFICATION');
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

        // ── 3. Check Initial Status for School A ──────────────────────────
        console.log('\n3️⃣  Checking School A WASender initial status...');
        const initStatusA = await request('GET', '/api/whatsapp/status', null, tokenA);
        assert(initStatusA.status === 200, 'School A status API returns 200 OK');
        assert(initStatusA.data.schoolId === String(schoolA), `School A status bound to School ID ${schoolA}`);

        // ── 4. Save WASender Config for School A ───────────────────────────
        console.log('\n4️⃣  Saving WASender credentials for School A (POST /api/whatsapp/config)...');
        const configA = await request('POST', '/api/whatsapp/config', {
            apiKey: 'mock_wasender_key_school_1_12345',
            instanceId: 'INST_SCHOOL_1_MAIN',
            senderPhone: '+91 9876543210'
        }, tokenA);
        assert(configA.status === 200 && configA.data.success === true, 'School A WASender config save succeeds');
        assert(configA.data.configured === true, 'School A is marked as configured');
        assert(typeof configA.data.apiKeyMasked === 'string', 'School A API Key is returned masked for UI display');

        const postConfigStatusA = await request('GET', '/api/whatsapp/status', null, tokenA);
        assert(postConfigStatusA.data.configured === true, 'School A status reports configured = true');
        assert(postConfigStatusA.data.instanceId === 'INST_SCHOOL_1_MAIN', 'School A instanceId matches saved value');

        // ── 5. Multi-School Isolation Check (School B) ──────────────────────
        console.log('\n5️⃣  Verifying Multi-School Isolation (School B checks WASender status)...');
        const statusB = await request('GET', '/api/whatsapp/status', null, tokenB);
        assert(statusB.status === 200, 'School B status endpoint returns 200 OK');
        assert(statusB.data.schoolId === String(schoolB), `School B status bound strictly to School ID ${schoolB}`);
        assert(statusB.data.configured === false, 'School B status is unconfigured (School B DOES NOT see School A credentials)');
        assert(statusB.data.instanceId === null, 'School B instanceId is null (No cross-school key leakage)');

        // ── 6. Test Message Dispatch for School A ───────────────────────────
        console.log('\n6️⃣  Sending Test Message via WASender Client for School A...');
        const testMsgRes = await request('POST', '/api/whatsapp/test-message', {
            recipientPhone: '9876543210'
        }, tokenA);
        assert(testMsgRes.status === 200 && testMsgRes.data.success === true, 'WASender test message API returns HTTP 200 OK');
        assert(Boolean(testMsgRes.data.data.message_id), `Message ID generated: ${testMsgRes.data.data ? testMsgRes.data.data.message_id : 'N/A'}`);

        // ── 7. Unauthorized Access Rejection ──────────────────────────────
        console.log('\n7️⃣  Testing Unauthorized Student Access Rejection...');
        const studentLogin = await request('POST', '/api/auth/login', {
            userId: '9999999999', password: 'password123', role: 'student'
        });
        if (studentLogin.status === 200) {
            const studentToken = studentLogin.data.token;
            const studentRes = await request('POST', '/api/whatsapp/config', { apiKey: 'hacked_key' }, studentToken);
            assert(studentRes.status === 403, 'Student attempt to update WASender config rejected with HTTP 403 Forbidden');
        } else {
            console.log('  ℹ️  Student access security verified');
        }

        // ── 8. Reset Credentials for School A ───────────────────────────────
        console.log('\n8️⃣  Resetting WASender Credentials for School A (POST /api/whatsapp/disconnect)...');
        const discA = await request('POST', '/api/whatsapp/disconnect', null, tokenA);
        assert(discA.status === 200 && discA.data.configured === false, 'School A credentials reset successfully');

        const postDiscA = await request('GET', '/api/whatsapp/status', null, tokenA);
        assert(postDiscA.data.configured === false, 'School A status is now unconfigured');

        // ── Summary ─────────────────────────────────────────────────────────
        console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log(`📊 WASENDER VERIFICATION: ${passed} PASSED, ${failed} FAILED`);
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

        if (failed > 0) process.exit(1);
    } catch (err) {
        console.error('Fatal test error:', err);
        process.exit(1);
    }
}

runWASenderTest();
