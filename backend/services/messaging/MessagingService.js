/**
 * ============================================================
 * MESSAGING SERVICE — Core Backend Service
 * ============================================================
 * Manages provider initialization, recipient resolution, phone
 * normalization, template variable interpolation, opt-out checks,
 * non-blocking batch queues, and database logging.
 * ============================================================
 */
const supabase = require('../../lib/supabase');
const { normalizePhoneNumber, isValidE164 } = require('../../utils/phone');

// Providers
const MockProvider = require('./providers/MockProvider');
const MetaWhatsAppProvider = require('./providers/MetaWhatsAppProvider');
const WASenderProvider = require('./providers/WASenderProvider');
const TwilioSMSProvider = require('./providers/TwilioSMSProvider');

class MessagingService {
    constructor() {
        this.messagingMode = (process.env.MESSAGING_MODE || 'live').toLowerCase();
        this.whatsappProviderName = (process.env.WHATSAPP_PROVIDER || 'wasender').toLowerCase();
        this.smsProviderName = (process.env.SMS_PROVIDER || 'mock').toLowerCase();
        this.inMemoryLogs = [];

        this.initProviders();
    }

    initProviders() {
        if (this.messagingMode === 'mock') {
            console.log('📱 [MessagingService] Initializing in MOCK mode.');
            this.whatsappProvider = new MockProvider('whatsapp');
            this.smsProvider = new MockProvider('sms');
            return;
        }

        // Production Mode: Load configured providers
        console.log(`📱 [MessagingService] Initializing in PRODUCTION mode (WA: ${this.whatsappProviderName}, SMS: ${this.smsProviderName}).`);
        
        if (this.whatsappProviderName === 'meta') {
            this.whatsappProvider = new MetaWhatsAppProvider();
        } else {
            this.whatsappProvider = new WASenderProvider();
        }

        if (this.smsProviderName === 'twilio') {
            this.smsProvider = new TwilioSMSProvider();
        } else {
            this.smsProvider = new MockProvider('sms');
        }
    }

    getProvider(channel) {
        return (channel === 'whatsapp') ? this.whatsappProvider : this.smsProvider;
    }

    async resolveSchoolName(schoolId) {
        if (!schoolId) return 'Springfield International Academy';
        try {
            const { data } = await supabase
                .from('schools')
                .select('name')
                .eq('id', schoolId)
                .maybeSingle();

            if (data && data.name) return data.name;
        } catch (_) {}
        return 'Springfield International Academy';
    }

    formatDisplayDate(dStr) {
        if (!dStr) return null;
        try {
            const dt = new Date(dStr);
            if (!isNaN(dt.getTime())) {
                const day = String(dt.getDate()).padStart(2, '0');
                const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                const month = months[dt.getMonth()];
                const year = dt.getFullYear();
                return `${day}-${month}-${year}`;
            }
        } catch (_) {}
        return dStr;
    }

    /**
     * Interpolates template text with variable values.
     * e.g. "Dear Parent, Your child {{student_name}} was marked absent today ({{date}}) at {{school_name}}."
     */
    interpolate(templateText, variables = {}) {
        if (!templateText) return '';
        let result = String(templateText);

        const context = {};
        for (const [key, value] of Object.entries(variables || {})) {
            if (value !== undefined && value !== null && value !== '') {
                context[key] = String(value);
                const camelKey = key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
                const snakeKey = key.replace(/([A-Z])/g, '_$1').toLowerCase();
                context[camelKey] = String(value);
                context[snakeKey] = String(value);
            }
        }

        // Auto-format date if provided or fallback to today's date
        if (context.date) {
            context.date = this.formatDisplayDate(context.date) || context.date;
        } else {
            const todayStr = new Date().toISOString().split('T')[0];
            context.date = this.formatDisplayDate(todayStr);
        }

        // Replace placeholders
        result = result.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, p1) => {
            const rawKey = p1.trim();
            const snakeKey = rawKey.replace(/([A-Z])/g, '_$1').toLowerCase();

            if (context[rawKey] !== undefined && context[rawKey] !== null && context[rawKey] !== '') {
                return context[rawKey];
            }
            if (context[snakeKey] !== undefined && context[snakeKey] !== null && context[snakeKey] !== '') {
                return context[snakeKey];
            }
            return match; // Leave unresolved for validation
        });

        return result;
    }

    /**
     * Returns array of unresolved variable names found in text.
     */
    findUnresolvedVariables(text) {
        if (!text) return [];
        const matches = text.match(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g) || [];
        const vars = matches.map(m => m.replace(/[\{\}\s]/g, ''));
        return [...new Set(vars)];
    }

    /**
     * Check if recipient has opted out of specified channel
     */
    async isOptedOut(schoolId, phone, channel) {
        if (!schoolId || !phone) return false;
        try {
            const normalized = normalizePhoneNumber(phone);
            const { data, error } = await supabase
                .from('communication_preferences')
                .select('*')
                .eq('school_id', schoolId)
                .eq('phone', normalized)
                .single();

            if (error || !data) return false;
            if (channel === 'whatsapp' && data.whatsapp_enabled === false) return true;
            if (channel === 'sms' && data.sms_enabled === false) return true;
            return false;
        } catch(e) {
            return false;
        }
    }

    /**
     * Dispatch a single message to a recipient
     */
    async sendMessage({ schoolId, senderUserId, recipientType, recipientId, recipientName, phone, channel, templateId, message, variables = {} }) {
        if (!schoolId || !senderUserId || !phone || !message) {
            throw new Error('schoolId, senderUserId, phone, and message are required');
        }

        const targetChannel = (channel || 'whatsapp').toLowerCase();
        const normalizedPhone = normalizePhoneNumber(phone);

        // Check opt-out
        const optedOut = await this.isOptedOut(schoolId, normalizedPhone, targetChannel);
        if (optedOut) {
            const optOutLog = await this.logMessage({
                schoolId, senderUserId, recipientType, recipientId, recipientName,
                phone: normalizedPhone, channel: targetChannel, templateId, message,
                status: 'failed', providerMessageId: null, errorMessage: `Recipient has opted out of ${targetChannel}`
            });
            return { success: false, status: 'failed', error: `Recipient has opted out of ${targetChannel}`, log: optOutLog };
        }

        // Auto-resolve school name if not provided
        let schoolName = variables.school_name || variables.schoolName;
        if (!schoolName && schoolId) {
            schoolName = await this.resolveSchoolName(schoolId);
        }

        const mergedVariables = {
            school_name:  schoolName || 'Springfield International Academy',
            schoolName:   schoolName || 'Springfield International Academy',
            student_name: recipientName || variables.student_name || '',
            studentName:  recipientName || variables.student_name || '',
            ...variables
        };

        // Interpolate message
        const finalMessage = this.interpolate(message, mergedVariables);

        // Validation check for unresolved template placeholders
        const unresolved = this.findUnresolvedVariables(finalMessage);
        if (unresolved.length > 0) {
            const errorMsg = `Unresolved template variables: {{${unresolved.join('}}, {{')}}}`;
            console.warn(`[MessagingService] Dispatch aborted due to unresolved template variables: ${errorMsg}`);

            await this.logMessage({
                schoolId, senderUserId, recipientType, recipientId, recipientName,
                phone: normalizedPhone, channel: targetChannel, templateId, message: finalMessage,
                status: 'failed', providerMessageId: null, errorMessage: errorMsg
            });

            return {
                success: false,
                status: 'failed',
                error: errorMsg,
                unresolvedVariables: unresolved
            };
        }

        // Select provider
        const provider = this.getProvider(targetChannel);

        try {
            const dispatchRes = await provider.sendSingle({
                to: normalizedPhone,
                message: finalMessage,
                templateId,
                metadata: { schoolId, senderUserId, recipientId, recipientName }
            });

            // Log result to DB
            const logEntry = await this.logMessage({
                schoolId,
                senderUserId,
                recipientType: recipientType || 'parent',
                recipientId: recipientId ? String(recipientId) : null,
                recipientName: recipientName || 'Recipient',
                phone: normalizedPhone,
                channel: targetChannel,
                templateId: templateId ? Number(templateId) : null,
                message: finalMessage,
                status: dispatchRes.success ? 'sent' : 'failed',
                providerMessageId: dispatchRes.providerMessageId || null,
                errorMessage: dispatchRes.error || null,
                sentAt: dispatchRes.success ? new Date().toISOString() : null
            });

            return {
                success: dispatchRes.success,
                status: dispatchRes.status,
                providerMessageId: dispatchRes.providerMessageId,
                error: dispatchRes.error,
                log: logEntry
            };
        } catch (err) {
            console.error(`[MessagingService] Dispatch error for ${normalizedPhone}:`, err);
            const errLog = await this.logMessage({
                schoolId, senderUserId, recipientType, recipientId, recipientName,
                phone: normalizedPhone, channel: targetChannel, templateId, message: finalMessage,
                status: 'failed', providerMessageId: null, errorMessage: err.message
            });
            return { success: false, status: 'failed', error: err.message, log: errLog };
        }
    }

    /**
     * Dispatch non-blocking bulk messages in background batches of 10
     */
    async sendBulk({ schoolId, senderUserId, recipients, channel, templateId, message, defaultVariables = {} }) {
        if (!Array.isArray(recipients) || recipients.length === 0) {
            return { success: true, count: 0, message: 'No recipients specified' };
        }

        const batchSize = 10;
        const total = recipients.length;
        let processedCount = 0;
        let successCount = 0;
        let failCount = 0;

        console.log(`🚀 [MessagingService] Enqueuing bulk dispatch of ${total} messages for School ${schoolId}`);

        // Non-blocking processing routine
        setImmediate(async () => {
            for (let i = 0; i < total; i += batchSize) {
                const chunk = recipients.slice(i, i + batchSize);
                await Promise.all(chunk.map(async (r) => {
                    try {
                        const mergedVars = { ...defaultVariables, ...r.variables, student_name: r.studentName || r.name, parent_name: r.parentName || r.guardian, class: r.class };
                        const res = await this.sendMessage({
                            schoolId,
                            senderUserId,
                            recipientType: r.recipientType || 'parent',
                            recipientId: r.id,
                            recipientName: r.name || r.studentName,
                            phone: r.phone || r.guardianPhone,
                            channel,
                            templateId,
                            message,
                            variables: mergedVars
                        });
                        if (res.success) successCount++;
                        else failCount++;
                    } catch(e) {
                        failCount++;
                    } finally {
                        processedCount++;
                    }
                }));
                // Short 50ms pause between batches to avoid event loop starvation
                await new Promise(res => setTimeout(res, 50));
            }
            console.log(`✅ [MessagingService] Bulk dispatch complete for School ${schoolId}: ${successCount} sent, ${failCount} failed out of ${total}`);
        });

        return {
            success: true,
            status: 'queued',
            totalRecipients: total,
            message: `Dispatched bulk campaign for ${total} recipients in background`
        };
    }

    /**
     * Write message log entry to Supabase message_logs table (with in-memory fallback)
     */
    async logMessage(logData) {
        const memEntry = {
            id: Date.now() + Math.floor(Math.random() * 1000),
            school_id: logData.schoolId,
            sender_user_id: logData.senderUserId,
            recipient_type: logData.recipientType || 'parent',
            recipient_id: logData.recipientId ? String(logData.recipientId) : null,
            recipient_name: logData.recipientName || 'Recipient',
            recipient_phone: logData.phone,
            channel: logData.channel,
            template_id: logData.templateId || null,
            message: logData.message,
            status: logData.status || 'queued',
            provider_message_id: logData.providerMessageId || null,
            error_message: logData.errorMessage || null,
            created_at: new Date().toISOString(),
            sent_at: logData.sentAt || (logData.status === 'sent' ? new Date().toISOString() : null)
        };

        this.inMemoryLogs.unshift(memEntry);
        if (this.inMemoryLogs.length > 500) this.inMemoryLogs.pop();

        try {
            const { data, error } = await supabase
                .from('message_logs')
                .insert({
                    school_id: logData.schoolId,
                    sender_user_id: logData.senderUserId,
                    recipient_type: logData.recipientType || 'parent',
                    recipient_id: logData.recipientId ? String(logData.recipientId) : null,
                    recipient_name: logData.recipientName || null,
                    recipient_phone: logData.phone,
                    channel: logData.channel,
                    template_id: logData.templateId || null,
                    message: logData.message,
                    status: logData.status || 'queued',
                    provider_message_id: logData.providerMessageId || null,
                    error_message: logData.errorMessage || null,
                    sent_at: logData.sentAt || (logData.status === 'sent' ? new Date().toISOString() : null)
                })
                .select()
                .single();

            if (error) {
                console.warn('[MessagingService] DB log write notice (using memory fallback):', error.message);
                return memEntry;
            }
            return data;
        } catch(e) {
            console.warn('[MessagingService] DB log exception (using memory fallback):', e.message);
            return memEntry;
        }
    }
}

// Export singleton instance
module.exports = new MessagingService();
