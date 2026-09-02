/**
 * ============================================================
 * WASENDER API CLIENT HELPER
 * ============================================================
 * Handles outgoing HTTP requests to the WASender WhatsApp API Gateway.
 * Enforces per-school instance_id and api_key isolation.
 * ============================================================
 */
const https = require('https');
const http = require('http');

const WASENDER_BASE_URL = process.env.WASENDER_BASE_URL || 'https://wasenderapi.com/api';

/**
 * Standardize recipient phone number to digits only (e.g. 919876543210)
 */
function formatPhone(phone) {
    let clean = String(phone || '').replace(/\D/g, '');
    if (clean.length === 10) clean = '91' + clean; // Default to India (+91) if 10 digits
    return clean;
}

/**
 * Send a single text message via WASender API
 */
async function sendTextMessage({ apiKey, instanceId, recipientPhone, text }) {
    const mode = process.env.MESSAGING_MODE || 'live';
    const cleanPhone = formatPhone(recipientPhone);

    if (!cleanPhone || cleanPhone.length < 10) {
        throw new Error('Invalid recipient phone number');
    }

    if (!text) {
        throw new Error('Message text cannot be empty');
    }

    // Mock Mode fallback for local testing without external API balance
    if (mode === 'mock' || (apiKey && apiKey.startsWith('mock_'))) {
        console.log(`[WASender Client - MOCK] Simulated dispatch to ${cleanPhone} (Instance: ${instanceId || 'default'})`);
        return {
            success: true,
            mode: 'mock',
            message_id: `MOCK_WAS_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
            status: 'queued',
            recipientPhone: cleanPhone,
            timestamp: new Date().toISOString()
        };
    }

    if (!apiKey) {
        throw new Error('WASender API Key is required');
    }

    const payload = JSON.stringify({
        to: cleanPhone,
        text: text,
        instance_id: instanceId || undefined
    });

    const targetUrl = new URL(WASENDER_BASE_URL.endsWith('/') ? `${WASENDER_BASE_URL}send-message` : `${WASENDER_BASE_URL}/send-message`);
    const transport = targetUrl.protocol === 'https:' ? https : http;

    return new Promise((resolve, reject) => {
        const options = {
            hostname: targetUrl.hostname,
            port: targetUrl.port || (targetUrl.protocol === 'https:' ? 443 : 80),
            path: targetUrl.pathname + targetUrl.search,
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(payload)
            },
            timeout: 10000
        };

        const req = transport.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                let parsed = {};
                try { parsed = JSON.parse(data); } catch(e) { parsed = { raw: data }; }

                if (res.statusCode >= 200 && res.statusCode < 300) {
                    resolve({
                        success: true,
                        status: parsed.status || 'sent',
                        message_id: parsed.message_id || parsed.id || `WAS_${Date.now()}`,
                        data: parsed
                    });
                } else {
                    reject(new Error(parsed.message || parsed.error || `WASender API returned HTTP ${res.statusCode}`));
                }
            });
        });

        req.on('error', (err) => reject(new Error('WASender network error: ' + err.message)));
        req.on('timeout', () => {
            req.destroy();
            reject(new Error('WASender request timed out after 10 seconds'));
        });

        req.write(payload);
        req.end();
    });
}

module.exports = {
    sendTextMessage,
    formatPhone
};
