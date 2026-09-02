/**
 * ============================================================
 * MOCK MESSAGING PROVIDER — Safe Local Testing & Development
 * ============================================================
 * Generates simulated message IDs and delivery outcomes without
 * contacting external APIs or charging credits.
 * ============================================================
 */
const BaseProvider = require('./BaseProvider');
const crypto = require('crypto');

class MockProvider extends BaseProvider {
    constructor(channel = 'whatsapp') {
        super(channel, `Mock${channel.toUpperCase()}Provider`);
    }

    async sendSingle({ to, message, templateId, metadata }) {
        // Simulate small network latency (20ms)
        await new Promise(r => setTimeout(r, 20));

        const prefix = this.channel === 'whatsapp' ? 'mock_wa' : 'mock_sms';
        const randomHash = crypto.randomBytes(6).toString('hex');
        const providerMessageId = `${prefix}_${Date.now()}_${randomHash}`;

        console.log(`\n📱 [Mock${this.channel.toUpperCase()}] Dispatching to: ${to}`);
        console.log(`   Content: "${message.slice(0, 100)}${message.length > 100 ? '...' : ''}"`);
        console.log(`   ID: ${providerMessageId}\n`);

        return {
            success: true,
            providerMessageId,
            status: 'sent',
            channel: this.channel,
            sentAt: new Date().toISOString()
        };
    }

    parseWebhookEvent(req) {
        // Allows testing simulated webhooks locally
        const { providerMessageId, status, error } = req.body || {};
        if (!providerMessageId) return null;
        return {
            providerMessageId,
            status: status || 'delivered',
            errorMessage: error || null
        };
    }
}

module.exports = MockProvider;
