/**
 * ============================================================
 * SHEETS SCHEMA — Column Definitions, Serialization & Deserialization
 * ============================================================
 * Defines the stable header rows and data converters for the 9
 * operational tabs in Google Sheets:
 *  1. Students
 *  2. Teachers
 *  3. Attendance
 *  4. Marks
 *  5. Fees
 *  6. FeePayments
 *  7. Announcements
 *  8. Subjects
 *  9. ClassSubjects
 * ============================================================
 */

const SCHEMAS = {
    Students: {
        tabName: 'Students',
        headers: [
            'id', 'school_id', 'name', 'email', 'class', 'roll', 'gender',
            'phone', 'guardian', 'guardian_phone', 'status', 'dob',
            'blood_group', 'admission_no', 'address', 'avatar', 'user_id',
            'created_at', 'updated_at', 'created_by', 'updated_by'
        ],
        parseRow: (row, headers) => {
            const obj = {};
            headers.forEach((h, idx) => {
                obj[h] = row[idx] !== undefined && row[idx] !== '' ? row[idx] : null;
            });
            return {
                id: obj.id ? String(obj.id) : null,
                school_id: obj.school_id ? Number(obj.school_id) : null,
                name: obj.name || '',
                email: obj.email || null,
                class: obj.class || null,
                roll: obj.roll || null,
                gender: obj.gender || null,
                phone: obj.phone ? String(obj.phone).replace(/\D/g, '') : null,
                guardian: obj.guardian || null,
                guardian_phone: obj.guardian_phone || null,
                status: obj.status || 'active',
                dob: obj.dob || null,
                blood_group: obj.blood_group || null,
                admission_no: obj.admission_no || null,
                address: obj.address || null,
                avatar: obj.avatar || null,
                user_id: obj.user_id ? String(obj.user_id) : null,
                created_at: obj.created_at || new Date().toISOString(),
                updated_at: obj.updated_at || obj.created_at || new Date().toISOString(),
                created_by: obj.created_by || null,
                updated_by: obj.updated_by || null
            };
        },
        toRow: (data, headers) => {
            return headers.map(h => {
                const val = data[h];
                if (val === undefined || val === null) return '';
                return String(val);
            });
        }
    },

    Teachers: {
        tabName: 'Teachers',
        headers: [
            'id', 'school_id', 'name', 'email', 'subject', 'phone',
            'experience', 'qualification', 'status', 'avatar', 'staff_type',
            'department', 'user_id', 'created_at', 'updated_at', 'created_by', 'updated_by'
        ],
        parseRow: (row, headers) => {
            const obj = {};
            headers.forEach((h, idx) => {
                obj[h] = row[idx] !== undefined && row[idx] !== '' ? row[idx] : null;
            });
            return {
                id: obj.id ? String(obj.id) : null,
                school_id: obj.school_id ? Number(obj.school_id) : null,
                name: obj.name || '',
                email: obj.email || null,
                subject: obj.subject || null,
                phone: obj.phone ? String(obj.phone).replace(/\D/g, '') : null,
                experience: obj.experience || null,
                qualification: obj.qualification || null,
                status: obj.status || 'active',
                avatar: obj.avatar || null,
                staff_type: obj.staff_type || 'teaching',
                department: obj.department || null,
                user_id: obj.user_id ? String(obj.user_id) : null,
                created_at: obj.created_at || new Date().toISOString(),
                updated_at: obj.updated_at || obj.created_at || new Date().toISOString(),
                created_by: obj.created_by || null,
                updated_by: obj.updated_by || null
            };
        },
        toRow: (data, headers) => {
            return headers.map(h => {
                const val = data[h];
                if (val === undefined || val === null) return '';
                return String(val);
            });
        }
    },

    Attendance: {
        tabName: 'Attendance',
        headers: [
            'id', 'school_id', 'student_id', 'date', 'present', 'class',
            'created_at', 'updated_at', 'created_by', 'updated_by'
        ],
        parseRow: (row, headers) => {
            const obj = {};
            headers.forEach((h, idx) => {
                obj[h] = row[idx] !== undefined && row[idx] !== '' ? row[idx] : null;
            });
            const isPresent = obj.present === true || obj.present === 'true' || obj.present === 'TRUE' || obj.present === 1 || obj.present === '1';
            return {
                id: obj.id ? String(obj.id) : null,
                school_id: obj.school_id ? Number(obj.school_id) : null,
                student_id: obj.student_id ? String(obj.student_id) : null,
                date: obj.date ? String(obj.date).split('T')[0] : null,
                present: isPresent,
                class: obj.class || '',
                created_at: obj.created_at || new Date().toISOString(),
                updated_at: obj.updated_at || obj.created_at || new Date().toISOString(),
                created_by: obj.created_by || null,
                updated_by: obj.updated_by || null
            };
        },
        toRow: (data, headers) => {
            return headers.map(h => {
                if (h === 'present') return data.present ? 'TRUE' : 'FALSE';
                const val = data[h];
                if (val === undefined || val === null) return '';
                return String(val);
            });
        }
    },

    Marks: {
        tabName: 'Marks',
        headers: [
            'id', 'school_id', 'student_id', 'exam_name', 'math', 'science',
            'english', 'social', 'hindi', 'cs', 'total', 'percentage', 'class',
            'created_at', 'updated_at', 'created_by', 'updated_by'
        ],
        parseRow: (row, headers) => {
            const obj = {};
            headers.forEach((h, idx) => {
                obj[h] = row[idx] !== undefined && row[idx] !== '' ? row[idx] : null;
            });
            const math = Number(obj.math) || 0;
            const science = Number(obj.science) || 0;
            const english = Number(obj.english) || 0;
            const social = Number(obj.social) || 0;
            const hindi = Number(obj.hindi) || 0;
            const cs = Number(obj.cs) || 0;
            const total = obj.total !== null && !isNaN(Number(obj.total)) ? Number(obj.total) : (math + science + english + social + hindi + cs);
            const percentage = obj.percentage !== null && !isNaN(Number(obj.percentage)) ? Number(obj.percentage) : Math.round((total / 600) * 100);

            return {
                id: obj.id ? String(obj.id) : null,
                school_id: obj.school_id ? Number(obj.school_id) : null,
                student_id: obj.student_id ? String(obj.student_id) : null,
                exam_name: obj.exam_name || '',
                math, science, english, social, hindi, cs,
                total,
                percentage,
                class: obj.class || null,
                created_at: obj.created_at || new Date().toISOString(),
                updated_at: obj.updated_at || obj.created_at || new Date().toISOString(),
                created_by: obj.created_by || null,
                updated_by: obj.updated_by || null
            };
        },
        toRow: (data, headers) => {
            const math = Number(data.math) || 0;
            const science = Number(data.science) || 0;
            const english = Number(data.english) || 0;
            const social = Number(data.social) || 0;
            const hindi = Number(data.hindi) || 0;
            const cs = Number(data.cs) || 0;
            const total = data.total !== undefined ? Number(data.total) : (math + science + english + social + hindi + cs);
            const percentage = data.percentage !== undefined ? Number(data.percentage) : Math.round((total / 600) * 100);

            return headers.map(h => {
                if (h === 'total') return String(total);
                if (h === 'percentage') return String(percentage);
                const val = data[h];
                if (val === undefined || val === null) return '';
                return String(val);
            });
        }
    },

    Fees: {
        tabName: 'Fees',
        headers: [
            'id', 'school_id', 'student_id', 'student_name', 'class',
            'total_fee', 'paid', 'due', 'status', 'date', 'due_date',
            'receipt', 'remarks', 'academic_year_id',
            'created_at', 'updated_at', 'created_by', 'updated_by'
        ],
        parseRow: (row, headers) => {
            const obj = {};
            headers.forEach((h, idx) => {
                obj[h] = row[idx] !== undefined && row[idx] !== '' ? row[idx] : null;
            });
            const total = Number(obj.total_fee) || 0;
            const paid = Number(obj.paid) || 0;
            const due = Math.max(0, total - paid);

            let status = obj.status;
            if (!status || status === 'no_record') {
                if (total > 0 && paid >= total) status = 'paid';
                else if (paid > 0) status = 'partial';
                else status = 'unpaid';
            }

            return {
                id: obj.id ? String(obj.id) : null,
                school_id: obj.school_id ? Number(obj.school_id) : null,
                student_id: obj.student_id ? String(obj.student_id) : null,
                student_name: obj.student_name || null,
                class: obj.class || null,
                total_fee: total,
                paid,
                due,
                status,
                date: obj.date || null,
                due_date: obj.due_date || null,
                receipt: obj.receipt || null,
                remarks: obj.remarks || null,
                academic_year_id: obj.academic_year_id ? Number(obj.academic_year_id) : null,
                created_at: obj.created_at || new Date().toISOString(),
                updated_at: obj.updated_at || obj.created_at || new Date().toISOString(),
                created_by: obj.created_by || null,
                updated_by: obj.updated_by || null
            };
        },
        toRow: (data, headers) => {
            const total = Number(data.total_fee) || 0;
            const paid = Number(data.paid) || 0;
            const due = Math.max(0, total - paid);
            let status = data.status;
            if (!status) {
                if (total > 0 && paid >= total) status = 'paid';
                else if (paid > 0) status = 'partial';
                else status = 'unpaid';
            }

            return headers.map(h => {
                if (h === 'total_fee') return String(total);
                if (h === 'paid') return String(paid);
                if (h === 'due') return String(due);
                if (h === 'status') return status;
                const val = data[h];
                if (val === undefined || val === null) return '';
                return String(val);
            });
        }
    },

    FeePayments: {
        tabName: 'FeePayments',
        headers: [
            'id', 'school_id', 'student_id', 'fee_id', 'amount',
            'payment_method', 'date', 'receipt', 'remarks',
            'created_at', 'updated_at', 'created_by', 'updated_by'
        ],
        parseRow: (row, headers) => {
            const obj = {};
            headers.forEach((h, idx) => {
                obj[h] = row[idx] !== undefined && row[idx] !== '' ? row[idx] : null;
            });
            return {
                id: obj.id ? String(obj.id) : null,
                school_id: obj.school_id ? Number(obj.school_id) : null,
                student_id: obj.student_id ? String(obj.student_id) : null,
                fee_id: obj.fee_id ? String(obj.fee_id) : null,
                amount: Number(obj.amount) || 0,
                payment_method: obj.payment_method || 'Cash',
                date: obj.date || null,
                receipt: obj.receipt || null,
                remarks: obj.remarks || null,
                created_at: obj.created_at || new Date().toISOString(),
                updated_at: obj.updated_at || obj.created_at || new Date().toISOString(),
                created_by: obj.created_by || null,
                updated_by: obj.updated_by || null
            };
        },
        toRow: (data, headers) => {
            return headers.map(h => {
                if (h === 'amount') return String(Number(data.amount) || 0);
                const val = data[h];
                if (val === undefined || val === null) return '';
                return String(val);
            });
        }
    },

    Announcements: {
        tabName: 'Announcements',
        headers: [
            'id', 'school_id', 'title', 'message', 'author', 'priority',
            'created_at', 'updated_at', 'created_by', 'updated_by'
        ],
        parseRow: (row, headers) => {
            const obj = {};
            headers.forEach((h, idx) => {
                obj[h] = row[idx] !== undefined && row[idx] !== '' ? row[idx] : null;
            });
            return {
                id: obj.id ? String(obj.id) : null,
                school_id: obj.school_id ? Number(obj.school_id) : null,
                title: obj.title || '',
                message: obj.message || '',
                author: obj.author || '',
                priority: obj.priority || 'medium',
                created_at: obj.created_at || new Date().toISOString(),
                updated_at: obj.updated_at || obj.created_at || new Date().toISOString(),
                created_by: obj.created_by || null,
                updated_by: obj.updated_by || null
            };
        },
        toRow: (data, headers) => {
            return headers.map(h => {
                const val = data[h];
                if (val === undefined || val === null) return '';
                return String(val);
            });
        }
    },

    Subjects: {
        tabName: 'Subjects',
        headers: [
            'id', 'school_id', 'name', 'code', 'type',
            'created_at', 'updated_at', 'created_by', 'updated_by'
        ],
        parseRow: (row, headers) => {
            const obj = {};
            headers.forEach((h, idx) => {
                obj[h] = row[idx] !== undefined && row[idx] !== '' ? row[idx] : null;
            });
            return {
                id: obj.id ? String(obj.id) : null,
                school_id: obj.school_id ? Number(obj.school_id) : null,
                name: obj.name || '',
                code: obj.code || (obj.name ? obj.name.slice(0, 4).toUpperCase() : ''),
                type: obj.type || 'Core',
                created_at: obj.created_at || new Date().toISOString(),
                updated_at: obj.updated_at || obj.created_at || new Date().toISOString(),
                created_by: obj.created_by || null,
                updated_by: obj.updated_by || null
            };
        },
        toRow: (data, headers) => {
            return headers.map(h => {
                const val = data[h];
                if (val === undefined || val === null) return '';
                return String(val);
            });
        }
    },

    ClassSubjects: {
        tabName: 'ClassSubjects',
        headers: [
            'id', 'school_id', 'class', 'subject_id', 'subject_name',
            'created_at', 'updated_at', 'created_by', 'updated_by'
        ],
        parseRow: (row, headers) => {
            const obj = {};
            headers.forEach((h, idx) => {
                obj[h] = row[idx] !== undefined && row[idx] !== '' ? row[idx] : null;
            });
            return {
                id: obj.id ? String(obj.id) : null,
                school_id: obj.school_id ? Number(obj.school_id) : null,
                class: obj.class || '',
                subject_id: obj.subject_id ? String(obj.subject_id) : null,
                subject_name: obj.subject_name || '',
                created_at: obj.created_at || new Date().toISOString(),
                updated_at: obj.updated_at || obj.created_at || new Date().toISOString(),
                created_by: obj.created_by || null,
                updated_by: obj.updated_by || null
            };
        },
        toRow: (data, headers) => {
            return headers.map(h => {
                const val = data[h];
                if (val === undefined || val === null) return '';
                return String(val);
            });
        }
    }
};

module.exports = {
    SCHEMAS,
    TABS: Object.keys(SCHEMAS)
};
