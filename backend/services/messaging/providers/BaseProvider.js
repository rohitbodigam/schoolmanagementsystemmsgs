/**
 * ============================================================
 * BASE MESSAGING PROVIDER — Abstract Contract
 * ============================================================
 */

class BaseProvider {
    constructor(channel, name) {
        this.channel = channel; // 'whatsapp' or 'sms'
        this.name = name;
    }

    /**
     * Send a single message.
     * Must return { success: boolean, providerMessageId: string, status: string, error?: string }
     */
    async sendSingle({ to, message, templateId, metadata }) {
        throw new Error(`sendSingle() not implemented in ${this.constructor.name}`);
    }

    /**
     * Send a bulk batch of messages.
     * Default implementation iterates over recipients.
     */
    async sendBulk({ recipients, message, templateId, metadata }) {
        const results = [];
        for (const item of recipients) {
            try {
                const res = await this.sendSingle({
                    to: item.phone,
                    message: item.interpolatedMessage || message,
                    templateId,
                    metadata: { ...metadata, recipientId: item.id, recipientName: item.name }
                });
                results.push({ ...item, ...res });
            } catch (err) {
                results.push({
                    ...item,
                    success: false,
                    status: 'failed',
                    error: err.message
                });
            }
        }
        return results;
    }

    /**
     * Verify incoming webhook payload from provider (if supported)
     */
    verifyWebhook(req) {
        return true;
    }

    /**
     * Parse webhook payload into standardized delivery event:
     * { providerMessageId, status: 'delivered'|'failed'|'sent', errorMessage }
     */
    parseWebhookEvent(req) {
        return null;
    }
}

module.exports = BaseProvider;
