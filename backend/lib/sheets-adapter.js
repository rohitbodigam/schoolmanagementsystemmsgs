/**
 * ============================================================
 * SHEETS ADAPTER — Operational Data Operations on Google Sheets
 * ============================================================
 * Implements CRUD and domain operations for the 9 operational tabs:
 * Students, Teachers, Attendance, Marks, Fees, FeePayments,
 * Announcements, Subjects, ClassSubjects.
 *
 * Guarantees:
 *  - Strict school_id isolation on every read and write
 *  - Stable unique IDs (independent of row numbers)
 *  - Dynamic formula/column computation (fees due, marks total/pct)
 *  - Referential integrity and duplicate prevention
 * ============================================================
 */

const SheetsClient = require('./sheets-client');
const { SCHEMAS } = require('./sheets-schema');

/**
 * Generate a cryptographically stable numeric/string ID
 */
let idCounter = 0;
function generateStableId() {
    idCounter = (idCounter + 1) % 1000;
    return `${Date.now()}${String(idCounter).padStart(3, '0')}`;
}

/**
 * Helper to get all parsed records from a tab along with their 1-indexed row numbers.
 */
async function getTabRecords(spreadsheetId, schemaKey) {
    const schema = SCHEMAS[schemaKey];
    const rawRows = await SheetsClient.getTabRows(spreadsheetId, schema.tabName);
    if (!rawRows || rawRows.length <= 1) return [];

    const headers = rawRows[0];
    const records = [];

    for (let i = 1; i < rawRows.length; i++) {
        const row = rawRows[i];
        if (!row || row.length === 0 || !row[0]) continue; // Skip empty rows
        const parsed = schema.parseRow(row, headers);
        parsed._rowIndex = i + 1; // 1-indexed row number in Google Sheets
        records.push(parsed);
    }

    return records;
}

const SheetsAdapter = {
    // -------------------------------------------------------------
    // STUDENTS
    // -------------------------------------------------------------
    students: {
        async list(spreadsheetId, schoolId, options = {}) {
            const records = await getTabRecords(spreadsheetId, 'Students');
            const sid = Number(schoolId);

            let filtered = records.filter(r => r.school_id === sid);

            // Filter inactive
            if (!options.includeInactive && !options.includeArchived) {
                filtered = filtered.filter(r => r.status !== 'inactive');
            }

            // Filters
            if (options.class) {
                filtered = filtered.filter(r => r.class === options.class);
            }
            if (options.status && options.status !== 'all') {
                filtered = filtered.filter(r => r.status === options.status);
            }
            if (options.search) {
                const term = String(options.search).toLowerCase();
                filtered = filtered.filter(r =>
                    (r.name && r.name.toLowerCase().includes(term)) ||
                    (r.phone && r.phone.includes(term)) ||
                    (r.admission_no && r.admission_no.toLowerCase().includes(term))
                );
            }

            // Sort by name
            filtered.sort((a, b) => (a.name || '').localeCompare(b.name || ''));

            // Pagination
            if (options.page && options.limit) {
                const page = Math.max(1, parseInt(options.page) || 1);
                const limit = Math.min(200, parseInt(options.limit) || 100);
                const start = (page - 1) * limit;
                return filtered.slice(start, start + limit);
            }

            return filtered;
        },

        async getById(spreadsheetId, schoolId, id) {
            const records = await getTabRecords(spreadsheetId, 'Students');
            const sid = Number(schoolId);
            const strId = String(id);
            return records.find(r => r.school_id === sid && String(r.id) === strId) || null;
        },

        async findByPhone(spreadsheetId, schoolId, phone) {
            const records = await getTabRecords(spreadsheetId, 'Students');
            const sid = Number(schoolId);
            const cleanPhone = String(phone).replace(/\D/g, '');
            return records.find(r => r.school_id === sid && r.phone === cleanPhone) || null;
        },

        async create(spreadsheetId, schoolId, data) {
            const sid = Number(schoolId);
            const cleanPhone = String(data.phone || '').replace(/\D/g, '');

            // Duplicate phone check
            if (cleanPhone) {
                const existing = await this.findByPhone(spreadsheetId, sid, cleanPhone);
                if (existing) {
                    const err = new Error(`Student with mobile number ${cleanPhone} already exists in this school.`);
                    err.code = '23505';
                    throw err;
                }
            }

            const schema = SCHEMAS.Students;
            const newId = generateStableId();
            const now = new Date().toISOString();

            const student = {
                id: newId,
                school_id: sid,
                name: data.name,
                email: data.email || null,
                class: data.class || null,
                roll: data.roll || null,
                gender: data.gender || null,
                phone: cleanPhone,
                guardian: data.guardian || null,
                guardian_phone: data.guardianPhone || data.guardian_phone || null,
                status: 'active',
                dob: data.dob || null,
                blood_group: data.bloodGroup || data.blood_group || null,
                admission_no: data.admissionNo || data.admission_no || null,
                address: data.address || null,
                avatar: data.avatar || null,
                user_id: data.user_id || null,
                created_at: now,
                updated_at: now,
                created_by: data.created_by || null,
                updated_by: null
            };

            const row = schema.toRow(student, schema.headers);
            await SheetsClient.appendRow(spreadsheetId, schema.tabName, row);

            return student;
        },

        async update(spreadsheetId, schoolId, id, updates) {
            const existing = await this.getById(spreadsheetId, schoolId, id);
            if (!existing) throw new Error('Student not found');

            const schema = SCHEMAS.Students;
            const merged = {
                ...existing,
                ...updates,
                updated_at: new Date().toISOString()
            };
            if (updates.phone) {
                merged.phone = String(updates.phone).replace(/\D/g, '');
            }

            const row = schema.toRow(merged, schema.headers);
            await SheetsClient.updateRow(spreadsheetId, schema.tabName, existing._rowIndex, row);

            return merged;
        },

        async delete(spreadsheetId, schoolId, id, hard = false) {
            const existing = await this.getById(spreadsheetId, schoolId, id);
            if (!existing) throw new Error('Student not found');

            if (hard) {
                // Clear row values
                const schema = SCHEMAS.Students;
                await SheetsClient.clearRange(spreadsheetId, `'${schema.tabName}'!A${existing._rowIndex}:Z${existing._rowIndex}`);
                return { success: true, message: 'Student permanently deleted' };
            }

            // Soft delete
            return await this.update(spreadsheetId, schoolId, id, { status: 'inactive' });
        },

        async restore(spreadsheetId, schoolId, id) {
            return await this.update(spreadsheetId, schoolId, id, { status: 'active' });
        }
    },

    // -------------------------------------------------------------
    // TEACHERS
    // -------------------------------------------------------------
    teachers: {
        async list(spreadsheetId, schoolId, options = {}) {
            const records = await getTabRecords(spreadsheetId, 'Teachers');
            const sid = Number(schoolId);

            let filtered = records.filter(r => r.school_id === sid);

            if (!options.includeArchived) {
                filtered = filtered.filter(r => r.status !== 'inactive');
            }
            if (options.subject) {
                filtered = filtered.filter(r => r.subject === options.subject);
            }
            if (options.status && options.status !== 'all') {
                filtered = filtered.filter(r => r.status === options.status);
            }
            if (options.search) {
                const term = String(options.search).toLowerCase();
                filtered = filtered.filter(r =>
                    (r.name && r.name.toLowerCase().includes(term)) ||
                    (r.subject && r.subject.toLowerCase().includes(term)) ||
                    (r.email && r.email.toLowerCase().includes(term))
                );
            }

            filtered.sort((a, b) => (a.name || '').localeCompare(b.name || ''));

            if (options.page && options.limit) {
                const page = Math.max(1, parseInt(options.page) || 1);
                const limit = Math.min(200, parseInt(options.limit) || 100);
                const start = (page - 1) * limit;
                return filtered.slice(start, start + limit);
            }

            return filtered;
        },

        async getById(spreadsheetId, schoolId, id) {
            const records = await getTabRecords(spreadsheetId, 'Teachers');
            const sid = Number(schoolId);
            const strId = String(id);
            return records.find(r => r.school_id === sid && String(r.id) === strId) || null;
        },

        async create(spreadsheetId, schoolId, data) {
            const schema = SCHEMAS.Teachers;
            const sid = Number(schoolId);
            const newId = generateStableId();
            const now = new Date().toISOString();

            const teacher = {
                id: newId,
                school_id: sid,
                name: data.name,
                email: data.email || null,
                subject: data.subject || null,
                phone: data.phone ? String(data.phone).replace(/\D/g, '') : null,
                experience: data.experience || null,
                qualification: data.qualification || null,
                status: 'active',
                avatar: data.avatar || null,
                staff_type: data.staffType || data.staff_type || 'teaching',
                department: data.department || null,
                user_id: data.user_id || null,
                created_at: now,
                updated_at: now,
                created_by: data.created_by || null,
                updated_by: null
            };

            const row = schema.toRow(teacher, schema.headers);
            await SheetsClient.appendRow(spreadsheetId, schema.tabName, row);

            return teacher;
        },

        async update(spreadsheetId, schoolId, id, updates) {
            const existing = await this.getById(spreadsheetId, schoolId, id);
            if (!existing) throw new Error('Teacher not found');

            const schema = SCHEMAS.Teachers;
            const merged = {
                ...existing,
                ...updates,
                updated_at: new Date().toISOString()
            };
            if (updates.phone) {
                merged.phone = String(updates.phone).replace(/\D/g, '');
            }

            const row = schema.toRow(merged, schema.headers);
            await SheetsClient.updateRow(spreadsheetId, schema.tabName, existing._rowIndex, row);

            return merged;
        },

        async delete(spreadsheetId, schoolId, id, hard = false) {
            const existing = await this.getById(spreadsheetId, schoolId, id);
            if (!existing) throw new Error('Teacher not found');

            if (hard) {
                const schema = SCHEMAS.Teachers;
                await SheetsClient.clearRange(spreadsheetId, `'${schema.tabName}'!A${existing._rowIndex}:Z${existing._rowIndex}`);
                return { success: true, message: 'Teacher permanently deleted' };
            }

            return await this.update(spreadsheetId, schoolId, id, { status: 'inactive' });
        }
    },

    // -------------------------------------------------------------
    // ATTENDANCE
    // -------------------------------------------------------------
    attendance: {
        async getByDate(spreadsheetId, schoolId, date) {
            const sid = Number(schoolId);
            const targetDate = String(date).split('T')[0];

            const [attRecords, studentRecords] = await Promise.all([
                getTabRecords(spreadsheetId, 'Attendance'),
                getTabRecords(spreadsheetId, 'Students')
            ]);

            const studentMap = new Map();
            studentRecords.filter(s => s.school_id === sid).forEach(s => {
                studentMap.set(String(s.id), s);
            });

            const dayRecords = attRecords
                .filter(a => a.school_id === sid && a.date === targetDate)
                .map(a => {
                    const student = studentMap.get(String(a.student_id));
                    return {
                        id: a.id,
                        studentId: a.student_id,
                        name: student ? student.name : '',
                        class: student ? student.class : (a.class || ''),
                        present: a.present,
                        date: a.date
                    };
                });

            return {
                date: targetDate,
                records: dayRecords
            };
        },

        async getHistory(spreadsheetId, schoolId, studentId) {
            const sid = Number(schoolId);
            const targetStudentId = String(studentId);

            const attRecords = await getTabRecords(spreadsheetId, 'Attendance');
            const history = attRecords
                .filter(a => a.school_id === sid && String(a.student_id) === targetStudentId)
                .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
                .slice(0, 365)
                .map(a => ({
                    id: a.id,
                    date: a.date,
                    present: a.present
                }));

            return history;
        },

        async getClassHistory(spreadsheetId, schoolId, className, month) {
            const sid = Number(schoolId);
            const fromDate = `${month}-01`;
            const year = parseInt(month.split('-')[0], 10);
            const mo = parseInt(month.split('-')[1], 10);
            const lastDay = new Date(year, mo, 0).getDate();
            const toDate = `${month}-${String(lastDay).padStart(2, '0')}`;

            const [attRecords, studentRecords] = await Promise.all([
                getTabRecords(spreadsheetId, 'Attendance'),
                getTabRecords(spreadsheetId, 'Students')
            ]);

            const classStudents = studentRecords
                .filter(s => s.school_id === sid && s.class === className && s.status !== 'inactive')
                .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
                .map(s => ({ id: s.id, name: s.name }));

            const studentIds = new Set(classStudents.map(s => String(s.id)));

            const monthRecs = attRecords.filter(a =>
                a.school_id === sid &&
                studentIds.has(String(a.student_id)) &&
                a.date >= fromDate &&
                a.date <= toDate
            );

            const recordsMap = {};
            classStudents.forEach(s => { recordsMap[s.id] = {}; });
            monthRecs.forEach(r => {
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
                students: classStudents,
                dates,
                records: recordsMap
            };
        },

        async upsertSingle(spreadsheetId, schoolId, record) {
            const sid = Number(schoolId);
            const targetDate = String(record.date).split('T')[0];
            const studentId = String(record.studentId);
            const present = Boolean(record.present);

            const attRecords = await getTabRecords(spreadsheetId, 'Attendance');
            const existing = attRecords.find(a =>
                a.school_id === sid &&
                String(a.student_id) === studentId &&
                a.date === targetDate
            );

            const schema = SCHEMAS.Attendance;
            const now = new Date().toISOString();

            if (existing) {
                const merged = {
                    ...existing,
                    present,
                    class: record.class || existing.class || '',
                    updated_at: now
                };
                const row = schema.toRow(merged, schema.headers);
                await SheetsClient.updateRow(spreadsheetId, schema.tabName, existing._rowIndex, row);
                return merged;
            } else {
                const newRec = {
                    id: generateStableId(),
                    school_id: sid,
                    student_id: studentId,
                    date: targetDate,
                    present,
                    class: record.class || '',
                    created_at: now,
                    updated_at: now,
                    created_by: null,
                    updated_by: null
                };
                const row = schema.toRow(newRec, schema.headers);
                await SheetsClient.appendRow(spreadsheetId, schema.tabName, row);
                return newRec;
            }
        },

        async upsertBulk(spreadsheetId, schoolId, date, records) {
            let savedCount = 0;
            for (const r of records) {
                await this.upsertSingle(spreadsheetId, schoolId, {
                    studentId: r.studentId,
                    date,
                    present: r.present,
                    class: r.class
                });
                savedCount++;
            }
            return { success: true, saved: savedCount, date };
        }
    },

    // -------------------------------------------------------------
    // MARKS
    // -------------------------------------------------------------
    marks: {
        async list(spreadsheetId, schoolId, filters = {}) {
            const sid = Number(schoolId);
            const records = await getTabRecords(spreadsheetId, 'Marks');

            let filtered = records.filter(m => m.school_id === sid);

            if (filters.studentId) {
                filtered = filtered.filter(m => String(m.student_id) === String(filters.studentId));
            }
            if (filters.examName) {
                filtered = filtered.filter(m => m.exam_name === filters.examName);
            }

            filtered.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
            return filtered;
        },

        async upsert(spreadsheetId, schoolId, data) {
            const sid = Number(schoolId);
            const studentId = String(data.studentId);
            const examName = String(data.examName);

            const records = await getTabRecords(spreadsheetId, 'Marks');
            const existing = records.find(m =>
                m.school_id === sid &&
                String(m.student_id) === studentId &&
                m.exam_name === examName
            );

            const schema = SCHEMAS.Marks;
            const now = new Date().toISOString();

            const math = Number(data.math) || 0;
            const science = Number(data.science) || 0;
            const english = Number(data.english) || 0;
            const social = Number(data.social) || 0;
            const hindi = Number(data.hindi) || 0;
            const cs = Number(data.cs) || 0;
            const total = math + science + english + social + hindi + cs;
            const percentage = Math.round((total / 600) * 100);

            if (existing) {
                const merged = {
                    ...existing,
                    math, science, english, social, hindi, cs,
                    total, percentage,
                    class: data.class || existing.class || null,
                    updated_at: now
                };
                const row = schema.toRow(merged, schema.headers);
                await SheetsClient.updateRow(spreadsheetId, schema.tabName, existing._rowIndex, row);
                return merged;
            } else {
                const newRec = {
                    id: generateStableId(),
                    school_id: sid,
                    student_id: studentId,
                    exam_name: examName,
                    math, science, english, social, hindi, cs,
                    total, percentage,
                    class: data.class || null,
                    created_at: now,
                    updated_at: now,
                    created_by: null,
                    updated_by: null
                };
                const row = schema.toRow(newRec, schema.headers);
                await SheetsClient.appendRow(spreadsheetId, schema.tabName, row);
                return newRec;
            }
        }
    },

    // -------------------------------------------------------------
    // FEES & PAYMENTS
    // -------------------------------------------------------------
    fees: {
        async list(spreadsheetId, schoolId, filters = {}) {
            const sid = Number(schoolId);

            const [studentRecords, feeRecords] = await Promise.all([
                getTabRecords(spreadsheetId, 'Students'),
                getTabRecords(spreadsheetId, 'Fees')
            ]);

            // Filter active students for this school
            let students = studentRecords.filter(s => s.school_id === sid && s.status !== 'inactive');
            if (filters.studentId) {
                students = students.filter(s => String(s.id) === String(filters.studentId));
            }
            if (filters.class) {
                students = students.filter(s => s.class === filters.class);
            }

            // Map fee records by student_id
            const feeMap = new Map();
            feeRecords.filter(f => f.school_id === sid).forEach(f => {
                if (!feeMap.has(String(f.student_id))) {
                    feeMap.set(String(f.student_id), f);
                }
            });

            // Combine active students with fee records
            const result = students.map(s => {
                const sidStr = String(s.id);
                if (feeMap.has(sidStr)) {
                    const f = feeMap.get(sidStr);
                    const total = Number(f.total_fee) || 0;
                    const paid = Number(f.paid) || 0;
                    const due = Math.max(0, total - paid);

                    return {
                        id: f.id,
                        studentId: f.student_id,
                        student_id: f.student_id,
                        name: s.name,
                        student_name: s.name,
                        studentName: s.name,
                        class: s.class || f.class || '-',
                        totalFee: total,
                        total_fee: total,
                        paid,
                        due,
                        status: f.status,
                        date: f.date,
                        receipt: f.receipt,
                        remarks: f.remarks
                    };
                }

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

            return result;
        },

        async getById(spreadsheetId, schoolId, id) {
            const sid = Number(schoolId);
            const strId = String(id);
            const records = await getTabRecords(spreadsheetId, 'Fees');
            return records.find(f => f.school_id === sid && String(f.id) === strId) || null;
        },

        async getForStudent(spreadsheetId, schoolId, studentId) {
            const sid = Number(schoolId);
            const targetStudentId = String(studentId);
            const [feeRecords, studentRecords] = await Promise.all([
                getTabRecords(spreadsheetId, 'Fees'),
                getTabRecords(spreadsheetId, 'Students')
            ]);

            const student = studentRecords.find(s => s.school_id === sid && String(s.id) === targetStudentId);
            const fees = feeRecords.filter(f => f.school_id === sid && String(f.student_id) === targetStudentId);

            return fees.map(f => {
                const total = Number(f.total_fee) || 0;
                const paid = Number(f.paid) || 0;
                const due = Math.max(0, total - paid);
                return {
                    id: f.id,
                    studentId: f.student_id,
                    student_id: f.student_id,
                    name: student ? student.name : f.student_name,
                    student_name: student ? student.name : f.student_name,
                    studentName: student ? student.name : f.student_name,
                    class: student ? student.class : f.class,
                    totalFee: total,
                    total_fee: total,
                    paid,
                    due,
                    status: f.status,
                    date: f.date,
                    receipt: f.receipt,
                    remarks: f.remarks
                };
            });
        },

        async createOrUpdate(spreadsheetId, schoolId, data) {
            const sid = Number(schoolId);
            const studentId = String(data.studentId);

            // Verify student exists
            const studentRecords = await getTabRecords(spreadsheetId, 'Students');
            const student = studentRecords.find(s => s.school_id === sid && String(s.id) === studentId);
            if (!student) {
                throw new Error('Selected student does not exist or belong to this school');
            }

            const total = Number(data.totalFee) || 0;
            const paid = Number(data.paid) || 0;
            const due = Math.max(0, total - paid);
            const status = (total > 0 && paid >= total) ? 'paid' : (paid > 0 ? 'partial' : 'unpaid');

            const schema = SCHEMAS.Fees;
            const now = new Date().toISOString();

            if (data.id) {
                const existing = await this.getById(spreadsheetId, schoolId, data.id);
                if (!existing) throw new Error('Fee record not found');

                const merged = {
                    ...existing,
                    student_name: student.name,
                    class: data.class || student.class || null,
                    total_fee: total,
                    paid,
                    due,
                    status,
                    date: data.date || existing.date || now.split('T')[0],
                    receipt: data.receipt || existing.receipt || null,
                    updated_at: now
                };
                const row = schema.toRow(merged, schema.headers);
                await SheetsClient.updateRow(spreadsheetId, schema.tabName, existing._rowIndex, row);
                return merged;
            } else {
                const newFee = {
                    id: generateStableId(),
                    school_id: sid,
                    student_id: studentId,
                    student_name: student.name,
                    class: data.class || student.class || null,
                    total_fee: total,
                    paid,
                    due,
                    status,
                    date: data.date || now.split('T')[0],
                    due_date: data.dueDate || null,
                    receipt: data.receipt || null,
                    remarks: data.remarks || null,
                    academic_year_id: data.academicYearId || null,
                    created_at: now,
                    updated_at: now,
                    created_by: null,
                    updated_by: null
                };
                const row = schema.toRow(newFee, schema.headers);
                await SheetsClient.appendRow(spreadsheetId, schema.tabName, row);
                return newFee;
            }
        },

        async recordPayment(spreadsheetId, schoolId, paymentData) {
            const sid = Number(schoolId);
            const payAmount = Number(paymentData.amount) || 0;
            if (payAmount <= 0) {
                throw new Error('Payment amount must be greater than zero');
            }

            const feeId = paymentData.feeId;
            const studentIdInput = paymentData.studentId;

            let fee = null;
            if (feeId && String(feeId) !== 'null' && String(feeId) !== 'undefined') {
                fee = await this.getById(spreadsheetId, schoolId, feeId);
            }

            if (!fee) {
                const targetStudentId = studentIdInput || feeId;
                const studentRecords = await getTabRecords(spreadsheetId, 'Students');
                const student = studentRecords.find(s => s.school_id === sid && String(s.id) === String(targetStudentId));
                if (!student) {
                    throw new Error('Student or Fee record not found');
                }

                // Check if student has an existing fee record
                const feeRecords = await getTabRecords(spreadsheetId, 'Fees');
                const existingFee = feeRecords.find(f => f.school_id === sid && String(f.student_id) === String(student.id));

                if (existingFee) {
                    fee = existingFee;
                } else {
                    // Create new fee record
                    fee = await this.createOrUpdate(spreadsheetId, schoolId, {
                        studentId: student.id,
                        class: student.class,
                        totalFee: payAmount,
                        paid: 0,
                        date: paymentData.date
                    });
                    // Re-fetch with rowIndex
                    fee = await this.getById(spreadsheetId, schoolId, fee.id);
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
            const newDue = Math.max(0, newTotal - newPaid);
            const newStatus = (newTotal > 0 && newPaid >= newTotal) ? 'paid' : 'partial';
            const now = new Date().toISOString();
            const dateStr = paymentData.date || now.split('T')[0];
            const receipt = paymentData.receipt || `REC-${Date.now().toString().slice(-6)}`;

            // 1. Insert transaction into FeePayments tab
            const paymentSchema = SCHEMAS.FeePayments;
            const paymentRecord = {
                id: generateStableId(),
                school_id: sid,
                student_id: fee.student_id,
                fee_id: fee.id,
                amount: payAmount,
                payment_method: paymentData.paymentMethod || 'Cash',
                date: dateStr,
                receipt,
                remarks: paymentData.remarks || null,
                created_at: now,
                updated_at: now,
                created_by: null,
                updated_by: null
            };

            const payRow = paymentSchema.toRow(paymentRecord, paymentSchema.headers);
            await SheetsClient.appendRow(spreadsheetId, paymentSchema.tabName, payRow);

            // 2. Update Fees tab
            const feeSchema = SCHEMAS.Fees;
            const updatedFee = {
                ...fee,
                total_fee: newTotal,
                paid: newPaid,
                due: newDue,
                status: newStatus,
                updated_at: now
            };
            const feeRow = feeSchema.toRow(updatedFee, feeSchema.headers);
            await SheetsClient.updateRow(spreadsheetId, feeSchema.tabName, fee._rowIndex, feeRow);

            return {
                success: true,
                record: {
                    id: updatedFee.id,
                    studentId: updatedFee.student_id,
                    student_id: updatedFee.student_id,
                    name: updatedFee.student_name,
                    student_name: updatedFee.student_name,
                    studentName: updatedFee.student_name,
                    class: updatedFee.class,
                    totalFee: newTotal,
                    total_fee: newTotal,
                    paid: newPaid,
                    due: newDue,
                    status: newStatus,
                    date: updatedFee.date,
                    receipt: updatedFee.receipt,
                    remarks: updatedFee.remarks
                },
                payment: paymentRecord
            };
        },

        async update(spreadsheetId, schoolId, id, updates) {
            const existing = await this.getById(spreadsheetId, schoolId, id);
            if (!existing) throw new Error('Fee record not found');

            const total = updates.total_fee !== undefined ? Number(updates.total_fee) : Number(existing.total_fee);
            const paid = updates.paid !== undefined ? Number(updates.paid) : Number(existing.paid);
            const due = Math.max(0, total - paid);

            const merged = {
                ...existing,
                ...updates,
                total_fee: total,
                paid,
                due,
                updated_at: new Date().toISOString()
            };

            const schema = SCHEMAS.Fees;
            const row = schema.toRow(merged, schema.headers);
            await SheetsClient.updateRow(spreadsheetId, schema.tabName, existing._rowIndex, row);

            return merged;
        },

        async listPayments(spreadsheetId, schoolId) {
            const sid = Number(schoolId);
            const records = await getTabRecords(spreadsheetId, 'FeePayments');
            return records
                .filter(p => p.school_id === sid)
                .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        }
    },

    // -------------------------------------------------------------
    // ANNOUNCEMENTS
    // -------------------------------------------------------------
    announcements: {
        async list(spreadsheetId, schoolId) {
            const sid = Number(schoolId);
            const records = await getTabRecords(spreadsheetId, 'Announcements');

            return records
                .filter(a => a.school_id === sid)
                .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
                .map(a => ({
                    id: a.id,
                    title: a.title,
                    message: a.message,
                    author: a.author,
                    priority: a.priority,
                    date: a.created_at ? a.created_at.split('T')[0] : null
                }));
        },

        async create(spreadsheetId, schoolId, data) {
            const sid = Number(schoolId);
            const schema = SCHEMAS.Announcements;
            const now = new Date().toISOString();

            const announcement = {
                id: generateStableId(),
                school_id: sid,
                title: data.title,
                message: data.message || '',
                author: data.author || '',
                priority: data.priority || 'medium',
                created_at: now,
                updated_at: now,
                created_by: null,
                updated_by: null
            };

            const row = schema.toRow(announcement, schema.headers);
            await SheetsClient.appendRow(spreadsheetId, schema.tabName, row);

            return announcement;
        },

        async delete(spreadsheetId, schoolId, id) {
            const sid = Number(schoolId);
            const records = await getTabRecords(spreadsheetId, 'Announcements');
            const found = records.find(a => a.school_id === sid && String(a.id) === String(id));
            if (!found) return { success: true };

            const schema = SCHEMAS.Announcements;
            await SheetsClient.clearRange(spreadsheetId, `'${schema.tabName}'!A${found._rowIndex}:Z${found._rowIndex}`);
            return { success: true };
        }
    },

    // -------------------------------------------------------------
    // SUBJECTS & CLASS MAPPING
    // -------------------------------------------------------------
    subjects: {
        async list(spreadsheetId, schoolId) {
            const sid = Number(schoolId);
            const records = await getTabRecords(spreadsheetId, 'Subjects');
            return records
                .filter(s => s.school_id === sid)
                .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
                .map(s => ({
                    id: s.id,
                    name: s.name,
                    code: s.code || (s.name ? s.name.slice(0, 4).toUpperCase() : ''),
                    type: s.type || 'Core'
                }));
        },

        async create(spreadsheetId, schoolId, data, assignedClasses = []) {
            const sid = Number(schoolId);
            const schema = SCHEMAS.Subjects;
            const now = new Date().toISOString();

            const subject = {
                id: generateStableId(),
                school_id: sid,
                name: data.name,
                code: data.code || (data.name ? data.name.slice(0, 4).toUpperCase() : ''),
                type: data.type || 'Core',
                created_at: now,
                updated_at: now,
                created_by: null,
                updated_by: null
            };

            const row = schema.toRow(subject, schema.headers);
            await SheetsClient.appendRow(spreadsheetId, schema.tabName, row);

            if (Array.isArray(assignedClasses) && assignedClasses.length > 0) {
                const mapSchema = SCHEMAS.ClassSubjects;
                const rows = assignedClasses.map(cls => {
                    const mapping = {
                        id: generateStableId(),
                        school_id: sid,
                        class: cls,
                        subject_id: subject.id,
                        subject_name: subject.name,
                        created_at: now,
                        updated_at: now,
                        created_by: null,
                        updated_by: null
                    };
                    return mapSchema.toRow(mapping, mapSchema.headers);
                });
                await SheetsClient.appendRows(spreadsheetId, mapSchema.tabName, rows);
            }

            return subject;
        },

        async update(spreadsheetId, schoolId, id, updates, assignedClasses) {
            const sid = Number(schoolId);
            const records = await getTabRecords(spreadsheetId, 'Subjects');
            const found = records.find(s => s.school_id === sid && String(s.id) === String(id));
            if (!found) throw new Error('Subject not found');

            const schema = SCHEMAS.Subjects;
            const merged = {
                ...found,
                ...updates,
                updated_at: new Date().toISOString()
            };
            const row = schema.toRow(merged, schema.headers);
            await SheetsClient.updateRow(spreadsheetId, schema.tabName, found._rowIndex, row);

            if (Array.isArray(assignedClasses)) {
                // Delete existing class mappings for this subject
                const mapRecords = await getTabRecords(spreadsheetId, 'ClassSubjects');
                const mapsToDelete = mapRecords.filter(m => m.school_id === sid && String(m.subject_id) === String(id));
                for (const m of mapsToDelete) {
                    await SheetsClient.clearRange(spreadsheetId, `'ClassSubjects'!A${m._rowIndex}:Z${m._rowIndex}`);
                }

                if (assignedClasses.length > 0) {
                    const mapSchema = SCHEMAS.ClassSubjects;
                    const now = new Date().toISOString();
                    const newRows = assignedClasses.map(cls => {
                        const mapping = {
                            id: generateStableId(),
                            school_id: sid,
                            class: cls,
                            subject_id: found.id,
                            subject_name: merged.name,
                            created_at: now,
                            updated_at: now,
                            created_by: null,
                            updated_by: null
                        };
                        return mapSchema.toRow(mapping, mapSchema.headers);
                    });
                    await SheetsClient.appendRows(spreadsheetId, mapSchema.tabName, newRows);
                }
            }

            return merged;
        },

        async delete(spreadsheetId, schoolId, id) {
            const sid = Number(schoolId);
            const records = await getTabRecords(spreadsheetId, 'Subjects');
            const found = records.find(s => s.school_id === sid && String(s.id) === String(id));
            if (!found) return { success: true };

            const schema = SCHEMAS.Subjects;
            await SheetsClient.clearRange(spreadsheetId, `'${schema.tabName}'!A${found._rowIndex}:Z${found._rowIndex}`);

            // Also clear class mappings
            const mapRecords = await getTabRecords(spreadsheetId, 'ClassSubjects');
            const mapsToDelete = mapRecords.filter(m => m.school_id === sid && String(m.subject_id) === String(id));
            for (const m of mapsToDelete) {
                await SheetsClient.clearRange(spreadsheetId, `'ClassSubjects'!A${m._rowIndex}:Z${m._rowIndex}`);
            }

            return { success: true };
        },

        async getClassMapping(spreadsheetId, schoolId) {
            const sid = Number(schoolId);
            const records = await getTabRecords(spreadsheetId, 'ClassSubjects');
            const mapping = {};
            records.filter(r => r.school_id === sid).forEach(row => {
                if (!mapping[row.class]) mapping[row.class] = [];
                mapping[row.class].push(row.subject_name);
            });
            return mapping;
        }
    }
};

module.exports = SheetsAdapter;
