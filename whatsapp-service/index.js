/**
 * ============================================================
 * SCHOOLSYNC WHATSAPP PERSISTENT SERVICE
 * ============================================================
 * Multi-tenant WhatsApp Web socket manager powered by Baileys.
 * Maintains isolated persistent sessions per school_id.
 * ============================================================
 */
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const QRCode = require('qrcode');
const pino = require('pino');
const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason,
    fetchLatestBaileysVersion,
    makeCacheableSignalKeyStore
} = require('@whiskeysockets/baileys');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || process.env.WHATSAPP_SERVICE_PORT || 3001;
const SESSIONS_DIR = path.resolve(__dirname, 'sessions');

if (!fs.existsSync(SESSIONS_DIR)) {
    fs.mkdirSync(SESSIONS_DIR, { recursive: true });
}

// In-Memory store for active WhatsApp sessions per school_id
// Map<schoolId, { schoolId, status, qr, phoneNumber, connectedAt, sock, authState }>
const sessions = new Map();

const logger = pino({ level: 'silent' });

/**
 * Clean phone number to WhatsApp JID
 */
function toJid(phone) {
    let clean = String(phone).replace(/\D/g, '');
    if (clean.length === 10) clean = '91' + clean; // Default to India (+91) if 10 digits
    return `${clean}@s.whatsapp.net`;
}

/**
 * Initialize or restore Baileys socket for a given school_id
 */
async function initSession(schoolId) {
    const numericId = String(schoolId);
    const sessionPath = path.join(SESSIONS_DIR, `school_${numericId}`);

    let session = sessions.get(numericId);
    if (!session) {
        session = {
            schoolId: numericId,
            status: 'connecting',
            qr: null,
            phoneNumber: null,
            connectedAt: null,
            sock: null
        };
        sessions.set(numericId, session);
    }

    if (session.sock && session.status === 'connected') {
        return session;
    }

    try {
        session.status = 'connecting';
        const { state, saveCreds } = await useMultiFileAuthState(sessionPath);
        const { version } = await fetchLatestBaileysVersion();

        const sock = makeWASocket({
            version,
            logger,
            printQRInTerminal: false,
            auth: {
                creds: state.creds,
                keys: makeCacheableSignalKeyStore(state.keys, logger)
            },
            browser: ['SchoolSync Web', 'Chrome', '1.0.0'],
            syncFullHistory: false
        });

        session.sock = sock;

        sock.ev.on('creds.update', saveCreds);

        sock.ev.on('connection.update', async (update) => {
            const { connection, lastDisconnect, qr } = update;

            if (qr) {
                try {
                    const qrDataUrl = await QRCode.toDataURL(qr);
                    session.qr = qrDataUrl;
                    session.status = 'qr_required';
                    console.log(`[WhatsApp-Service] QR generated for School ID ${numericId}`);
                } catch (e) {
                    console.error('[WhatsApp-Service] QR generation error:', e);
                }
            }

            if (connection === 'close') {
                const statusCode = lastDisconnect?.error?.output?.statusCode;
                const shouldReconnect = statusCode !== DisconnectReason.loggedOut;

                console.log(`[WhatsApp-Service] School ID ${numericId} connection closed (Code: ${statusCode}). Reconnecting: ${shouldReconnect}`);

                if (shouldReconnect) {
                    session.status = 'reconnecting';
                    setTimeout(() => initSession(numericId), 3000);
                } else {
                    session.status = 'disconnected';
                    session.qr = null;
                    session.phoneNumber = null;
                    session.connectedAt = null;
                    session.sock = null;
                    // Remove session state files on logout
                    try { fs.rmSync(sessionPath, { recursive: true, force: true }); } catch (e) {}
                }
            } else if (connection === 'open') {
                session.status = 'connected';
                session.qr = null;
                session.connectedAt = new Date().toISOString();

                // Extract user phone number from sock.user
                if (sock.user && sock.user.id) {
                    const rawJid = sock.user.id.split(':')[0];
                    session.phoneNumber = '+' + rawJid;
                }

                console.log(`[WhatsApp-Service] 🎉 School ID ${numericId} WhatsApp CONNECTED! Phone: ${session.phoneNumber}`);
            }
        });

        return session;
    } catch (err) {
        console.error(`[WhatsApp-Service] Failed to init session for School ID ${numericId}:`, err);
        session.status = 'failed';
        return session;
    }
}

/**
 * Auto-restore existing saved school sessions on startup
 */
function autoRestoreSessions() {
    try {
        const folders = fs.readdirSync(SESSIONS_DIR);
        folders.forEach(folder => {
            if (folder.startsWith('school_')) {
                const schoolId = folder.replace('school_', '');
                console.log(`[WhatsApp-Service] Auto-restoring session for School ID ${schoolId}...`);
                initSession(schoolId);
            }
        });
    } catch (e) {
        console.error('[WhatsApp-Service] Auto restore error:', e);
    }
}

// ── HTTP API ROUTES ───────────────────────────────────────────

/**
 * POST /connect — Start or fetch WhatsApp session for schoolId
 */
app.post('/connect', async (req, res) => {
    const { schoolId } = req.body;
    if (!schoolId) return res.status(400).json({ error: 'schoolId is required' });

    const numericId = String(schoolId);
    console.log(`[WhatsApp-Service] 🚀 POST /connect called for School ID ${numericId}`);

    const session = await initSession(numericId);

    // If session is connecting, wait up to 3.5 seconds for QR code emission
    if ((session.status === 'connecting' || session.status === 'reconnecting') && !session.qr) {
        console.log(`[WhatsApp-Service] Awaiting Baileys QR event for School ID ${numericId}...`);
        let attempts = 0;
        while (attempts < 18 && (session.status === 'connecting' || session.status === 'reconnecting') && !session.qr) {
            await new Promise(r => setTimeout(r, 200));
            attempts++;
        }
    }

    console.log(`[WhatsApp-Service] Responding to POST /connect for School ID ${numericId}: Status='${session.status}', HasQR=${Boolean(session.qr)}`);

    res.json({
        success: true,
        schoolId: numericId,
        status: session.status,
        qr: session.qr,
        phoneNumber: session.phoneNumber,
        connectedAt: session.connectedAt
    });
});

/**
 * GET /status/:schoolId — Get current session status
 */
app.get('/status/:schoolId', (req, res) => {
    const schoolId = String(req.params.schoolId);
    const session = sessions.get(schoolId);

    if (!session) {
        return res.json({
            schoolId,
            status: 'disconnected',
            qr: null,
            phoneNumber: null,
            connectedAt: null
        });
    }

    res.json({
        schoolId,
        status: session.status,
        qr: session.qr,
        phoneNumber: session.phoneNumber,
        connectedAt: session.connectedAt
    });
});

/**
 * GET /qr/:schoolId — Get current QR code
 */
app.get('/qr/:schoolId', (req, res) => {
    const schoolId = String(req.params.schoolId);
    const session = sessions.get(schoolId);

    if (!session || !session.qr) {
        return res.status(404).json({ error: 'QR code not available or expired', status: session ? session.status : 'disconnected' });
    }

    res.json({ qr: session.qr, status: session.status });
});

/**
 * POST /send-test — Send ONE test message to recipientPhone
 */
app.post('/send-test', async (req, res) => {
    const { schoolId, recipientPhone, message } = req.body;
    if (!schoolId || !recipientPhone) {
        return res.status(400).json({ error: 'schoolId and recipientPhone are required' });
    }

    const session = sessions.get(String(schoolId));
    if (!session || session.status !== 'connected' || !session.sock) {
        return res.status(400).json({ error: 'WhatsApp is not connected for this school' });
    }

    try {
        const jid = toJid(recipientPhone);
        const msgText = message || `SchoolSync Test Message\n\nYour WhatsApp account is successfully connected to SchoolSync.`;

        const sent = await session.sock.sendMessage(jid, { text: msgText });
        console.log(`[WhatsApp-Service] Sent test message to ${recipientPhone} from School ID ${schoolId}`);

        res.json({
            success: true,
            messageId: sent.key.id,
            timestamp: new Date().toISOString()
        });
    } catch (err) {
        console.error('[WhatsApp-Service] Send test message error:', err);
        res.status(500).json({ error: 'Failed to send WhatsApp message: ' + err.message });
    }
});

/**
 * POST /disconnect — Terminate session & clear auth files for schoolId
 */
app.post('/disconnect', async (req, res) => {
    const { schoolId } = req.body;
    if (!schoolId) return res.status(400).json({ error: 'schoolId is required' });

    const numericId = String(schoolId);
    const session = sessions.get(numericId);

    if (session && session.sock) {
        try {
            await session.sock.logout();
        } catch (e) {}
    }

    const sessionPath = path.join(SESSIONS_DIR, `school_${numericId}`);
    try { fs.rmSync(sessionPath, { recursive: true, force: true }); } catch (e) {}

    sessions.delete(numericId);

    console.log(`[WhatsApp-Service] Session disconnected and wiped for School ID ${numericId}`);

    res.json({
        success: true,
        schoolId: numericId,
        status: 'disconnected'
    });
});

app.listen(PORT, () => {
    console.log(`\n==================================================`);
    console.log(` 🟢 SchoolSync Persistent WhatsApp Service`);
    console.log(` 📡 Listening on: http://localhost:${PORT}`);
    console.log(`==================================================\n`);
    autoRestoreSessions();
});
