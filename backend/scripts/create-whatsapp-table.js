/**
 * ============================================================
 * WHATSAPP CONNECTIONS TABLE MIGRATION SCRIPT
 * ============================================================
 * Creates `whatsapp_connections` table in Supabase PostgreSQL.
 *
 * Per-school schema:
 *   school_id          → Unique per school
 *   session_id         → WASender session ID (returned by POST /api/whatsapp-sessions)
 *   session_api_key    → WASender session API key (for send-message calls)
 *   status             → 'connecting' | 'qr_required' | 'connected' | 'disconnected'
 *   phone_number       → WhatsApp number after connection
 *   updated_at         → Last status change timestamp
 * ============================================================
 */
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const supabase = require('../lib/supabase');

const DDL = `
CREATE TABLE IF NOT EXISTS whatsapp_connections (
    id              SERIAL PRIMARY KEY,
    school_id       TEXT NOT NULL UNIQUE,
    session_id      TEXT,
    session_api_key TEXT,
    status          VARCHAR(30) NOT NULL DEFAULT 'disconnected',
    phone_number    VARCHAR(50),
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);
`;

async function createWhatsAppTable() {
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('📦 WHATSAPP_CONNECTIONS TABLE — MIGRATION CHECK');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    try {
        // Check if table already exists and has required columns
        const { data, error } = await supabase
            .from('whatsapp_connections')
            .select('id, school_id, session_id, session_api_key, status, phone_number')
            .limit(1);

        if (!error) {
            console.log('✅ whatsapp_connections table exists with correct schema.');
            return;
        }

        console.log('⚠️  Table check:', error.message);
        console.log('\n📋 Run the following SQL in your Supabase SQL Editor:\n');
        console.log(DDL);
        console.log('\n💡 Also run this if upgrading from an older schema:');
        console.log(`ALTER TABLE whatsapp_connections ADD COLUMN IF NOT EXISTS session_id TEXT;`);
        console.log(`ALTER TABLE whatsapp_connections ADD COLUMN IF NOT EXISTS session_api_key TEXT;`);
        console.log(`ALTER TABLE whatsapp_connections ALTER COLUMN school_id TYPE TEXT USING school_id::TEXT;`);

    } catch (err) {
        console.error('Migration check error:', err);
    }
}

createWhatsAppTable();
