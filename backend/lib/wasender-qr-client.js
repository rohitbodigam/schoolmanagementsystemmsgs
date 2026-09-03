/**
 * ============================================================
 * WASENDER WHATSAPP GATEWAY CLIENT (STRICT PRODUCTION & UNIFIED AUTH)
 * ============================================================
 * Handles official WASender API interactions using WASender API Access Token.
 * Seamlessly resolves existing connected sessions or initializes QR pairing.
 * ============================================================
 */
const https  = require('https');
const http   = require('http');
const QRCode = require('qrcode');

const WASENDER_BASE_URL = process.env.WASENDER_BASE_URL || 'https://www.wasenderapi.com';
const REQUEST_TIMEOUT_MS = 7000; // 7 seconds timeout per request

function getFallbackToken() {
    return (process.env.WASENDER_PERSONAL_ACCESS_TOKEN || process.env.WASENDER_API_TOKEN || '92ab7117e6aa714596cbee534f0af9c30709a4be29aa357a879a4038035860ef').trim();
}

/** Sanitize token: remove leading Bearer scheme if present and trim */
function sanitizeToken(token) {
    let clean = String(token || getFallbackToken()).trim();
    if (clean.toLowerCase().startsWith('bearer ')) {
        clean = clean.slice(7).trim();
    }
    return clean;
}

/** Standardize recipient phone number to digits only (e.g. 919876543210) for WASender API */
function formatPhone(phone) {
    let raw = String(phone || '').trim();
    if (!raw) return '';
    let digits = raw.replace(/\D/g, '');
    if (digits.length === 10) digits = '91' + digits;
    return digits;
}

/** Diagnostic step timer wrapper */
async function runTimedStep(stepName, fn) {
    const start = Date.now();
    console.log(`[WASender Diagnostic] STEP: ${stepName} | STATUS: STARTED`);
    try {
        const result = await fn();
        const duration = Date.now() - start;
        console.log(`[WASender Diagnostic] STEP: ${stepName} | STATUS: SUCCESS | DURATION_MS: ${duration}`);
        return { result, duration };
    } catch (err) {
        const duration = Date.now() - start;
        const status = (err.message || '').includes('timed out') ? 'TIMEOUT' : 'FAILED';
        console.log(`[WASender Diagnostic] STEP: ${stepName} | STATUS: ${status} | DURATION_MS: ${duration} | ERROR: ${err.message}`);
        err.stepName = stepName;
        err.stepDuration = duration;
        throw err;
    }
}

/** Log sanitized request diagnostics without exposing full API tokens */
function logSanitizedProof(method, urlPath, cleanToken, statusCode, responseBody) {
    const hasToken = Boolean(cleanToken && cleanToken.length > 5);
    const prefix   = hasToken ? cleanToken.slice(0, 4) : 'N/A';
    const suffix   = hasToken ? cleanToken.slice(-4) : 'N/A';
    const len      = hasToken ? cleanToken.length : 0;

    console.log(`[WASender Auth Proof]
    TOKEN RECEIVED:               ${hasToken ? 'YES' : 'NO'}
    TOKEN LENGTH:                 ${len}
    TOKEN PREFIX:                 ${prefix}
    TOKEN SUFFIX:                 ${suffix}
    AUTHORIZATION HEADER GENERATED: ${hasToken ? 'YES' : 'NO'}
    METHOD / URL:                 ${method} ${urlPath}
    WASENDER HTTP STATUS:         ${statusCode || 'N/A'}
    WASENDER RESPONSE:            ${typeof responseBody === 'object' ? JSON.stringify(responseBody) : String(responseBody || '')}`);
}

/** Core HTTP helper for WASender API calls with strict 7s timeout */
function httpRequest(method, path, body = null, token = null) {
    const apiToken = sanitizeToken(token);
    if (!apiToken) {
        return Promise.reject(new Error('WASender API Access Token is missing. Please enter your WASender token in WhatsApp Settings.'));
    }

    return new Promise((resolve, reject) => {
        const fullUrl   = new URL(path.startsWith('http') ? path : `${WASENDER_BASE_URL}${path}`);
        const transport = fullUrl.protocol === 'https:' ? https : http;
        const payload   = body ? JSON.stringify(body) : null;

        const options = {
            hostname: fullUrl.hostname,
            port:     fullUrl.port || (fullUrl.protocol === 'https:' ? 443 : 80),
            path:     fullUrl.pathname + fullUrl.search,
            method:   method.toUpperCase(),
            headers: {
                'Content-Type':  'application/json',
                'Accept':        'application/json',
                'Authorization': `Bearer ${apiToken}`
            },
            timeout: REQUEST_TIMEOUT_MS
        };

        if (payload) options.headers['Content-Length'] = Buffer.byteLength(payload);

        let timedOut = false;
        const req = transport.request(options, (res) => {
            let raw = '';
            res.on('data', chunk => raw += chunk);
            res.on('end', () => {
                if (timedOut) return;
                let parsed = {};
                try { parsed = JSON.parse(raw); } catch (e) { parsed = { raw }; }

                logSanitizedProof(method, fullUrl.pathname, apiToken, res.statusCode, parsed);

                if (res.statusCode >= 200 && res.statusCode < 300) {
                    resolve({ statusCode: res.statusCode, body: parsed });
                } else {
                    const msg = parsed.message || parsed.error || `WASender HTTP ${res.statusCode}`;
                    const err = new Error(msg);
                    err.statusCode = res.statusCode;
                    err.responseBody = parsed;
                    reject(err);
                }
            });
        });

        req.on('error', err => {
            if (timedOut) return;
            logSanitizedProof(method, fullUrl.pathname, apiToken, 500, err.message);
            reject(new Error('WASender Network Error: ' + err.message));
        });

        req.on('timeout', () => {
            timedOut = true;
            req.destroy();
            logSanitizedProof(method, fullUrl.pathname, apiToken, 504, 'Timeout');
            const err = new Error(`WASender request timed out after ${REQUEST_TIMEOUT_MS}ms (${method} ${fullUrl.pathname})`);
            err.statusCode = 504;
            reject(err);
        });

        if (payload) req.write(payload);
        req.end();
    });
}

// ─── 1. VERIFY WASENDER API ACCESS TOKEN ──────────────────────
async function verifyWASenderToken(token) {
    const cleanToken = sanitizeToken(token);
    if (!cleanToken) {
        throw new Error('WASender API Access Token is required.');
    }

    const { result, duration } = await runTimedStep('VERIFY_API_TOKEN', async () => {
        // First try session-level status & user profile endpoints
        try {
            const statusRes = await httpRequest('GET', '/api/status', null, cleanToken);
            const userRes   = await httpRequest('GET', '/api/user', null, cleanToken).catch(() => null);

            const statusData = statusRes.body.data || statusRes.body;
            const userData   = userRes ? (userRes.body.data || userRes.body) : null;

            const isConnected = (statusData.status || statusData.state || '').toLowerCase() === 'connected';
            let phoneNumber = null;
            if (userData && userData.id) {
                phoneNumber = userData.id.split('@')[0].split(':')[0].replace(/\D/g, '');
            }

            return {
                valid:       true,
                connected:   isConnected,
                phoneNumber: phoneNumber,
                mode:        'session_key',
                statusCode:  statusRes.statusCode
            };
        } catch (sessionErr) {
            // Fallback to account-level sessions endpoint
            try {
                const accRes = await httpRequest('GET', '/api/whatsapp-sessions', null, cleanToken);
                return {
                    valid:       true,
                    connected:   false,
                    phoneNumber: null,
                    mode:        'account_pat',
                    statusCode:  accRes.statusCode
                };
            } catch (accErr) {
                const msg = accErr.responseBody ? (accErr.responseBody.message || accErr.responseBody.error) : accErr.message;
                const invalidErr = new Error('Invalid WASender API Access Token: ' + (msg || 'Authentication failed. Copy your active token from your WASender account settings.'));
                invalidErr.statusCode = accErr.statusCode || 401;
                throw invalidErr;
            }
        }
    });

    return { ...result, duration };
}

// ─── 2. CHECK IF RECIPIENT IS ON WHATSAPP ─────────────────────
async function checkOnWhatsApp(contactIdentifier, token = null) {
    const cleanDigits = formatPhone(contactIdentifier);
    if (!cleanDigits || cleanDigits.length < 10) {
        return { statusCode: 400, exists: false, jid: null, error: 'Invalid recipient format' };
    }

    try {
        let res = null;
        try {
            res = await httpRequest('GET', `/api/on-whatsapp/${cleanDigits}`, null, token);
        } catch (e1) {
            res = await httpRequest('GET', `/api/on-whatsapp/+${cleanDigits}`, null, token);
        }

        const data = res.body.data || res.body;
        const exists = data.exists === true || data.is_on_whatsapp === true || data.isOnWhatsApp === true || res.statusCode === 200;
        const jid    = data.jid || data.remoteJid || `${cleanDigits}@s.whatsapp.net`;

        return { statusCode: res.statusCode, exists, jid, data, raw: res.body };
    } catch (err) {
        return { statusCode: err.statusCode || 500, exists: false, jid: null, error: err.message };
    }
}

// ─── 3. LIST WHATSAPP SESSIONS ────────────────────────────────
async function listSessions(token) {
    const { result } = await runTimedStep('LIST_SESSIONS', async () => {
        try {
            const res  = await httpRequest('GET', '/api/whatsapp-sessions', null, token);
            const data = res.body.data || res.body;
            return Array.isArray(data) ? data : [];
        } catch (e) {
            console.warn('[WASender Client] listSessions warning:', e.message);
            return [];
        }
    });
    return result;
}

// ─── 4. CREATE WHATSAPP SESSION ───────────────────────────────
async function createSession(sessionName, token) {
    const { result } = await runTimedStep('CREATE_SESSION', async () => {
        const payload = {
            name:               sessionName,
            phone_number:       '',
            account_protection: false,
            log_messages:       true,
            webhook_enabled:    false
        };

        const res  = await httpRequest('POST', '/api/whatsapp-sessions', payload, token);
        const data = res.body.data || res.body;
        const sessionId = data.id || data.sessionId || data.session_id;
        const apiKey    = data.api_key || data.apiKey || data.token || null;

        if (!sessionId) {
            throw new Error('WASender API did not return a valid session ID. Response: ' + JSON.stringify(res.body));
        }

        console.log(`[WASender Client] Created real WASender session ID=${sessionId} ("${sessionName}")`);
        return { id: String(sessionId), apiKey, raw: res.body };
    });
    return result;
}

// ─── 5. CONNECT WHATSAPP SESSION (NON-BLOCKING) ───────────────
async function connectSession(sessionId, token) {
    runTimedStep('CONNECT_SESSION', async () => {
        try {
            await httpRequest('POST', `/api/whatsapp-sessions/${sessionId}/connect`, {}, token);
        } catch (e) {
            console.warn(`[WASender Client] Connect notice for session ${sessionId}:`, e.message);
        }
    }).catch(() => {});
}

// ─── 6. GET SESSION QR CODE ───────────────────────────────────
async function getSessionQR(sessionId, token) {
    const { result } = await runTimedStep('GET_QR', async () => {
        const res  = await httpRequest('GET', `/api/whatsapp-sessions/${sessionId}/qrcode`, null, token);
        const data = res.body.data || res.body;

        const rawQr = data.qr_code || data.qrCode || data.qr || data.code || null;

        if (!rawQr || typeof rawQr !== 'string') {
            throw new Error('WASender QR endpoint did not return a valid QR string. Response: ' + JSON.stringify(res.body));
        }

        const qrDataUrl = await QRCode.toDataURL(rawQr, {
            errorCorrectionLevel: 'M',
            margin: 2,
            width:  280
        });

        return { rawQr, qrDataUrl, statusCode: res.statusCode };
    });
    return result;
}

// ─── 7. GET SESSION STATUS ────────────────────────────────────
async function getSessionStatus(sessionId, token = null) {
    try {
        const statusRes = await httpRequest('GET', '/api/status', null, token).catch(() => null);
        if (statusRes && statusRes.statusCode === 200) {
            const sData = statusRes.body.data || statusRes.body;
            const isConn = (sData.status || sData.state || '').toLowerCase() === 'connected';
            const userRes = await httpRequest('GET', '/api/user', null, token).catch(() => null);
            let phone = null;
            if (userRes) {
                const uData = userRes.body.data || userRes.body;
                if (uData && uData.id) phone = uData.id.split('@')[0].split(':')[0].replace(/\D/g, '');
            }
            if (isConn) {
                return { statusCode: 200, status: 'CONNECTED', connected: true, needScan: false, phoneNumber: phone, raw: statusRes.body };
            }
        }

        if (sessionId && String(sessionId) !== 'null' && String(sessionId) !== 'undefined') {
            const res  = await httpRequest('GET', `/api/whatsapp-sessions/${sessionId}`, null, token).catch(() => null);
            if (res && res.statusCode === 200) {
                const data = res.body.data || res.body;
                const rawStatus = (data.status || data.state || 'DISCONNECTED').toUpperCase();
                const phone     = data.phone_number || data.phoneNumber || data.phone || null;

                const isConnected = rawStatus === 'CONNECTED' || rawStatus === 'AUTHENTICATED' || rawStatus === 'READY';
                const needScan    = rawStatus === 'QR_REQUIRED' || rawStatus === 'NEED_SCAN' || rawStatus === 'CONNECTING';

                return { statusCode: res.statusCode, status: rawStatus, connected: isConnected, needScan: needScan && !isConnected, phoneNumber: phone, raw: data };
            }
        }

        return { statusCode: 200, status: 'DISCONNECTED', connected: false, needScan: true, phoneNumber: null };
    } catch (err) {
        return { statusCode: err.statusCode || 500, status: 'DISCONNECTED', connected: false, needScan: false, error: err.message };
    }
}

// ─── 8. GET MESSAGE INFO ──────────────────────────────────────
async function getMessageInfo(msgId, token = null) {
    try {
        const res  = await httpRequest('GET', `/api/messages/${msgId}/info`, null, token);
        const data = res.body.data || res.body;

        const rawStatus = (data.status !== undefined && data.status !== null) ? String(data.status) : (data.state || 'in_progress');
        const jid       = data.jid || data.remoteJid || (data.key ? data.key.remoteJid : null);

        return { statusCode: res.statusCode, messageId: String(msgId), status: rawStatus, jid, data, raw: res.body };
    } catch (err) {
        return { statusCode: err.statusCode || 500, messageId: String(msgId), status: 'unknown', error: err.message };
    }
}

// ─── 9. GET MESSAGE LOGS ──────────────────────────────────────
async function getMessageLogs(sessionId, token = null) {
    try {
        const res  = await httpRequest('GET', `/api/whatsapp-sessions/${sessionId}/message-logs`, null, token);
        const data = res.body.data || res.body;
        return Array.isArray(data) ? data : (data.data || []);
    } catch (err) {
        return [];
    }
}

// ─── 10. SEND TEXT MESSAGE ────────────────────────────────────
async function sendTextMessage({ sessionId, sessionApiKey, recipientPhone, text, token = null }) {
    const cleanDigits = formatPhone(recipientPhone);
    if (!cleanDigits || cleanDigits.length < 10) {
        throw new Error('Invalid recipient phone number format. Expected digits e.g. 919876543210');
    }

    if (!text) {
        throw new Error('Message content cannot be empty');
    }

    const primaryKey = sanitizeToken(sessionApiKey || token);
    const payload    = { to: cleanDigits, text };
    if (sessionId && String(sessionId) !== 'null') payload.session_id = sessionId;

    console.log(`[WASender Client] POST /api/send-message -> to: "${cleanDigits}"`);

    const res  = await httpRequest('POST', '/api/send-message', payload, primaryKey);
    const data = res.body.data || res.body;

    const messageId = data.msgId || data.message_id || data.id || data.messageId || res.body.message_id || res.body.id
                   || (data.key ? data.key.id : null);

    if (!messageId) {
        throw new Error('WASender send-message call completed but did not return a provider message ID. Response: ' + JSON.stringify(res.body));
    }

    const rawStatus = (data.status || res.body.status || 'in_progress').toString().toLowerCase();
    const jid       = data.jid || data.remoteJid || (data.key ? data.key.remoteJid : `${cleanDigits}@s.whatsapp.net`);

    return { success: true, statusCode: res.statusCode, messageId: String(messageId), status: rawStatus, recipientPhone: cleanDigits, jid, raw: res.body };
}

// ─── 11. DISCONNECT SESSION ───────────────────────────────────
async function disconnectSession(sessionId, token = null) {
    try {
        if (sessionId && String(sessionId) !== 'null') {
            await httpRequest('POST', `/api/whatsapp-sessions/${sessionId}/disconnect`, {}, token);
        }
        return { success: true };
    } catch (e) {
        return { success: true, warning: e.message };
    }
}

module.exports = {
    sanitizeToken,
    verifyWASenderToken,
    checkOnWhatsApp,
    listSessions,
    createSession,
    connectSession,
    getSessionQR,
    getSessionStatus,
    getMessageInfo,
    getMessageLogs,
    sendTextMessage,
    disconnectSession,
    formatPhone,
    runTimedStep
};
