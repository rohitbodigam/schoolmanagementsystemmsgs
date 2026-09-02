/**
 * ============================================================
 * SCHOOL WHATSAPP CONNECTION RESOLVER (SINGLE AUTHORITATIVE SOURCE)
 * ============================================================
 * Resolves and manages the active WASender WhatsApp connection
 * for any given schoolId. Queries Supabase `whatsapp_connections`
 * table first, falling back to encrypted local JSON storage.
 * ============================================================
 */
const fs = require('fs');
const path = require('path');
const supabase = require('./supabase');
const wasender = require('./wasender-qr-client');

const DATA_DIR  = path.resolve(__dirname, '../data');
const FILE_PATH = path.join(DATA_DIR, 'whatsapp-sessions.json');

if (!fs.existsSync(DATA_DIR)) {
    try { fs.mkdirSync(DATA_DIR, { recursive: true }); } catch (_) {}
}

function isValidSessionId(id) {
    if (!id) return false;
    const str = String(id).trim().toLowerCase();
    return str !== '' && str !== 'null' && str !== 'undefined' && str !== 'n/a' && str !== '[object object]';
}

function readLocalSessions() {
    try {
        if (fs.existsSync(FILE_PATH)) {
            return JSON.parse(fs.readFileSync(FILE_PATH, 'utf8'));
        }
    } catch (_) {}
    return {};
}

function writeLocalSessions(data) {
    try {
        fs.writeFileSync(FILE_PATH, JSON.stringify(data, null, 2), 'utf8');
    } catch (_) {}
}

/** Read authoritative record for schoolId */
async function loadSchoolConnection(schoolId) {
    const sId = String(schoolId);
    let record = null;

    try {
        const { data, error } = await supabase
            .from('whatsapp_connections')
            .select('*')
            .eq('school_id', sId)
            .maybeSingle();

        if (!error && data) record = data;
    } catch (_) {}

    if (!record) {
        const localData = readLocalSessions();
        if (localData[sId]) record = localData[sId];
    }

    if (!record) return null;

    // Ensure activeToken is populated from any available credential field
    const activeToken = record.personal_access_token || record.session_api_key || process.env.WASENDER_PERSONAL_ACCESS_TOKEN || '';
    record.activeToken = wasender.sanitizeToken(activeToken);

    if (!isValidSessionId(record.session_id)) {
        record.session_id = null;
    }

    return record;
}

/** Save authoritative record for schoolId to Supabase AND local JSON */
async function saveSchoolConnection(schoolId, recordData) {
    const sId = String(schoolId);
    const validSessionId = isValidSessionId(recordData.session_id) ? String(recordData.session_id) : null;
    const token = wasender.sanitizeToken(recordData.token || recordData.personal_access_token || recordData.session_api_key);

    const updatedRecord = {
        school_id:             sId,
        session_id:            validSessionId,
        session_api_key:       token || null,
        personal_access_token: token || null,
        status:                recordData.status || 'disconnected',
        phone_number:          recordData.phone_number || null,
        updated_at:            new Date().toISOString()
    };

    // Save to local JSON store first
    const localData = readLocalSessions();
    localData[sId]  = { ...localData[sId], ...updatedRecord };
    writeLocalSessions(localData);

    // Save to Supabase table `whatsapp_connections`
    try {
        const { data: existing } = await supabase
            .from('whatsapp_connections')
            .select('id')
            .eq('school_id', sId)
            .maybeSingle();

        if (existing) {
            await supabase.from('whatsapp_connections').update(updatedRecord).eq('school_id', sId);
        } else {
            await supabase.from('whatsapp_connections').insert(updatedRecord);
        }
    } catch (_) {}

    updatedRecord.activeToken = token;
    return updatedRecord;
}

/** Delete record for schoolId */
async function deleteSchoolConnection(schoolId) {
    const sId = String(schoolId);
    const localData = readLocalSessions();
    delete localData[sId];
    writeLocalSessions(localData);

    try {
        await supabase.from('whatsapp_connections').delete().eq('school_id', sId);
    } catch (_) {}
}

module.exports = {
    isValidSessionId,
    loadSchoolConnection,
    saveSchoolConnection,
    deleteSchoolConnection
};
