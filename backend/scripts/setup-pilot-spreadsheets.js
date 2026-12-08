/**
 * ============================================================
 * SCRIPT: SETUP PILOT SPREADSHEETS
 * ============================================================
 * Configures the 9 tabs and stable header rows for School A and
 * School B Google Spreadsheets using the Google Sheets API v4.
 *
 * Usage:
 *   node backend/scripts/setup-pilot-spreadsheets.js
 *
 * Pre-requisites:
 *   1. Create two private Google Spreadsheets in Google Drive:
 *      - Pilot School A Spreadsheet
 *      - Pilot School B Spreadsheet
 *   2. Create a Google Cloud Service Account with Google Sheets API enabled.
 *   3. Share BOTH spreadsheets with the Service Account email (Editor permissions).
 *   4. Set the following environment variables in backend/.env:
 *      GOOGLE_SERVICE_ACCOUNT_EMAIL="your-service-account@project.iam.gserviceaccount.com"
 *      GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
 *      (or GOOGLE_SERVICE_ACCOUNT_KEY_PATH="path/to/service-account.json")
 *      PILOT_SCHOOL_A_ID="1"
 *      PILOT_SCHOOL_A_SPREADSHEET_ID="<spreadsheet-id-for-school-a>"
 *      PILOT_SCHOOL_B_ID="2"
 *      PILOT_SCHOOL_B_SPREADSHEET_ID="<spreadsheet-id-for-school-b>"
 * ============================================================
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const SheetsClient = require('../lib/sheets-client');
const { SCHEMAS, TABS } = require('../lib/sheets-schema');
const schoolSheetsConfig = require('../lib/school-sheets-config');

async function setupSpreadsheet(label, spreadsheetId) {
    console.log(`\n======================================================`);
    console.log(`🔧 Setting up ${label}: [${spreadsheetId}]`);
    console.log(`======================================================`);

    try {
        const metadata = await SheetsClient.getSpreadsheetMetadata(spreadsheetId);
        console.log(`✅ Connected successfully to spreadsheet: "${metadata.properties?.title || spreadsheetId}"`);

        for (const tabKey of TABS) {
            const schema = SCHEMAS[tabKey];
            process.stdout.write(`   - Initializing tab "${schema.tabName}" (${schema.headers.length} headers)... `);
            await SheetsClient.ensureTabAndHeaders(spreadsheetId, schema.tabName, schema.headers);
            console.log('✅ Done');
        }

        console.log(`🎉 Setup complete for ${label}! All 9 tabs initialized.`);
    } catch (err) {
        console.error(`❌ Failed setting up ${label}:`, err.message);
        throw err;
    }
}

async function run() {
    console.log('======================================================');
    console.log('🚀 SCHOOLSYNC PILOT SPREADSHEETS INITIALIZATION');
    console.log('======================================================');

    if (!SheetsClient.isConfigured()) {
        console.error('\n❌ Google Sheets API credentials are not configured in backend/.env');
        console.error('\nPlease configure one of the following:');
        console.error('  - GOOGLE_SERVICE_ACCOUNT_KEY_PATH=credentials.json');
        console.error('  - GOOGLE_SERVICE_ACCOUNT_JSON={"type":"service_account",...}');
        console.error('  - GOOGLE_SERVICE_ACCOUNT_EMAIL=... and GOOGLE_PRIVATE_KEY=...');
        process.exit(1);
    }

    const pilotSchools = schoolSheetsConfig.listPilotSchools();
    if (pilotSchools.length === 0) {
        console.error('\n❌ No pilot schools found in environment variables.');
        console.error('Please configure PILOT_SCHOOL_A_ID and PILOT_SCHOOL_A_SPREADSHEET_ID in backend/.env');
        process.exit(1);
    }

    console.log(`Found ${pilotSchools.length} configured pilot school(s):`);
    pilotSchools.forEach(p => console.log(`  - School ID ${p.schoolId} (${p.label}) -> Spreadsheet ${p.spreadsheetId}`));

    for (const pilot of pilotSchools) {
        await setupSpreadsheet(pilot.label, pilot.spreadsheetId);
    }

    console.log('\n======================================================');
    console.log('✅ ALL PILOT SPREADSHEETS INITIALIZED SUCCESSFULLY!');
    console.log('======================================================\n');
}

if (require.main === module) {
    run().catch(err => {
        console.error('\nFatal error during setup:', err);
        process.exit(1);
    });
}

module.exports = { setupSpreadsheet };
