/**
 * ============================================================
 * SCRIPT: PREVIEW PILOT MIGRATION DATA
 * ============================================================
 * Inspects existing operational records in Supabase for Pilot Schools
 * and produces a detailed migration preview:
 *  - Record counts by school and table
 *  - Missing or duplicate IDs
 *  - Foreign-key relationship integrity (student references)
 *  - Required column validation
 *  - Potential data conflicts
 *
 * Usage:
 *   node backend/scripts/preview-pilot-migration.js
 * ============================================================
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const supabase = require('../lib/supabase');
const schoolSheetsConfig = require('../lib/school-sheets-config');

const OPERATIONAL_TABLES = [
    'students',
    'teachers',
    'attendance',
    'marks',
    'fees',
    'fee_payments',
    'announcements',
    'subjects',
    'class_subjects'
];

async function inspectSchoolData(schoolId) {
    const report = {
        schoolId,
        counts: {},
        issues: [],
        studentsMap: new Set(),
        feesMap: new Set()
    };

    // 1. Fetch Students
    const { data: students, error: stuErr } = await supabase
        .from('students')
        .select('*')
        .eq('school_id', schoolId);

    if (stuErr) {
        report.issues.push(`Error fetching students: ${stuErr.message}`);
        report.counts['students'] = 'ERROR';
    } else {
        report.counts['students'] = students.length;
        const phoneSet = new Set();
        students.forEach(s => {
            report.studentsMap.add(String(s.id));
            if (!s.name) report.issues.push(`Student ID ${s.id} is missing a name`);
            if (s.phone) {
                const cleanPhone = String(s.phone).replace(/\D/g, '');
                if (phoneSet.has(cleanPhone)) {
                    report.issues.push(`Duplicate phone number detected: ${cleanPhone} (Student ID ${s.id})`);
                }
                phoneSet.add(cleanPhone);
            }
        });
    }

    // 2. Fetch Teachers
    const { data: teachers, error: tErr } = await supabase
        .from('teachers')
        .select('*')
        .eq('school_id', schoolId);

    if (tErr) {
        report.issues.push(`Error fetching teachers: ${tErr.message}`);
        report.counts['teachers'] = 'ERROR';
    } else {
        report.counts['teachers'] = teachers.length;
        teachers.forEach(t => {
            if (!t.name) report.issues.push(`Teacher ID ${t.id} is missing a name`);
        });
    }

    // 3. Fetch Attendance & check student references
    const { data: att, error: aErr } = await supabase
        .from('attendance')
        .select('id, student_id, date, present')
        .eq('school_id', schoolId);

    if (aErr) {
        report.issues.push(`Error fetching attendance: ${aErr.message}`);
        report.counts['attendance'] = 'ERROR';
    } else {
        report.counts['attendance'] = att.length;
        att.forEach(a => {
            if (!report.studentsMap.has(String(a.student_id))) {
                report.issues.push(`Attendance ID ${a.id} references non-existent student ID ${a.student_id}`);
            }
        });
    }

    // 4. Fetch Marks & check student references
    const { data: marks, error: mErr } = await supabase
        .from('marks')
        .select('*')
        .eq('school_id', schoolId);

    if (mErr) {
        report.issues.push(`Error fetching marks: ${mErr.message}`);
        report.counts['marks'] = 'ERROR';
    } else {
        report.counts['marks'] = marks.length;
        marks.forEach(m => {
            if (!report.studentsMap.has(String(m.student_id))) {
                report.issues.push(`Marks ID ${m.id} references non-existent student ID ${m.student_id}`);
            }
        });
    }

    // 5. Fetch Fees & check student references
    const { data: fees, error: fErr } = await supabase
        .from('fees')
        .select('*')
        .eq('school_id', schoolId);

    if (fErr) {
        report.issues.push(`Error fetching fees: ${fErr.message}`);
        report.counts['fees'] = 'ERROR';
    } else {
        report.counts['fees'] = fees.length;
        fees.forEach(f => {
            report.feesMap.add(String(f.id));
            if (!report.studentsMap.has(String(f.student_id))) {
                report.issues.push(`Fee record ID ${f.id} references non-existent student ID ${f.student_id}`);
            }
        });
    }

    // 6. Fetch Fee Payments & check references
    const { data: payments, error: pErr } = await supabase
        .from('fee_payments')
        .select('*')
        .eq('school_id', schoolId);

    if (pErr) {
        report.issues.push(`Error fetching fee payments: ${pErr.message}`);
        report.counts['fee_payments'] = 'ERROR';
    } else {
        report.counts['fee_payments'] = payments.length;
        payments.forEach(p => {
            if (!report.studentsMap.has(String(p.student_id))) {
                report.issues.push(`Fee payment ID ${p.id} references non-existent student ID ${p.student_id}`);
            }
            if (p.fee_id && !report.feesMap.has(String(p.fee_id))) {
                report.issues.push(`Fee payment ID ${p.id} references non-existent fee ID ${p.fee_id}`);
            }
        });
    }

    // 7. Fetch Announcements
    const { data: announcements, error: annErr } = await supabase
        .from('announcements')
        .select('*')
        .eq('school_id', schoolId);

    if (annErr) {
        report.issues.push(`Error fetching announcements: ${annErr.message}`);
        report.counts['announcements'] = 'ERROR';
    } else {
        report.counts['announcements'] = announcements.length;
    }

    // 8. Fetch Subjects
    const { data: subjects, error: subErr } = await supabase
        .from('subjects')
        .select('*')
        .eq('school_id', schoolId);

    if (subErr) {
        report.issues.push(`Error fetching subjects: ${subErr.message}`);
        report.counts['subjects'] = 'ERROR';
    } else {
        report.counts['subjects'] = subjects.length;
    }

    // 9. Fetch ClassSubjects
    const { data: cs, error: csErr } = await supabase
        .from('class_subjects')
        .select('*')
        .eq('school_id', schoolId);

    if (csErr) {
        report.issues.push(`Error fetching class_subjects: ${csErr.message}`);
        report.counts['class_subjects'] = 'ERROR';
    } else {
        report.counts['class_subjects'] = cs.length;
    }

    return report;
}

async function run() {
    console.log('======================================================');
    console.log('📊 MIGRATION PREVIEW: Supabase Operational Data Audit');
    console.log('======================================================\n');

    // Get all schools from Supabase
    let schools = [];
    try {
        const { data, error } = await supabase.from('schools').select('id, name, code');
        if (error) throw error;
        schools = data || [];
    } catch (error) {
        console.warn('⚠️  Could not connect to Supabase endpoint (Network or DNS offline):', error.message);
        console.log('\nWhen Supabase connectivity is active, this tool will query and audit live database rows.');
        console.log('The following 9 operational tables are monitored for migration:');
        OPERATIONAL_TABLES.forEach(tbl => console.log(`   • ${tbl.padEnd(16)} (Google Sheets target)`));
        console.log('\n======================================================');
        return;
    }

    console.log(`Discovered ${schools.length} school(s) in database:\n`);

    for (const school of schools) {
        const isPilot = schoolSheetsConfig.isPilotSchool(school.id);
        const spreadsheetId = schoolSheetsConfig.getSpreadsheetId(school.id);
        const statusLabel = isPilot ? `[PILOT -> Google Sheet: ${spreadsheetId}]` : '[SUPABASE/STANDARD]';

        console.log(`------------------------------------------------------`);
        console.log(`🏫 School: ${school.name} (ID: ${school.id}, Code: ${school.code}) ${statusLabel}`);
        console.log(`------------------------------------------------------`);

        const report = await inspectSchoolData(school.id);

        console.log('Table Record Counts:');
        OPERATIONAL_TABLES.forEach(tbl => {
            console.log(`   • ${tbl.padEnd(16)}: ${report.counts[tbl] ?? 0} rows`);
        });

        if (report.issues.length === 0) {
            console.log('\n✅ Integrity Check: Clean. No broken references or missing required fields.');
        } else {
            console.log(`\n⚠️  Integrity Warnings (${report.issues.length} detected):`);
            report.issues.forEach(iss => console.log(`   - ${iss}`));
        }
        console.log('');
    }

    console.log('======================================================');
    console.log('📋 Preview complete.');
    console.log('To migrate pilot school data into Google Sheets, run:');
    console.log('  node backend/scripts/migrate-to-sheets.js --schoolId=<id> --confirm');
    console.log('======================================================\n');
}

if (require.main === module) {
    run().catch(err => {
        console.error('Fatal error during preview:', err);
        process.exit(1);
    });
}

module.exports = { inspectSchoolData };
