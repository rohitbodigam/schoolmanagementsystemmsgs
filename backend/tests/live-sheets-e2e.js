/**
 * ============================================================
 * LIVE E2E GOOGLE SHEETS TEST SCRIPT
 * ============================================================
 * Directly performs real CRUD operations on the configured live
 * Google Spreadsheet (Pilot School 1) and verifies live read/write,
 * formulas, validations, and cleanup.
 *
 * Usage:
 *   node backend/tests/live-sheets-e2e.js
 * ============================================================
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const DataProvider = require('../lib/data-provider');
const SheetsClient = require('../lib/sheets-client');
const schoolSheetsConfig = require('../lib/school-sheets-config');

async function runLiveTest() {
    console.log('======================================================');
    console.log('🚀 LIVE GOOGLE SHEETS END-TO-END VERIFICATION');
    console.log('======================================================\n');

    const pilotSchools = schoolSheetsConfig.listPilotSchools();
    if (pilotSchools.length === 0) {
        console.error('❌ No pilot schools configured in .env');
        process.exit(1);
    }

    const school = pilotSchools[0];
    const schoolId = school.schoolId;
    console.log(`📍 Testing Pilot School ID: ${schoolId}`);
    console.log(`📄 Spreadsheet ID: ${school.spreadsheetId}\n`);

    let passed = 0;
    let failed = 0;

    function record(success, label, extra = '') {
        if (success) {
            console.log(`  ✅ PASS: ${label} ${extra ? `(${extra})` : ''}`);
            passed++;
        } else {
            console.error(`  ❌ FAIL: ${label} ${extra ? `(${extra})` : ''}`);
            failed++;
        }
    }

    try {
        // Step 1: Verify Metadata & Tabs
        console.log('--- Phase 1: Connection & Structure ---');
        const meta = await SheetsClient.getSpreadsheetMetadata(school.spreadsheetId);
        record(!!meta, 'Connected to live spreadsheet', meta.properties?.title || 'OK');

        const tabTitles = (meta.sheets || []).map(s => s.properties.title);
        const expectedTabs = ['Students', 'Teachers', 'Attendance', 'Marks', 'Fees', 'FeePayments', 'Announcements', 'Subjects', 'ClassSubjects'];
        const allTabsPresent = expectedTabs.every(t => tabTitles.includes(t));
        record(allTabsPresent, 'All 9 operational tabs exist in live sheet', tabTitles.join(', '));

        // Step 2: Student Live Operations
        console.log('\n--- Phase 2: Live Student CRUD ---');
        const testRoll = `TEST-${Date.now().toString().slice(-4)}`;
        const testPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
        
        const createdStudent = await DataProvider.students.create(schoolId, {
            name: 'Live Test Student',
            roll: testRoll,
            class: '10',
            gender: 'Male',
            phone: testPhone,
            guardian: 'Test Parent',
            address: '123 Live Sheet Ave'
        });
        record(!!createdStudent && !!createdStudent.id, 'Live Student Created', `ID: ${createdStudent.id}, Roll: ${testRoll}`);

        const fetchedStudent = await DataProvider.students.getById(schoolId, createdStudent.id);
        record(
            fetchedStudent && fetchedStudent.name === 'Live Test Student' && fetchedStudent.phone === testPhone,
            'Live Student Read by ID',
            `Fetched Name: ${fetchedStudent?.name}`
        );

        const updatedStudent = await DataProvider.students.update(schoolId, createdStudent.id, {
            name: 'Live Test Student (Verified)',
            address: '456 Verified Suite'
        });
        record(
            updatedStudent && updatedStudent.name === 'Live Test Student (Verified)',
            'Live Student Updated in Sheet',
            `Updated Name: ${updatedStudent?.name}`
        );

        // Step 3: Attendance Live Operations
        console.log('\n--- Phase 3: Live Attendance ---');
        const today = new Date().toISOString().split('T')[0];
        const attRecord = await DataProvider.attendance.upsertSingle(schoolId, {
            studentId: createdStudent.id,
            date: today,
            present: true,
            class: '10'
        });
        record(!!attRecord && attRecord.present === true, 'Live Attendance Upserted', `Date: ${today}, Present: true`);

        const attResult = await DataProvider.attendance.getByDate(schoolId, today);
        const foundAtt = (attResult.records || []).find(a => String(a.studentId) === String(createdStudent.id));
        record(
            !!foundAtt && foundAtt.present === true,
            'Live Attendance Retrieved by Date',
            `Joined Student Name: ${foundAtt?.name}`
        );

        // Step 4: Marks Live Operations & Auto-Computation
        console.log('\n--- Phase 4: Live Marks & Auto-Calculations ---');
        const examName = `MidTerm-${Date.now().toString().slice(-4)}`;
        const marksRecord = await DataProvider.marks.upsert(schoolId, {
            studentId: createdStudent.id,
            examName: examName,
            math: 90,
            science: 90,
            english: 90,
            social: 90,
            hindi: 90,
            cs: 90,
            class: '10'
        });
        record(
            marksRecord && Number(marksRecord.total) === 540 && Number(marksRecord.percentage) === 90,
            'Live Marks Auto-Calculation',
            `Total: ${marksRecord?.total}/600, Percentage: ${marksRecord?.percentage}%`
        );

        // Step 5: Fees, Payments, Due & Overpayment Logic
        console.log('\n--- Phase 5: Live Fees & Overpayment Prevention ---');
        const feeRecord = await DataProvider.fees.createOrUpdate(schoolId, {
            studentId: createdStudent.id,
            totalFee: 10000,
            date: today
        });
        record(
            feeRecord && Number(feeRecord.total_fee) === 10000 && Number(feeRecord.due) === 10000 && feeRecord.status === 'unpaid',
            'Live Fee Record Created',
            `Total: ₹10000, Due: ₹${feeRecord?.due}, Status: ${feeRecord?.status}`
        );

        // Record Partial Payment
        const paymentRes = await DataProvider.fees.recordPayment(schoolId, {
            feeId: feeRecord.id,
            studentId: createdStudent.id,
            amount: 4000,
            date: today,
            paymentMethod: 'UPI',
            receipt: `REC-${Date.now().toString().slice(-4)}`
        });
        const updatedFee = paymentRes.record;
        record(
            updatedFee && Number(updatedFee.paid) === 4000 && Number(updatedFee.due) === 6000 && updatedFee.status === 'partial',
            'Live Partial Payment Processed',
            `Paid: ₹${updatedFee?.paid}, Remaining Due: ₹${updatedFee?.due}, Status: ${updatedFee?.status}`
        );

        // Verify Overpayment Rejection
        let overpaymentRejected = false;
        try {
            await DataProvider.fees.recordPayment(schoolId, {
                feeId: feeRecord.id,
                studentId: createdStudent.id,
                amount: 99999, // Exceeds due
                paymentMethod: 'Cash'
            });
        } catch (err) {
            overpaymentRejected = err.message.includes('exceed') || err.message.includes('greater');
        }
        record(overpaymentRejected, 'Overpayment Strictly Blocked', 'Attempt to pay ₹99999 rejected');

        // Step 6: Teachers & Subjects Live Operations
        console.log('\n--- Phase 6: Live Teachers & Subjects ---');
        const teacherPhone = `97${Math.floor(10000000 + Math.random() * 90000000)}`;
        const teacher = await DataProvider.teachers.create(schoolId, {
            name: 'Dr. Jane Smith',
            email: 'jane.smith@school.live',
            phone: teacherPhone,
            subject: 'Mathematics',
            experience: '8 years',
            qualification: 'Ph.D.'
        });
        record(!!teacher && !!teacher.id, 'Live Teacher Created', `Name: ${teacher?.name}, ID: ${teacher?.id}`);

        const subject = await DataProvider.subjects.create(schoolId, {
            name: `Robotics-${Date.now().toString().slice(-4)}`,
            code: `ROB-${Date.now().toString().slice(-3)}`
        }, ['10']);
        record(!!subject && !!subject.id, 'Live Subject Created', `Subject: ${subject?.name}`);

        // Step 7: Announcements Live Operations
        console.log('\n--- Phase 7: Live Announcements ---');
        const announcement = await DataProvider.announcements.create(schoolId, {
            title: 'Live Sheet Verification Notice',
            message: 'Google Sheets pilot integration is active and operating smoothly.',
            author: 'Principal',
            priority: 'high'
        });
        record(!!announcement && !!announcement.id, 'Live Announcement Created', `Title: ${announcement?.title}`);

        // Step 8: Live Aggregations
        console.log('\n--- Phase 8: Live Dashboard & Data Aggregations ---');
        const liveStudents = await DataProvider.students.list(schoolId, { includeInactive: false });
        const liveFees = await DataProvider.fees.list(schoolId);
        const liveAnnouncements = await DataProvider.announcements.list(schoolId);
        const liveTeachers = await DataProvider.teachers.list(schoolId);

        const totalStudents = liveStudents.length;
        const totalTeachers = liveTeachers.length;
        const totalFeeCollected = liveFees.reduce((acc, f) => acc + (f.paid || 0), 0);
        const totalFeeDue = liveFees.reduce((acc, f) => acc + (f.due || 0), 0);

        record(
            totalStudents >= 1 && totalTeachers >= 1,
            'Live Aggregated Counts Calculated',
            `Students: ${totalStudents}, Teachers: ${totalTeachers}, Collected: ₹${totalFeeCollected}, Due: ₹${totalFeeDue}, Announcements: ${liveAnnouncements.length}`
        );

        // Step 9: Soft-delete & Cleanup
        console.log('\n--- Phase 9: Record Deactivation / Soft-Delete ---');
        const deleted = await DataProvider.students.delete(schoolId, createdStudent.id);
        record(deleted && (deleted.success || deleted.id), 'Live Student Soft-Deleted', `Status set to inactive for ID: ${createdStudent.id}`);

        const activeListing = await DataProvider.students.list(schoolId, { includeInactive: false });
        const isExcluded = !activeListing.find(s => s.id === createdStudent.id);
        record(isExcluded, 'Inactive Student Excluded from Active List', 'Correctly filtered');

        console.log('\n======================================================');
        console.log('🏁 LIVE VERIFICATION COMPLETED');
        console.log(`   Passed: ${passed}`);
        console.log(`   Failed: ${failed}`);
        console.log('======================================================\n');

        if (failed > 0) {
            process.exit(1);
        }
    } catch (err) {
        console.error('❌ Live test fatal error:', err);
        process.exit(1);
    }
}

runLiveTest();
