/**
 * ============================================================
 * SCHOOL SHEETS CONFIG — Secure School → Spreadsheet Mapping
 * ============================================================
 * Maps pilot school IDs to Google Spreadsheet IDs.
 * Configuration is loaded exclusively from environment variables.
 * Frontend-supplied spreadsheet IDs are NEVER accepted.
 * ============================================================
 */

const PILOT_SCHOOLS = {};

function loadConfig() {
    // Pilot School A
    const aId = process.env.PILOT_SCHOOL_A_ID;
    const aSheet = process.env.PILOT_SCHOOL_A_SPREADSHEET_ID;
    if (aId && aSheet) {
        PILOT_SCHOOLS[String(aId)] = { spreadsheetId: aSheet, label: 'Pilot School A' };
    }

    // Pilot School B
    const bId = process.env.PILOT_SCHOOL_B_ID;
    const bSheet = process.env.PILOT_SCHOOL_B_SPREADSHEET_ID;
    if (bId && bSheet) {
        PILOT_SCHOOLS[String(bId)] = { spreadsheetId: bSheet, label: 'Pilot School B' };
    }

    const count = Object.keys(PILOT_SCHOOLS).length;
    if (count > 0) {
        console.info(`[SheetsConfig] Loaded ${count} pilot school(s): ${Object.keys(PILOT_SCHOOLS).join(', ')}`);
    } else {
        console.info('[SheetsConfig] No pilot schools configured — all schools use Supabase.');
    }
}

// Load configuration on startup
loadConfig();

/**
 * Returns true if schoolId is a pilot school using Google Sheets.
 */
function isPilotSchool(schoolId) {
    return PILOT_SCHOOLS.hasOwnProperty(String(schoolId));
}

/**
 * Returns the Google Spreadsheet ID for a pilot school, or null.
 */
function getSpreadsheetId(schoolId) {
    const config = PILOT_SCHOOLS[String(schoolId)];
    return config ? config.spreadsheetId : null;
}

/**
 * Returns 'sheets' for pilot schools, 'supabase' for all others.
 */
function getProviderType(schoolId) {
    return isPilotSchool(schoolId) ? 'sheets' : 'supabase';
}

/**
 * Returns an array of all configured pilot schools.
 */
function listPilotSchools() {
    return Object.entries(PILOT_SCHOOLS).map(([id, config]) => ({
        schoolId: id,
        ...config,
    }));
}

module.exports = {
    isPilotSchool,
    getSpreadsheetId,
    getProviderType,
    listPilotSchools,
    PILOT_SCHOOLS,
};
