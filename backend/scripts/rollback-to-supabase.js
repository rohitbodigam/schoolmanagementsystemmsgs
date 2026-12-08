/**
 * ============================================================
 * SCRIPT: ROLLBACK TO SUPABASE / POSTGRESQL
 * ============================================================
 * Syncs any updated operational data from Google Sheets back into
 * Supabase/PostgreSQL for a pilot school at the end of the pilot period,
 * or allows immediate rollback simply by removing the school from
 * pilot configuration.
 *
 * Usage:
 *   node backend/scripts/rollback-to-supabase.js --schoolId=1 --confirm
 * ============================================================
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const supabase = require('../lib/supabase');
const SheetsClient = require('../lib/sheets-client');
const { SCHEMAS } = require('../lib/sheets-schema');
const schoolSheetsConfig = require('../lib/school-sheets-config');

async function syncTabToSupabase(spreadsheetId, schoolId, schemaKey, supabaseTable) {
    const schema = SCHEMAS[schemaKey];
    process.stdout.write(`   - Syncing tab "${schema.tabName}" -> Supabase ${supabaseTable}... `);

    const rows = await SheetsClient.getTabRows(spreadsheetId, schema.tabName);
    if (!rows || rows.length <= 1) {
        console.log(`ℹ️  No records in sheet (0 rows)`);
        return 0;
    }

    const headers = rows[0];
    const records = [];

    for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        if (!row || !row[0]) continue;
        const parsed = schema.parseRow(row, headers);
        if (Number(parsed.school_id) === Number(schoolId)) {
            // Remove audit helpers not present in raw DB table if needed
            delete parsed.created_by;
            delete parsed.updated_by;
            records.push(parsed);
        }
    }

    if (records.length === 0) {
        console.log(`ℹ️  No matching records for school (0 rows)`);
        return 0;
    }

    // Upsert into Supabase in chunks of 50
    const chunkSize = 50;
    for (let i = 0; i < records.length; i += chunkSize) {
        const chunk = records.slice(i, i + chunkSize);
        const { error } = await supabase.from(supabaseTable).upsert(chunk);
        if (error) {
            console.log(`❌ Failed: ${error.message}`);
            throw error;
        }
    }

    console.log(`✅ Synced ${records.length} rows`);
    return records.length;
}

async function run() {
    const args = process.argv.slice(2);
    const schoolArg = args.find(a => a.startsWith('--schoolId='));
    const isConfirmed = args.includes('--confirm');

    if (!schoolArg || !isConfirmed) {
        console.log('======================================================');
        console.log('🔄 SCRIPT: ROLLBACK DATA SYNC TO SUPABASE');
        console.log('======================================================');
        console.log('This script reads operational data from Google Sheets and');
        console.log('upserts all records back into Supabase PostgreSQL.');
        console.log('\nUsage:');
        console.log('  node backend/scripts/rollback-to-supabase.js --schoolId=<ID> --confirm\n');
        process.exit(1);
    }

    const schoolId = schoolArg.split('=')[1];
    const isPilot = schoolSheetsConfig.isPilotSchool(schoolId);
    if (!isPilot) {
        console.error(`❌ School ID ${schoolId} is not configured as a pilot school.`);
        process.exit(1);
    }

    const spreadsheetId = schoolSheetsConfig.getSpreadsheetId(schoolId);

    console.log('======================================================');
    console.log(`🔄 SYNCING GOOGLE SHEETS DATA BACK TO SUPABASE`);
    console.log(`   School ID: ${schoolId}`);
    console.log(`   Source Google Spreadsheet ID: ${spreadsheetId}`);
    console.log('======================================================\n');

    let totalSynced = 0;
    totalSynced += await syncTabToSupabase(spreadsheetId, schoolId, 'Students', 'students');
    totalSynced += await syncTabToSupabase(spreadsheetId, schoolId, 'Teachers', 'teachers');
    totalSynced += await syncTabToSupabase(spreadsheetId, schoolId, 'Attendance', 'attendance');
    totalSynced += await syncTabToSupabase(spreadsheetId, schoolId, 'Marks', 'marks');
    totalSynced += await syncTabToSupabase(spreadsheetId, schoolId, 'Fees', 'fees');
    totalSynced += await syncTabToSupabase(spreadsheetId, schoolId, 'FeePayments', 'fee_payments');
    totalSynced += await syncTabToSupabase(spreadsheetId, schoolId, 'Announcements', 'announcements');
    totalSynced += await syncTabToSupabase(spreadsheetId, schoolId, 'Subjects', 'subjects');
    totalSynced += await syncTabToSupabase(spreadsheetId, schoolId, 'ClassSubjects', 'class_subjects');

    console.log('\n======================================================');
    console.log(`🎉 DATA SYNC COMPLETE!`);
    console.log(`   Total records synced to Supabase: ${totalSynced}`);
    console.log(`\nTo switch this school back to Supabase permanently:`);
    console.log(`   Remove or comment out PILOT_SCHOOL_${schoolId === '1' ? 'A' : 'B'}_ID`);
    console.log(`   in backend/.env and restart the server.`);
    console.log('======================================================\n');
}

if (require.main === module) {
    run().catch(err => {
        console.error('\nFatal error during rollback sync:', err);
        process.exit(1);
    });
}
