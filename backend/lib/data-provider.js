/**
 * ============================================================
 * DATA PROVIDER — Dual-Provider Router (Supabase vs Google Sheets)
 * ============================================================
 * Transparently routes operational database operations:
 *  - If schoolId is configured as a Pilot School -> routes to Google Sheets
 *  - All other schools -> routes to Supabase / PostgreSQL
 *
 * Guarantees:
 *  - Strict school_id isolation on every read and write
 *  - Zero frontend code changes (same response shapes and contracts)
 *  - Auth/users tables always remain in Supabase
 *  - Easy one-switch rollback per school
 * ============================================================
 */

const supabase = require('./supabase');
const schoolSheetsConfig = require('./school-sheets-config');
const SheetsAdapter = require('./sheets-adapter');

function isPilot(schoolId) {
    return schoolSheetsConfig.isPilotSchool(schoolId);
}

function getSpreadsheet(schoolId) {
    const sId = schoolSheetsConfig.getSpreadsheetId(schoolId);
    if (!sId) {
        throw new Error(`Pilot school ${schoolId} is missing configured spreadsheet ID`);
    }
    return sId;
}

const DataProvider = {
    isPilotSchool: isPilot,

    // -------------------------------------------------------------
    // STUDENTS
    // -------------------------------------------------------------
    students: {
        async list(schoolId, options = {}, isSuperadmin = false) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.students.list(getSpreadsheet(schoolId), schoolId, options);
            }

            // Supabase fallback
            let query = supabase.from('students').select('*').order('name');
            if (!isSuperadmin) query = query.eq('school_id', schoolId);

            if (!options.includeArchived && !options.includeInactive) {
                query = query.neq('status', 'inactive');
            }
            if (options.class) query = query.eq('class', options.class);
            if (options.status && options.status !== 'all') query = query.eq('status', options.status);
            if (options.search) {
                query = query.or(`name.ilike.%${options.search}%,phone.ilike.%${options.search}%,admission_no.ilike.%${options.search}%`);
            }

            if (options.page && options.limit) {
                const page = Math.max(1, parseInt(options.page) || 1);
                const limit = Math.min(200, parseInt(options.limit) || 100);
                query = query.range((page - 1) * limit, page * limit - 1);
            }

            const { data, error } = await query;
            if (error) throw error;
            return data || [];
        },

        async getById(schoolId, id, isSuperadmin = false) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.students.getById(getSpreadsheet(schoolId), schoolId, id);
            }

            let query = supabase.from('students').select('*').eq('id', id);
            if (!isSuperadmin) query = query.eq('school_id', schoolId);

            const { data, error } = await query.maybeSingle();
            if (error) throw error;
            return data || null;
        },

        async findByPhone(schoolId, phone) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.students.findByPhone(getSpreadsheet(schoolId), schoolId, phone);
            }

            const cleanPhone = String(phone).replace(/\D/g, '');
            const { data } = await supabase
                .from('students')
                .select('*')
                .eq('school_id', schoolId)
                .eq('phone', cleanPhone)
                .neq('status', 'inactive')
                .maybeSingle();

            return data || null;
        },

        async create(schoolId, data) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.students.create(getSpreadsheet(schoolId), schoolId, data);
            }

            const { data: student, error } = await supabase
                .from('students')
                .insert({
                    school_id: schoolId,
                    name: data.name,
                    email: data.email || null,
                    class: data.class || null,
                    roll: data.roll || null,
                    gender: data.gender || null,
                    phone: data.phone ? String(data.phone).replace(/\D/g, '') : null,
                    guardian: data.guardian || null,
                    guardian_phone: data.guardianPhone || data.guardian_phone || null,
                    status: 'active',
                    dob: data.dob || null,
                    blood_group: data.bloodGroup || data.blood_group || null,
                    admission_no: data.admissionNo || data.admission_no || null,
                    address: data.address || null,
                    avatar: data.avatar || null
                })
                .select()
                .single();

            if (error) throw error;
            return student;
        },

        async update(schoolId, id, updates, isSuperadmin = false) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.students.update(getSpreadsheet(schoolId), schoolId, id, updates);
            }

            let query = supabase.from('students').update(updates).eq('id', id);
            if (!isSuperadmin) query = query.eq('school_id', schoolId);

            const { data, error } = await query.select().single();
            if (error) throw error;
            return data;
        },

        async delete(schoolId, id, hard = false, isSuperadmin = false) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.students.delete(getSpreadsheet(schoolId), schoolId, id, hard);
            }

            if (hard) {
                let query = supabase.from('students').delete().eq('id', id);
                if (!isSuperadmin) query = query.eq('school_id', schoolId);
                const { error } = await query;
                if (error) throw error;
                return { success: true, message: 'Student permanently deleted' };
            }

            let query = supabase
                .from('students')
                .update({ status: 'inactive', updated_at: new Date().toISOString() })
                .eq('id', id);
            if (!isSuperadmin) query = query.eq('school_id', schoolId);

            const { data, error } = await query.select('id, name, phone').single();
            if (error) throw error;
            return data;
        },

        async restore(schoolId, id, isSuperadmin = false) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.students.restore(getSpreadsheet(schoolId), schoolId, id);
            }

            let query = supabase
                .from('students')
                .update({ status: 'active', updated_at: new Date().toISOString() })
                .eq('id', id)
                .eq('status', 'inactive');
            if (!isSuperadmin) query = query.eq('school_id', schoolId);

            const { data, error } = await query.select('id, name, phone').single();
            if (error) throw error;
            return data;
        }
    },

    // -------------------------------------------------------------
    // TEACHERS
    // -------------------------------------------------------------
    teachers: {
        async list(schoolId, options = {}, isSuperadmin = false) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.teachers.list(getSpreadsheet(schoolId), schoolId, options);
            }

            let query = supabase.from('teachers').select('*').order('name');
            if (!isSuperadmin) query = query.eq('school_id', schoolId);
            if (!options.includeArchived) query = query.neq('status', 'inactive');
            if (options.subject) query = query.eq('subject', options.subject);
            if (options.status && options.status !== 'all') query = query.eq('status', options.status);
            if (options.search) {
                query = query.or(`name.ilike.%${options.search}%,subject.ilike.%${options.search}%,email.ilike.%${options.search}%`);
            }

            if (options.page && options.limit) {
                const page = Math.max(1, parseInt(options.page) || 1);
                const limit = Math.min(200, parseInt(options.limit) || 100);
                query = query.range((page - 1) * limit, page * limit - 1);
            }

            const { data, error } = await query;
            if (error) throw error;
            return data || [];
        },

        async getById(schoolId, id, isSuperadmin = false) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.teachers.getById(getSpreadsheet(schoolId), schoolId, id);
            }

            let query = supabase.from('teachers').select('*').eq('id', id);
            if (!isSuperadmin) query = query.eq('school_id', schoolId);

            const { data, error } = await query.maybeSingle();
            if (error) throw error;
            return data || null;
        },

        async create(schoolId, data) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.teachers.create(getSpreadsheet(schoolId), schoolId, data);
            }

            const { data: teacher, error } = await supabase
                .from('teachers')
                .insert({
                    school_id: schoolId,
                    name: data.name,
                    email: data.email || null,
                    subject: data.subject || null,
                    phone: data.phone ? String(data.phone).replace(/\D/g, '') : null,
                    experience: data.experience || null,
                    qualification: data.qualification || null,
                    status: 'active',
                    avatar: data.avatar || null,
                    staff_type: data.staffType || data.staff_type || 'teaching',
                    department: data.department || null
                })
                .select()
                .single();

            if (error) throw error;
            return teacher;
        },

        async update(schoolId, id, updates, isSuperadmin = false) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.teachers.update(getSpreadsheet(schoolId), schoolId, id, updates);
            }

            let query = supabase.from('teachers').update(updates).eq('id', id);
            if (!isSuperadmin) query = query.eq('school_id', schoolId);

            const { data, error } = await query.select().single();
            if (error) throw error;
            return data;
        },

        async delete(schoolId, id, hard = false, isSuperadmin = false) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.teachers.delete(getSpreadsheet(schoolId), schoolId, id, hard);
            }

            if (hard) {
                let query = supabase.from('teachers').delete().eq('id', id);
                if (!isSuperadmin) query = query.eq('school_id', schoolId);
                const { error } = await query;
                if (error) throw error;
                return { success: true, message: 'Teacher permanently deleted' };
            }

            let query = supabase
                .from('teachers')
                .update({ status: 'inactive', updated_at: new Date().toISOString() })
                .eq('id', id);
            if (!isSuperadmin) query = query.eq('school_id', schoolId);

            const { data, error } = await query.select('id, name, phone').single();
            if (error) throw error;
            return data;
        }
    },

    // -------------------------------------------------------------
    // ATTENDANCE
    // -------------------------------------------------------------
    attendance: {
        async getByDate(schoolId, date, isSuperadmin = false) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.attendance.getByDate(getSpreadsheet(schoolId), schoolId, date);
            }

            let query = supabase
                .from('attendance')
                .select('id, student_id, date, present, class, students(name, class)')
                .eq('date', date);

            if (!isSuperadmin) query = query.eq('school_id', schoolId);

            const { data, error } = await query.order('student_id');
            if (error) throw error;

            const records = (data || []).map(r => ({
                id: r.id,
                studentId: r.student_id,
                name: r.students?.name || '',
                class: r.students?.class || r.class || '',
                present: r.present,
                date: r.date
            }));

            return { date, records };
        },

        async getHistory(schoolId, studentId, isSuperadmin = false) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.attendance.getHistory(getSpreadsheet(schoolId), schoolId, studentId);
            }

            let query = supabase
                .from('attendance')
                .select('id, date, present')
                .eq('student_id', studentId)
                .order('date', { ascending: false })
                .limit(365);

            if (!isSuperadmin) query = query.eq('school_id', schoolId);

            const { data, error } = await query;
            if (error) throw error;
            return data || [];
        },

        async getClassHistory(schoolId, className, month) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.attendance.getClassHistory(getSpreadsheet(schoolId), schoolId, className, month);
            }

            const fromDate = `${month}-01`;
            const year = parseInt(month.split('-')[0], 10);
            const mo = parseInt(month.split('-')[1], 10);
            const lastDay = new Date(year, mo, 0).getDate();
            const toDate = `${month}-${String(lastDay).padStart(2, '0')}`;

            const { data: students, error: sErr } = await supabase
                .from('students')
                .select('id, name')
                .eq('school_id', schoolId)
                .eq('class', className)
                .neq('status', 'inactive')
                .order('name');
            if (sErr) throw sErr;

            const { data: recs, error: rErr } = await supabase
                .from('attendance')
                .select('student_id, date, present')
                .eq('school_id', schoolId)
                .gte('date', fromDate)
                .lte('date', toDate)
                .in('student_id', (students || []).map(s => s.id));
            if (rErr) throw rErr;

            const recordsMap = {};
            (students || []).forEach(s => { recordsMap[s.id] = {}; });
            (recs || []).forEach(r => {
                if (recordsMap[r.student_id]) {
                    recordsMap[r.student_id][r.date] = r.present;
                }
            });

            const dates = [];
            for (let d = 1; d <= lastDay; d++) {
                dates.push(`${month}-${String(d).padStart(2, '0')}`);
            }

            return {
                month,
                class: className,
                students: students || [],
                dates,
                records: recordsMap
            };
        },

        async upsertSingle(schoolId, record) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.attendance.upsertSingle(getSpreadsheet(schoolId), schoolId, record);
            }

            const { data, error } = await supabase
                .from('attendance')
                .upsert(
                    { school_id: schoolId, student_id: record.studentId, date: record.date, present: record.present, class: record.class || '' },
                    { onConflict: 'student_id,date' }
                )
                .select()
                .single();

            if (error) throw error;
            return data;
        },

        async upsertBulk(schoolId, date, records) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.attendance.upsertBulk(getSpreadsheet(schoolId), schoolId, date, records);
            }

            const rows = records.map(r => ({
                school_id: schoolId,
                student_id: r.studentId,
                date,
                present: Boolean(r.present),
                class: r.class || ''
            }));

            const { data, error } = await supabase
                .from('attendance')
                .upsert(rows, { onConflict: 'student_id,date' })
                .select();

            if (error) throw error;
            return { success: true, saved: data?.length || 0, date };
        }
    },

    // -------------------------------------------------------------
    // MARKS
    // -------------------------------------------------------------
    marks: {
        async list(schoolId, filters = {}, isSuperadmin = false) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.marks.list(getSpreadsheet(schoolId), schoolId, filters);
            }

            let query = supabase.from('marks').select('*');
            if (!isSuperadmin) query = query.eq('school_id', schoolId);
            if (filters.studentId) query = query.eq('student_id', filters.studentId);
            if (filters.examName) query = query.eq('exam_name', filters.examName);

            const { data, error } = await query.order('created_at', { ascending: false });
            if (error) throw error;
            return data || [];
        },

        async upsert(schoolId, data) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.marks.upsert(getSpreadsheet(schoolId), schoolId, data);
            }

            const m = Number(data.math) || 0, e = Number(data.english) || 0, sc = Number(data.science) || 0,
                  h = Number(data.hindi) || 0, so = Number(data.social) || 0, c = Number(data.cs) || 0;

            const payload = {
                school_id: schoolId,
                student_id: data.studentId,
                exam_name: data.examName,
                math: m, english: e, science: sc,
                hindi: h, social: so, cs: c,
                class: data.class || null
            };

            const { data: existingMark } = await supabase
                .from('marks')
                .select('id')
                .eq('school_id', schoolId)
                .eq('student_id', data.studentId)
                .eq('exam_name', data.examName)
                .maybeSingle();

            let result;
            if (existingMark) {
                result = await supabase
                    .from('marks')
                    .update(payload)
                    .eq('id', existingMark.id)
                    .select()
                    .single();
            } else {
                result = await supabase
                    .from('marks')
                    .insert(payload)
                    .select()
                    .single();
            }

            if (result.error) throw result.error;
            return result.data;
        }
    },

    // -------------------------------------------------------------
    // FEES
    // -------------------------------------------------------------
    fees: {
        async list(schoolId, filters = {}, isSuperadmin = false) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.fees.list(getSpreadsheet(schoolId), schoolId, filters);
            }

            // Supabase fee listing
            let studQuery = supabase
                .from('students')
                .select('id, name, class, admission_no, status, school_id')
                .neq('status', 'inactive');

            if (!isSuperadmin) studQuery = studQuery.eq('school_id', schoolId);
            if (filters.studentId) studQuery = studQuery.eq('id', filters.studentId);
            if (filters.class) studQuery = studQuery.eq('class', filters.class);

            const { data: allStudents, error: studErr } = await studQuery.order('name');
            if (studErr) throw studErr;

            let feeQuery = supabase
                .from('fees')
                .select('*, students(id, name, class, status)')
                .order('created_at', { ascending: false });

            if (!isSuperadmin) feeQuery = feeQuery.eq('school_id', schoolId);
            if (filters.studentId) feeQuery = feeQuery.eq('student_id', filters.studentId);

            const { data: feeRecords, error: feeErr } = await feeQuery;
            if (feeErr) throw feeErr;

            const feeMap = new Map();
            (feeRecords || []).forEach(f => {
                if (!feeMap.has(f.student_id)) {
                    const total = Number(f.total_fee) || 0;
                    const paid = Number(f.paid) || 0;
                    const due = Math.max(0, total - paid);
                    let studentName = f.students ? f.students.name : (f.student_name || 'N/A');
                    let studentClass = f.students?.class || f.class || '-';
                    feeMap.set(f.student_id, {
                        id: f.id,
                        studentId: f.student_id,
                        student_id: f.student_id,
                        name: studentName,
                        student_name: studentName,
                        studentName: studentName,
                        class: studentClass,
                        totalFee: total,
                        total_fee: total,
                        paid,
                        due,
                        status: f.status,
                        date: f.date || f.created_at,
                        receipt: f.receipt,
                        remarks: f.remarks || null
                    });
                }
            });

            return (allStudents || []).map(s => {
                if (feeMap.has(s.id)) return feeMap.get(s.id);
                return {
                    id: null,
                    studentId: s.id,
                    student_id: s.id,
                    name: s.name,
                    student_name: s.name,
                    studentName: s.name,
                    class: s.class || '-',
                    admissionNo: s.admission_no || '-',
                    totalFee: 0,
                    total_fee: 0,
                    paid: 0,
                    due: 0,
                    status: 'no_record',
                    date: null,
                    receipt: null,
                    remarks: 'No Fee Record'
                };
            });
        },

        async getForStudent(schoolId, studentId) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.fees.getForStudent(getSpreadsheet(schoolId), schoolId, studentId);
            }

            const { data, error } = await supabase
                .from('fees')
                .select('*, students(id, name, class, status)')
                .eq('school_id', schoolId)
                .eq('student_id', studentId)
                .order('created_at', { ascending: false });

            if (error) throw error;
            return (data || []).map(f => {
                const total = Number(f.total_fee) || 0;
                const paid = Number(f.paid) || 0;
                const due = Math.max(0, total - paid);
                const sName = f.students?.name || f.student_name;
                return {
                    id: f.id,
                    studentId: f.student_id,
                    student_id: f.student_id,
                    name: sName,
                    student_name: sName,
                    studentName: sName,
                    class: f.students?.class || f.class,
                    totalFee: total,
                    total_fee: total,
                    paid,
                    due,
                    status: f.status,
                    date: f.date || f.created_at,
                    receipt: f.receipt,
                    remarks: f.remarks
                };
            });
        },

        async createOrUpdate(schoolId, data) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.fees.createOrUpdate(getSpreadsheet(schoolId), schoolId, data);
            }

            const { data: student, error: sErr } = await supabase
                .from('students')
                .select('id, name, class, school_id')
                .eq('id', data.studentId)
                .eq('school_id', schoolId)
                .single();

            if (sErr || !student) {
                throw new Error('Selected student does not exist or belong to this school');
            }

            const total = Number(data.totalFee) || 0;
            const pd = Number(data.paid) || 0;
            const computedStatus = (total > 0 && pd >= total) ? 'paid' : (pd > 0 ? 'partial' : 'unpaid');

            const payload = {
                school_id: schoolId,
                student_id: data.studentId,
                student_name: student.name,
                class: data.class || student.class || null,
                total_fee: total,
                paid: pd,
                status: computedStatus,
                date: data.date,
                receipt: data.receipt || null
            };
            if (data.academicYearId) payload.academic_year_id = data.academicYearId;

            let result;
            if (data.id) {
                result = await supabase
                    .from('fees')
                    .update(payload)
                    .eq('id', data.id)
                    .eq('school_id', schoolId)
                    .select('*, students(id, name, class, status)')
                    .single();
            } else {
                result = await supabase
                    .from('fees')
                    .insert(payload)
                    .select('*, students(id, name, class, status)')
                    .single();
            }

            if (result.error) throw result.error;
            return result.data;
        },

        async recordPayment(schoolId, paymentData, isSuperadmin = false) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.fees.recordPayment(getSpreadsheet(schoolId), schoolId, paymentData);
            }

            const payAmount = Number(paymentData.amount) || 0;
            if (payAmount <= 0) throw new Error('Payment amount must be greater than zero');

            let fee = null;
            if (paymentData.feeId && String(paymentData.feeId) !== 'null') {
                let q = supabase.from('fees').select('*, students(id, name, class, status)').eq('id', paymentData.feeId);
                if (!isSuperadmin) q = q.eq('school_id', schoolId);
                const { data: fData } = await q.maybeSingle();
                fee = fData;
            }

            if (!fee) {
                const targetStudentId = paymentData.studentId || paymentData.feeId;
                let studQuery = supabase.from('students').select('id, name, class, school_id').eq('id', targetStudentId);
                if (!isSuperadmin) studQuery = studQuery.eq('school_id', schoolId);
                const { data: student } = await studQuery.maybeSingle();
                if (!student) throw new Error('Student or Fee record not found');

                const { data: existingFee } = await supabase
                    .from('fees')
                    .select('*, students(id, name, class, status)')
                    .eq('school_id', student.school_id || schoolId)
                    .eq('student_id', student.id)
                    .maybeSingle();

                if (existingFee) {
                    fee = existingFee;
                } else {
                    const { data: createdFee, error: cErr } = await supabase
                        .from('fees')
                        .insert({
                            school_id: student.school_id || schoolId,
                            student_id: student.id,
                            student_name: student.name,
                            class: student.class || null,
                            total_fee: payAmount,
                            paid: 0,
                            status: 'unpaid',
                            date: paymentData.date
                        })
                        .select('*, students(id, name, class, status)')
                        .single();
                    if (cErr) throw cErr;
                    fee = createdFee;
                }
            }

            const currentPaid = Number(fee.paid) || 0;
            const totalFee = Number(fee.total_fee) || 0;
            const currentDue = Math.max(0, totalFee - currentPaid);

            if (totalFee > 0 && currentPaid > 0 && payAmount > currentDue) {
                const err = new Error(`Payment amount (₹${payAmount.toLocaleString('en-IN')}) exceeds balance due (₹${currentDue.toLocaleString('en-IN')}). Overpayment is not allowed.`);
                err.status = 400;
                throw err;
            }

            const newPaid = currentPaid + payAmount;
            const newTotal = Math.max(totalFee, newPaid);
            const newStatus = (newTotal > 0 && newPaid >= newTotal) ? 'paid' : 'partial';

            const { data: paymentRecord, error: payErr } = await supabase
                .from('fee_payments')
                .insert({
                    school_id: fee.school_id,
                    student_id: fee.student_id,
                    fee_id: fee.id,
                    amount: payAmount,
                    payment_method: paymentData.paymentMethod || 'Cash',
                    date: paymentData.date,
                    receipt: paymentData.receipt || `REC-${Date.now().toString().slice(-6)}`,
                    remarks: paymentData.remarks || null
                })
                .select()
                .single();

            if (payErr) throw payErr;

            const { data: updatedFee, error: updateErr } = await supabase
                .from('fees')
                .update({ total_fee: newTotal, paid: newPaid, status: newStatus })
                .eq('id', fee.id)
                .select('*, students(id, name, class, status)')
                .single();

            if (updateErr) throw updateErr;

            return {
                success: true,
                record: updatedFee,
                payment: paymentRecord
            };
        },

        async update(schoolId, id, updates, isSuperadmin = false) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.fees.update(getSpreadsheet(schoolId), schoolId, id, updates);
            }

            let q = supabase.from('fees').update(updates).eq('id', id);
            if (!isSuperadmin) q = q.eq('school_id', schoolId);

            const { data, error } = await q.select('*, students(id, name, class, status)').single();
            if (error) throw error;
            return data;
        },

        async listPayments(schoolId, isSuperadmin = false) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.fees.listPayments(getSpreadsheet(schoolId), schoolId);
            }

            let query = supabase
                .from('fee_payments')
                .select('*, students(id, name, class, roll)')
                .order('date', { ascending: false });

            if (!isSuperadmin) query = query.eq('school_id', schoolId);

            const { data, error } = await query;
            if (error) throw error;
            return data || [];
        }
    },

    // -------------------------------------------------------------
    // ANNOUNCEMENTS
    // -------------------------------------------------------------
    announcements: {
        async list(schoolId, isSuperadmin = false) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.announcements.list(getSpreadsheet(schoolId), schoolId);
            }

            let query = supabase.from('announcements').select('*').order('created_at', { ascending: false });
            if (!isSuperadmin) query = query.eq('school_id', schoolId);

            const { data, error } = await query;
            if (error) throw error;
            return (data || []).map(a => ({
                id: a.id,
                title: a.title,
                message: a.message,
                author: a.author,
                priority: a.priority,
                date: a.created_at?.split('T')[0]
            }));
        },

        async create(schoolId, data) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.announcements.create(getSpreadsheet(schoolId), schoolId, data);
            }

            const { data: announcement, error } = await supabase
                .from('announcements')
                .insert({
                    school_id: schoolId,
                    title: data.title,
                    message: data.message,
                    author: data.author,
                    priority: data.priority || 'medium'
                })
                .select()
                .single();

            if (error) throw error;
            return announcement;
        },

        async delete(schoolId, id, isSuperadmin = false) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.announcements.delete(getSpreadsheet(schoolId), schoolId, id);
            }

            let query = supabase.from('announcements').delete().eq('id', id);
            if (!isSuperadmin) query = query.eq('school_id', schoolId);

            const { error } = await query;
            if (error) throw error;
            return { success: true };
        }
    },

    // -------------------------------------------------------------
    // SUBJECTS & CLASS MAPPING
    // -------------------------------------------------------------
    subjects: {
        async list(schoolId, isSuperadmin = false) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.subjects.list(getSpreadsheet(schoolId), schoolId);
            }

            let query = supabase.from('subjects').select('*').order('name');
            if (!isSuperadmin) query = query.eq('school_id', schoolId);

            const { data, error } = await query;
            if (error) throw error;
            return (data || []).map(s => ({
                id: s.id,
                name: s.name,
                code: s.code || s.name.slice(0, 4).toUpperCase(),
                type: s.type || 'Core'
            }));
        },

        async getClassMapping(schoolId, isSuperadmin = false) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.subjects.getClassMapping(getSpreadsheet(schoolId), schoolId);
            }

            let query = supabase.from('class_subjects').select('*');
            if (!isSuperadmin) query = query.eq('school_id', schoolId);

            const { data, error } = await query;
            if (error) throw error;

            const mapping = {};
            (data || []).forEach(row => {
                if (!mapping[row.class]) mapping[row.class] = [];
                mapping[row.class].push(row.subject_name);
            });
            return mapping;
        },

        async create(schoolId, data, assignedClasses = []) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.subjects.create(getSpreadsheet(schoolId), schoolId, data, assignedClasses);
            }

            const { data: subject, error } = await supabase
                .from('subjects')
                .insert({ school_id: schoolId, name: data.name, code: data.code || null, type: data.type || 'Core' })
                .select()
                .single();

            if (error) throw error;

            if (assignedClasses.length > 0) {
                const mappings = assignedClasses.map(cls => ({
                    school_id: schoolId,
                    class: cls,
                    subject_id: subject.id,
                    subject_name: subject.name
                }));
                const { error: mapErr } = await supabase.from('class_subjects').insert(mappings);
                if (mapErr) throw mapErr;
            }

            return subject;
        },

        async update(schoolId, id, updates, assignedClasses, isSuperadmin = false) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.subjects.update(getSpreadsheet(schoolId), schoolId, id, updates, assignedClasses);
            }

            let updateQuery = supabase.from('subjects').update(updates).eq('id', id);
            if (!isSuperadmin) updateQuery = updateQuery.eq('school_id', schoolId);

            const { data: subject, error } = await updateQuery.select().single();
            if (error) throw error;

            if (Array.isArray(assignedClasses)) {
                await supabase.from('class_subjects').delete().eq('subject_id', id).eq('school_id', schoolId);
                if (assignedClasses.length > 0) {
                    const mappings = assignedClasses.map(cls => ({
                        school_id: schoolId,
                        class: cls,
                        subject_id: subject.id,
                        subject_name: subject.name
                    }));
                    const { error: mapErr } = await supabase.from('class_subjects').insert(mappings);
                    if (mapErr) throw mapErr;
                }
            }

            return subject;
        },

        async delete(schoolId, id, isSuperadmin = false) {
            if (isPilot(schoolId)) {
                return await SheetsAdapter.subjects.delete(getSpreadsheet(schoolId), schoolId, id);
            }

            let query = supabase.from('subjects').delete().eq('id', id);
            if (!isSuperadmin) query = query.eq('school_id', schoolId);

            const { error } = await query;
            if (error) throw error;
            return { success: true };
        }
    }
};

module.exports = DataProvider;
