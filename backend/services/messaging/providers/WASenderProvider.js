/**
 * ============================================================
 * WASENDER WHATSAPP PROVIDER — Production Integration
 * ============================================================
 * Extends BaseProvider to dispatch live WhatsApp messages
 * via WASender API using school-scoped WhatsApp session records.
 * ============================================================
 */
const BaseProvider = require('./BaseProvider');
const wasender = require('../../../lib/wasender-qr-client');
const { loadSchoolConnection } = require('../../../lib/school-whatsapp-resolver');

class WASenderProvider extends BaseProvider {
    constructor() {
        super('whatsapp', 'wasender');
    }

    async sendSingle({ to, message, templateId, metadata = {} }) {
        const schoolId = metadata.schoolId;
        if (!schoolId) {
            return { success: false, status: 'failed', error: 'School context required for WASender dispatch' };
        }

        const rec = await loadSchoolConnection(schoolId);

        if (!rec || !rec.activeToken) {
            return { success: false, status: 'failed', error: 'WhatsApp is not connected for your school. Please connect WhatsApp in WhatsApp Settings.' };
        }

        const token = rec.activeToken;
        const cleanDigits = wasender.formatPhone(to);

        // Pre-verify recipient on WhatsApp
        const waCheck = await wasender.checkOnWhatsApp(cleanDigits, token);
        if (waCheck.exists === false) {
            return { success: false, status: 'failed', error: 'The recipient number is not registered on WhatsApp.' };
        }

        // Verify connected status
        const waStatus = await wasender.getSessionStatus(rec.session_id, token);
        if (!waStatus.connected) {
            return { success: false, status: 'failed', error: `WhatsApp session is not connected (Status: ${waStatus.status}). Please connect WhatsApp in Settings.` };
        }

        // Send message using the school's active credential
        const sendRes = await wasender.sendTextMessage({
            sessionId:      rec.session_id,
            sessionApiKey:  token,
            recipientPhone: cleanDigits,
            text:           message,
            token:          token
        });

        // Track delivery status lifecycle
        let currentStatus = sendRes.status || 'in_progress';
        const msgId = sendRes.messageId;

        for (let i = 0; i < 3; i++) {
            await new Promise(r => setTimeout(r, 1200));
            try {
                const info = await wasender.getMessageInfo(msgId, token);
                if (info && info.status && info.status !== 'unknown') {
                    const s = String(info.status).toLowerCase();
                    if (s === '1' || s === 'sent') currentStatus = 'sent';
                    else if (s === '2' || s === 'delivered') { currentStatus = 'delivered'; break; }
                    else if (s === '3' || s === 'read') { currentStatus = 'read'; break; }
                    else if (s === '0' || s === 'failed') { currentStatus = 'failed'; break; }
                }
            } catch (_) {}
        }

        return {
            success:           true,
            providerMessageId: msgId,
            status:            currentStatus,
            recipientPhone:    cleanDigits
        };
    }
}

module.exports = WASenderProvider;
