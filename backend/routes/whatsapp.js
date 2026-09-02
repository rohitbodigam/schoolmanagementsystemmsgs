/**
 * ============================================================
 * WASENDER WHATSAPP API ROUTES (STRICT PRODUCTION & SINGLE RESOLVER)
 * ============================================================
 * Uses school-whatsapp-resolver as the single authoritative source
 * for school connection resolution, storage, and persistence.
 * ============================================================
 */
const express = require('express');
const router  = express.Router();
const supabase = require('../lib/supabase');
const { requireRole } = require('../middleware/auth');
const wasender = require('../lib/wasender-qr-client');
const {
    isValidSessionId,
    loadSchoolConnection,
    saveSchoolConnection,
    deleteSchoolConnection
} = require('../lib/school-whatsapp-resolver');

function maskPhone(phone) {
    const str = String(phone || '').trim();
    if (str.length < 6) return '••••••';
    return str.slice(0, 4) + '••••' + str.slice(-2);
}

function sanitizeForClient(data) {
    const clean = { ...data };
    delete clean.session_api_key;
    delete clean.sessionApiKey;
    delete clean.personal_access_token;
    delete clean.personalAccessToken;
    delete clean.WASENDER_PERSONAL_ACCESS_TOKEN;
    delete clean.activeToken;

    const pat = data.activeToken || data.personal_access_token || process.env.WASENDER_PERSONAL_ACCESS_TOKEN;
    if (pat && pat.length > 4) {
        clean.hasToken = true;
        clean.tokenPreview = '••••••••' + pat.slice(-4);
    } else {
        clean.hasToken = false;
        clean.tokenPreview = null;
    }
    return clean;
}

// ─── API ROUTES ───────────────────────────────────────────────

/**
 * GET /api/whatsapp/status
 */
router.get('/status', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const schoolId = String(req.user.schoolId);
        if (!schoolId) return res.status(400).json({ error: 'School ID required' });

        const rec = await loadSchoolConnection(schoolId);
        const token = rec ? rec.activeToken : process.env.WASENDER_PERSONAL_ACCESS_TOKEN;

        if (!token) {
            return res.json(sanitizeForClient({
                schoolId: schoolId,
                status: 'disconnected',
                connected: false,
                sessionId: null,
                phoneNumber: null
            }));
        }

        const waStatus = await wasender.getSessionStatus(rec ? rec.session_id : null, token);

        let finalStatus = rec ? rec.status : 'disconnected';
        let phoneNumber = rec ? rec.phone_number : null;

        if (waStatus.connected) {
            finalStatus = 'connected';
            if (waStatus.phoneNumber) phoneNumber = waStatus.phoneNumber;
        } else if (waStatus.needScan) {
            finalStatus = 'qr_required';
        } else if (waStatus.status === 'DISCONNECTED') {
            finalStatus = 'disconnected';
        }

        if (rec) {
            await saveSchoolConnection(schoolId, {
                ...rec,
                status:       finalStatus,
                phone_number: phoneNumber
            });
        }

        res.json(sanitizeForClient({
            schoolId:    schoolId,
            status:      finalStatus,
            connected:   waStatus.connected,
            sessionId:   rec ? rec.session_id : null,
            phoneNumber: phoneNumber,
            diagnostics: {
                connectedWhatsApp:      maskPhone(phoneNumber),
                wasenderHttpStatus:     waStatus.statusCode,
                wasenderResponseStatus: waStatus.status,
                sessionId:              rec ? rec.session_id : null,
                error:                  waStatus.error || null
            }
        }));
    } catch (err) {
        console.error('[WASender Route] Status error:', err);
        res.status(500).json({ error: 'Failed to fetch WASender session status: ' + err.message });
    }
});

/**
 * POST /api/whatsapp/connect
 * Main route for connecting WASender API Access Token
 */
router.post('/connect', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const schoolId = String(req.user.schoolId);
        if (!schoolId) return res.status(400).json({ error: 'School ID required' });

        let { token, pat, sessionApiKey } = req.body || {};
        const rawToken = token || pat || sessionApiKey;

        let rec = await loadSchoolConnection(schoolId);
        const activeToken = rawToken ? wasender.sanitizeToken(rawToken) : (rec ? rec.activeToken : process.env.WASENDER_PERSONAL_ACCESS_TOKEN);

        if (!activeToken || activeToken.length < 10) {
            return res.status(400).json({
                error: 'WASender API Access Token is required. Please paste your token in WhatsApp Settings.'
            });
        }

        // STEP 1: VERIFY TOKEN AUTHENTICITY WITH WASENDER API
        console.log(`[WASender Route] Verifying WASender API Access Token for School ${schoolId}...`);
        const verifyRes = await wasender.verifyWASenderToken(activeToken);

        if (verifyRes.connected) {
            // WASender session is already connected! Save and return immediately
            await saveSchoolConnection(schoolId, {
                ...rec,
                token:        activeToken,
                status:       'connected',
                phone_number: verifyRes.phoneNumber || (rec ? rec.phone_number : null)
            });

            console.log(`[WASender Route] Verified existing connected session for School ${schoolId} (Phone: ${verifyRes.phoneNumber})`);

            return res.json(sanitizeForClient({
                success:     true,
                schoolId:    schoolId,
                status:      'connected',
                connected:   true,
                phoneNumber: verifyRes.phoneNumber || (rec ? rec.phone_number : null),
                message:     'WASender WhatsApp session is connected and active!'
            }));
        }

        // STEP 2: SESSION UNLINKED/QR REQUIRED — RESOLVE OR CREATE SESSION
        let sessionId = (rec && isValidSessionId(rec.session_id)) ? String(rec.session_id) : null;

        let existingSessions = [];
        try {
            existingSessions = await wasender.listSessions(activeToken);
        } catch (_) {}

        let foundOnWASender = null;
        if (sessionId) {
            foundOnWASender = existingSessions.find(s => String(s.id) === String(sessionId));
        }

        const targetName = `SchoolSync_School_${schoolId}`;
        if (!foundOnWASender) {
            foundOnWASender = existingSessions.find(s => s.name === targetName);
            if (foundOnWASender) {
                sessionId = String(foundOnWASender.id);
            }
        }

        let isNewSessionCreated = false;
        if (!sessionId || !foundOnWASender) {
            console.log(`[WASender Route] Creating NEW real WASender WhatsApp session for School ${schoolId}...`);
            const created = await wasender.createSession(targetName, activeToken);
            if (!isValidSessionId(created.id)) {
                throw new Error('WASender API did not return a valid numeric session ID: ' + JSON.stringify(created.raw));
            }
            sessionId           = String(created.id);
            isNewSessionCreated = true;
        }

        // STEP 3: TRIGGER CONNECT (NON-BLOCKING)
        wasender.connectSession(sessionId, activeToken);

        // STEP 4: SAVE RECORD TO SUPABASE & LOCAL STORE IMMEDIATELY
        await saveSchoolConnection(schoolId, {
            ...rec,
            session_id:   sessionId,
            token:        activeToken,
            status:       'qr_required',
            phone_number: rec ? rec.phone_number : null
        });

        // STEP 5: FETCH QR CODE IMMEDIATELY
        let qrDataUrl = null;
        try {
            const qrRes = await wasender.getSessionQR(sessionId, activeToken);
            qrDataUrl = qrRes.qrDataUrl;
        } catch (qrErr) {
            console.warn(`[WASender Route] Immediate QR fetch notice (${qrErr.message}) — frontend can retry /qr endpoint.`);
        }

        res.json(sanitizeForClient({
            success:             true,
            schoolId:            schoolId,
            status:              'qr_required',
            sessionId:           sessionId,
            qr:                  qrDataUrl,
            isNewSessionCreated: isNewSessionCreated,
            message:             'WASender session container active. QR code ready for scanning.'
        }));
    } catch (err) {
        console.error('[WASender Route] Connect error:', err);
        res.status(err.statusCode || 400).json({ error: err.message || 'WASender Connection Error' });
    }
});

/**
 * POST /api/whatsapp/connect-pat (Alias for /connect)
 */
router.post('/connect-pat', requireRole('superadmin', 'schooladmin'), (req, res, next) => {
    req.url = '/connect';
    return router.handle(req, res, next);
});

/**
 * POST /api/whatsapp/verify-session-key (Alias for /connect)
 */
router.post('/verify-session-key', requireRole('superadmin', 'schooladmin'), (req, res, next) => {
    req.url = '/connect';
    return router.handle(req, res, next);
});

/**
 * GET /api/whatsapp/qr
 */
router.get('/qr', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    let rec = null;
    try {
        const schoolId = String(req.user.schoolId);
        if (!schoolId) return res.status(400).json({ error: 'School ID required' });

        rec = await loadSchoolConnection(schoolId);

        if (!rec || !isValidSessionId(rec.session_id)) {
            return res.status(400).json({
                error: 'No valid WASender session found for your school. Click "Connect & Link WhatsApp" to generate a QR code.'
            });
        }

        const token = rec.activeToken;
        console.log(`[WASender Route] Fetching QR code for session ${rec.session_id} (School ${schoolId})...`);

        const { rawQr, qrDataUrl, statusCode } = await wasender.getSessionQR(rec.session_id, token);

        res.json(sanitizeForClient({
            success:   true,
            schoolId:  schoolId,
            sessionId: rec.session_id,
            qr:        qrDataUrl,
            diagnostics: {
                wasenderHttpStatus: statusCode || 200,
                sessionId:          rec.session_id,
                qrReceived:         true,
                qrFormat:           'base64_png_data_url',
                qrRendered:         true
            }
        }));
    } catch (err) {
        console.error('[WASender Route] QR fetch error:', err);
        res.status(err.statusCode || 500).json({
            error: 'Failed to fetch QR code from WASender: ' + err.message,
            diagnostics: {
                wasenderHttpStatus:   err.statusCode || 500,
                wasenderResponseBody: err.responseBody || null,
                sessionId:            rec ? rec.session_id : null,
                qrReceived:           false,
                qrRendered:           false,
                error:                err.message
            }
        });
    }
});

/**
 * POST /api/whatsapp/test-message
 */
router.post('/test-message', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    const schoolId       = String(req.user.schoolId);
    const { recipientPhone } = req.body;

    let waStatus = null;
    let sendRes  = null;

    try {
        if (!schoolId)       return res.status(400).json({ error: 'School ID required' });
        if (!recipientPhone) return res.status(400).json({ error: 'Recipient mobile number is required' });

        const formattedPhone = wasender.formatPhone(recipientPhone);
        const rec = await loadSchoolConnection(schoolId);

        if (!rec || !rec.activeToken) {
            return res.status(400).json({
                error: 'WhatsApp is not connected. Please connect WhatsApp in WhatsApp Settings first.'
            });
        }

        const activeKey = rec.activeToken;

        // STEP 1: VERIFY RECIPIENT IS REGISTERED ON WHATSAPP
        console.log(`[WASender Route] Verifying if ${formattedPhone} is registered on WhatsApp...`);
        const waCheck = await wasender.checkOnWhatsApp(formattedPhone, activeKey);

        if (waCheck.exists === false) {
            console.warn(`[WASender Route] Recipient ${formattedPhone} is NOT registered on WhatsApp.`);
            return res.status(400).json({
                error: 'The recipient number is not registered on WhatsApp.',
                diagnostics: {
                    connectedWhatsApp:      maskPhone(rec.phone_number),
                    recipient:              maskPhone(formattedPhone),
                    recipientOnWhatsApp:    'NO',
                    sessionStatus:          rec.status || 'UNKNOWN',
                    actualPhoneDelivery:    'NO',
                    reasonIfFailed:         'The recipient number is not registered on WhatsApp.'
                }
            });
        }

        // STEP 2: VERIFY REAL SESSION STATUS FIRST
        waStatus = await wasender.getSessionStatus(rec.session_id, activeKey);
        const connectedPhone = waStatus.phoneNumber || rec.phone_number || 'Linked WhatsApp Account';

        if (!waStatus.connected) {
            console.warn(`[WASender Route] Session is NOT connected (Status: ${waStatus.status})`);
            return res.status(400).json({
                error: 'WhatsApp is not connected. Please connect WhatsApp first.',
                diagnostics: {
                    connectedWhatsApp:      maskPhone(connectedPhone),
                    recipient:              maskPhone(formattedPhone),
                    recipientOnWhatsApp:    'YES',
                    sessionStatus:          waStatus.status,
                    actualPhoneDelivery:    'NO',
                    reasonIfFailed:         `WhatsApp session status is '${waStatus.status}', expected 'CONNECTED'`
                }
            });
        }

        const schoolName = req.user.schoolName || 'SchoolSync';
        const testText   = `SchoolSync real WhatsApp delivery test\n\nSchool: ${schoolName}\nTimestamp: ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}`;

        console.log(`[WASender Route] Dispatching REAL message via session (${connectedPhone}) to ${formattedPhone}...`);

        // STEP 3: SEND REAL MESSAGE
        sendRes = await wasender.sendTextMessage({
            sessionId:      rec.session_id,
            sessionApiKey:  activeKey,
            recipientPhone: formattedPhone,
            text:           testText
        });

        const messageId     = sendRes.messageId;
        const recipientJid  = sendRes.jid || (formattedPhone + '@s.whatsapp.net');
        let currentStatus   = sendRes.status || 'in_progress';
        let messageInfoStatus = currentStatus;
        let messageLogStatus  = 'N/A';

        // STEP 4: POLL PROVIDER MESSAGE INFO UNTIL SENT / DELIVERED / READ / FAILED
        console.log(`[WASender Route] Tracking message status lifecycle for msgId ${messageId}...`);
        
        for (let attempt = 1; attempt <= 4; attempt++) {
            await new Promise(r => setTimeout(r, 1500));

            try {
                const infoRes = await wasender.getMessageInfo(messageId, activeKey);
                if (infoRes && infoRes.status && infoRes.status !== 'unknown') {
                    const rawS = String(infoRes.status).toLowerCase();
                    messageInfoStatus = rawS;

                    if (rawS === '1' || rawS === 'sent') {
                        currentStatus = 'sent';
                    } else if (rawS === '2' || rawS === 'delivered') {
                        currentStatus = 'delivered';
                        break;
                    } else if (rawS === '3' || rawS === 'read') {
                        currentStatus = 'read';
                        break;
                    } else if (rawS === '0' || rawS === 'failed' || rawS === 'error') {
                        currentStatus = 'failed';
                        break;
                    }
                }
            } catch (_) {}
        }

        const isDeliveredOrRead = ['sent', 'delivered', 'read'].includes(currentStatus);
        const actualPhoneDelivery = isDeliveredOrRead ? 'YES' : 'NO';

        // STEP 5: STORE MESSAGE METADATA
        try {
            await supabase.from('message_logs').insert({
                school_id:            schoolId,
                sender_user_id:       req.user.id || 'admin',
                recipient_type:       'test',
                recipient_phone:      formattedPhone,
                channel:              'whatsapp',
                message:              testText,
                status:               currentStatus,
                provider_message_id: messageId,
                created_at:           new Date().toISOString()
            });
        } catch (_) {}

        res.json(sanitizeForClient({
            success:            true,
            messageId:          messageId,
            status:             currentStatus,
            deliveryConfirmed:  isDeliveredOrRead,
            recipientPhone:     formattedPhone,
            diagnostics: {
                connectedWhatsApp:      maskPhone(connectedPhone),
                recipient:              maskPhone(formattedPhone),
                recipientOnWhatsApp:    'YES',
                sessionStatus:          waStatus.status,
                sendApiHttpStatus:      sendRes.statusCode || 200,
                providerMessageId:      messageId,
                providerInitialStatus:  sendRes.status || 'in_progress',
                messageInfoStatus:      messageInfoStatus,
                messageLogStatus:       messageLogStatus,
                finalTrackedStatus:     currentStatus,
                recipientJid:           maskPhone(recipientJid),
                actualPhoneDelivery:    actualPhoneDelivery,
                reasonIfFailed:         actualPhoneDelivery === 'NO' ? `Provider status is '${currentStatus}'` : null
            }
        }));
    } catch (err) {
        console.error('[WASender Route] Test message error:', err);
        res.status(err.statusCode || 500).json({
            error: 'WASender API Error: ' + err.message,
            diagnostics: {
                connectedWhatsApp:      'N/A',
                recipient:              maskPhone(recipientPhone),
                recipientOnWhatsApp:    'UNKNOWN',
                sessionStatus:          waStatus ? waStatus.status : 'UNKNOWN',
                sendApiHttpStatus:      err.statusCode || 500,
                providerMessageId:      sendRes ? sendRes.messageId : null,
                providerInitialStatus:  'FAILED',
                messageInfoStatus:      'FAILED',
                messageLogStatus:       'FAILED',
                recipientJid:           'N/A',
                actualPhoneDelivery:    'NO',
                reasonIfFailed:         err.message
            }
        });
    }
});

/**
 * POST /api/whatsapp/disconnect
 */
router.post('/disconnect', requireRole('superadmin', 'schooladmin'), async (req, res) => {
    try {
        const schoolId = String(req.user.schoolId);
        if (!schoolId) return res.status(400).json({ error: 'School ID required' });

        const rec = await loadSchoolConnection(schoolId);

        if (rec && isValidSessionId(rec.session_id)) {
            const token = rec.activeToken || process.env.WASENDER_PERSONAL_ACCESS_TOKEN || '';
            await wasender.disconnectSession(rec.session_id, token);
        }

        await deleteSchoolConnection(schoolId);

        console.log(`[WASender Route] Disconnected WASender session for School ID ${schoolId}`);

        res.json({
            success:   true,
            status:    'disconnected',
            connected: false
        });
    } catch (err) {
        console.error('[WASender Route] Disconnect error:', err);
        res.status(500).json({ error: 'Failed to disconnect session: ' + err.message });
    }
});

module.exports = router;
