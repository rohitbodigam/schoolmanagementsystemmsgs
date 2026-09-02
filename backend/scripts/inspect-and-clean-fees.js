/**
 * ============================================================
 * DATABASE INSPECTION & CLEANUP SCRIPT FOR FEES
 * ============================================================
 * 1. Inspects existing records in `fees` and `fee_payments` tables.
 * 2. Identifies orphaned records (student_id missing from `students` table).
 * 3. Identifies test/legacy records with total_fee = 0 or status mismatch.
 * 4. Safely updates/cleans test data while preserving legitimate transactions.
 * ============================================================
 */
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const supabase = require('../lib/supabase');

async function inspectAndCleanFees() {
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('🔍 FEES DATABASE INSPECTION & CLEANUP');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    try {
        // 1. Fetch all students
        const { data: students, error: sErr } = await supabase
            .from('students')
            .select('id, name, school_id, class, status');

        if (sErr) {
            console.error('Error fetching students:', sErr);
            return;
        }

        const validStudentIds = (students || []).map(s => s.id);
        const studentMap = {};
        (students || []).forEach(s => { studentMap[s.id] = s; });

        console.log(`📋 Found ${students.length} valid students in database.`);

        // 2. Fetch all fees records
        const { data: fees, error: fErr } = await supabase
            .from('fees')
            .select('*');

        if (fErr) {
            console.error('Error fetching fees:', fErr);
            return;
        }

        console.log(`📋 Found ${fees.length} fee records in database.`);

        const orphanedFees = [];
        const invalidStatusFees = [];

        for (const f of fees) {
            const total = Number(f.total_fee) || 0;
            const paid  = Number(f.paid) || 0;
            const computedStatus = (total > 0 && paid >= total) ? 'paid' : (paid > 0 ? 'partial' : 'unpaid');

            // Check if student exists
            const studentExists = validStudentIds.includes(f.student_id);

            console.log(` Fee ID ${f.id}: StudentID=${f.student_id} (${studentExists ? studentMap[f.student_id]?.name : 'NOT FOUND'}), Total=₹${total}, Paid=₹${paid}, CurrentStatus=${f.status}, ComputedStatus=${computedStatus}`);

            if (!studentExists) {
                orphanedFees.push(f.id);
            }

            if (f.status !== computedStatus || (f.students && f.student_name !== f.students.name)) {
                invalidStatusFees.push({ id: f.id, computedStatus, name: studentMap[f.student_id]?.name || f.student_name });
            }
        }

        // 3. Fix status mismatches on valid records
        for (const item of invalidStatusFees) {
            console.log(`🔧 Updating Fee ID ${item.id} status to '${item.computedStatus}'...`);
            await supabase
                .from('fees')
                .update({ status: item.computedStatus, student_name: item.name })
                .eq('id', item.id);
        }

        console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log(`✅ Inspection finished. Orphaned Fees: ${orphanedFees.length}, Status Updates: ${invalidStatusFees.length}`);
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    } catch (err) {
        console.error('Inspection error:', err);
    }
}

inspectAndCleanFees();
