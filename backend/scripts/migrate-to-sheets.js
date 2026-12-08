/**
 * ============================================================
 * SCRIPT: MIGRATE SUPABASE DATA TO GOOGLE SHEETS
 * ============================================================
 * Deliberate, verified migration of operational data from Supabase
 * into the Google Spreadsheet for a specific pilot school.
 *
 * Safety protections:
 *  - Requires explicit confirmation flag (--confirm)
 *  - Preserves all Supabase records untouched as rollback backup
 *  - Validates Google connection and target spreadsheet before write
 *  - Preserves exact IDs and foreign-key relationships
 *
 * Usage:
 *   node backend/scripts/migrate-to-sheets.js --schoolId=1 --confirm
 * ============================================================
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const supabase = require('../lib/supabase');
const SheetsClient = require('../lib/sheets-client');
const { SCHEMAS, TABS } = require('../lib/sheets-schema');
const schoolSheetsConfig = require('../lib/school-sheets-config');
const { setupSpreadsheet } = require('./setup-pilot-spreadsheets');

async function migrateTable(spreadsheetId, schoolId, schemaKey, supabaseTable) {
    const schema = SCHEMAS[schemaKey];
    process.stdout.write(`   - Migrating ${supabaseTable} -> tab "${schema.tabName}"... `);

    // Fetch records from Supabase
    const { data: rows, error } = await supabase
        .from(supabaseTable)
        .select('*')
        .eq('school_id', schoolId);

    if (error) {
        console.log(`❌ Failed: ${error.message}`);
        throw error;
    }

    if (!rows || rows.length === 0) {
        console.log(`ℹ️  No records (0 rows)`);
        return 0;
    }

    // Convert rows to spreadsheet format
    const sheetRows = rows.map(r => schema.toRow(r, schema.headers));

    // Append batch
    await SheetsClient.appendRows(spreadsheetId, schema.tabName, sheetRows);
    console.log(`✅ Migrated ${rows.length} rows`);
    return rows.length;
}

async function run() {
    const args = process.argv.slice(2);
    const schoolArg = args.find(a => a.startsWith('--schoolId='));
    const isConfirmed = args.includes('--confirm');

    if (!schoolArg || !isConfirmed) {
        console.log('======================================================');
        console.log('⚠️  DELIBERATE MIGRATION PROTOCOL');
        console.log('======================================================');
        console.log('To prevent accidental data writes, this command requires:');
        console.log('  1. An explicit schoolId: --schoolId=<ID>');
        console.log('  2. An explicit confirmation flag: --confirm');
        console.log('\nExample:');
        console.log('  node backend/scripts/migrate-to-sheets.js --schoolId=1 --confirm\n');
        process.exit(1);
    }

    const schoolId = schoolArg.split('=')[1];
    const isPilot = schoolSheetsConfig.isPilotSchool(schoolId);
    if (!isPilot) {
        console.error(`❌ School ID ${schoolId} is not configured as a pilot school in backend/.env`);
        process.exit(1);
    }

    const spreadsheetId = schoolSheetsConfig.getSpreadsheetId(schoolId);
    console.log('======================================================');
    console.log(`🚀 STARTING MIGRATION FOR PILOT SCHOOL ID: ${schoolId}`);
    console.log(`   Target Google Spreadsheet ID: ${spreadsheetId}`);
    console.log('======================================================\n');

    // 1. Initialize tabs & headers first
    await setupSpreadsheet(`Pilot School ${schoolId}`, spreadsheetId);

    console.log('\nCopying operational data from Supabase to Google Sheets:');

    let totalMigrated = 0;
    totalMigrated += await migrateTable(spreadsheetId, schoolId, 'Students', 'students');
    totalMigrated += await migrateTable(spreadsheetId, schoolId, 'Teachers', 'teachers');
    totalMigrated += await migrateTable(spreadsheetId, schoolId, 'Attendance', 'attendance');
    totalMigrated += await migrateTable(spreadsheetId, schoolId, 'Marks', 'marks');
    totalMigrated += await migrateTable(spreadsheetId, schoolId, 'Fees', 'fees');
    totalMigrated += await migrateTable(spreadsheetId, schoolId, 'FeePayments', 'fee_payments');
    totalMigrated += await migrateTable(spreadsheetId, schoolId, 'Announcements', 'announcements');
    totalMigrated += await migrateTable(spreadsheetId, schoolId, 'Subjects', 'subjects');
    totalMigrated += await migrateTable(spreadsheetId, schoolId, 'ClassSubjects', 'class_subjects');

    console.log('\n======================================================');
    console.log(`🎉 MIGRATION SUCCESSFUL!`);
    console.log(`   Total records copied to Google Sheets: ${totalMigrated}`);
    console.log(`   All Supabase data remains intact as backup.`);
    console.log('======================================================\n');
}

if (require.main === module) {
    run().catch(err => {
        console.error('\nFatal error during migration:', err);
        process.exit(1);
    });
}
