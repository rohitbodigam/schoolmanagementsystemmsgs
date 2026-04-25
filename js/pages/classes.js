/**
 * ============================================
 * CLASSES.JS - Class Management Page
 * Class list, class details, student roster
 * ============================================
 */

registerPage('classes', function (tab) {
    if (tab && tab.startsWith('detail-')) {
        const className = tab.replace('detail-', '');
        return renderClassDetail(className);
    }
    return renderClassList();
});

// ---- Class List View ----
function renderClassList() {
    const myClasses = getMyClasses();
    const myStudents = getMyStudents();
    const myTeachers = getMyTeachers();
    const myFees = getMyFees();
    const classData = myClasses.map(cls => {
        const students = myStudents.filter(s => s.class === cls);
        const fees = myFees.filter(f => f.class === cls);
        const attendance = MockData.attendance.records.filter(r => r.class === cls);
        const presentCount = attendance.filter(r => r.present).length;
        const paidCount = fees.filter(f => f.status === 'paid').length;
        const avgAttendance = students.length ? Math.round(students.reduce((s, st) => s + st.attendance, 0) / students.length) : 0;
        const avgMarks = students.length ? Math.round(students.reduce((s, st) => s + st.avgMarks, 0) / students.length) : 0;
        const teachers = myTeachers.filter(t => (t.classes || []).includes(cls));

        return { name: cls, students, fees, attendance, presentCount, paidCount, avgAttendance, avgMarks, teachers };
    });

    return `
    <!-- Class Stats -->
    <div class="stats-grid">
        ${Components.statCard({ title: 'Total Classes', value: myClasses.length, icon: 'journal-bookmark', iconBg: 'var(--primary-light)', iconColor: 'var(--primary)', accentColor: 'var(--primary)' })}
        ${Components.statCard({ title: 'Total Students', value: myStudents.length, icon: 'people', iconBg: 'var(--success-light)', iconColor: 'var(--success)', accentColor: 'var(--success)' })}
        ${Components.statCard({ title: 'Avg Attendance', value: (myStudents.length ? Math.round(myStudents.reduce((s, st) => s + st.attendance, 0) / myStudents.length) : 0) + '%', icon: 'calendar-check', iconBg: 'var(--info-light)', iconColor: 'var(--info)', accentColor: 'var(--info)' })}
        ${Components.statCard({ title: 'Total Teachers', value: myTeachers.length, icon: 'person-workspace', iconBg: 'var(--warning-light)', iconColor: 'var(--warning)', accentColor: 'var(--warning)' })}
    </div>

    <!-- Add Class Button -->
    <div style="display:flex;justify-content:flex-end;margin-bottom:16px">
        <button class="btn btn-primary" onclick="showAddClassModal()">
            <i class="bi bi-plus-lg"></i> Add New Class
        </button>
    </div>

    <!-- Class Cards Grid -->
    <div class="grid-3" style="margin-bottom:24px">
        ${classData.map(cls => `
        <div class="content-card class-card" style="cursor:pointer" onclick="openClassDetail('${cls.name}')">
            <div class="card-body" style="padding:20px">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">
                    <div>
                        <h3 style="font-size:22px;font-weight:800;color:var(--primary)">Class ${cls.name}</h3>
                        <span style="font-size:12px;color:var(--text-muted)">${cls.teachers.length} teacher${cls.teachers.length !== 1 ? 's' : ''} assigned</span>
                    </div>
                    <div style="width:48px;height:48px;border-radius:12px;background:var(--primary-light);display:flex;align-items:center;justify-content:center;font-size:20px;color:var(--primary)">
                        <i class="bi bi-journal-bookmark"></i>
                    </div>
                </div>

                <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px">
                    <div style="padding:10px;background:var(--bg-hover);border-radius:8px;text-align:center">
                        <div style="font-size:20px;font-weight:700;color:var(--text-primary)">${cls.students.length}</div>
                        <div style="font-size:11px;color:var(--text-muted)">Students</div>
                    </div>
                    <div style="padding:10px;background:var(--bg-hover);border-radius:8px;text-align:center">
                        <div style="font-size:20px;font-weight:700;color:var(--text-primary)">${cls.avgMarks}%</div>
                        <div style="font-size:11px;color:var(--text-muted)">Avg Marks</div>
                    </div>
                </div>

                <!-- Attendance bar -->
                <div style="margin-bottom:12px">
                    <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px">
                        <span style="color:var(--text-muted)">Avg Attendance</span>
                        <span style="font-weight:600;color:${cls.avgAttendance >= 90 ? 'var(--success)' : cls.avgAttendance >= 75 ? 'var(--warning)' : 'var(--danger)'}">${cls.avgAttendance}%</span>
                    </div>
                    ${Components.progressBar(cls.avgAttendance, cls.avgAttendance >= 90 ? 'var(--success)' : cls.avgAttendance >= 75 ? 'var(--warning)' : 'var(--danger)')}
                </div>

                <!-- Fee & Today's Attendance -->
                <div style="display:flex;justify-content:space-between;font-size:12px;padding-top:12px;border-top:1px solid var(--border-light)">
                    <span><i class="bi bi-cash-coin" style="color:var(--success)"></i> ${cls.paidCount}/${cls.fees.length} fees paid</span>
                    <span><i class="bi bi-check-circle" style="color:var(--primary)"></i> ${cls.presentCount}/${cls.attendance.length} present</span>
                </div>
            </div>
            <div style="padding:0 20px 16px;text-align:center">
                <button class="btn btn-outline btn-sm" style="width:100%" onclick="event.stopPropagation(); openClassDetail('${cls.name}')">
                    <i class="bi bi-arrow-right"></i> View Details
                </button>
            </div>
        </div>`).join('')}
    </div>`;
}

// ---- Class Detail View ----
function renderClassDetail(className) {
    const students = getMyStudents().filter(s => s.class === className);
    const fees = getMyFees().filter(f => f.class === className);
    const attendance = MockData.attendance.records.filter(r => r.class === className);
    const marks = MockData.marks.filter(m => m.class === className);
    const teachers = getMyTeachers().filter(t => (t.classes || []).includes(className));

    const presentCount = attendance.filter(r => r.present).length;
    const absentCount = attendance.length - presentCount;
    const feePaid = fees.filter(f => f.status === 'paid').length;
    const feePartial = fees.filter(f => f.status === 'partial').length;
    const feeUnpaid = fees.filter(f => f.status === 'unpaid').length;
    const totalFee = fees.reduce((s, f) => s + f.totalFee, 0);
    const collectedFee = fees.reduce((s, f) => s + f.paid, 0);
    const avgAttendance = students.length ? Math.round(students.reduce((s, st) => s + st.attendance, 0) / students.length) : 0;
    const avgMarks = students.length ? Math.round(students.reduce((s, st) => s + st.avgMarks, 0) / students.length) : 0;

    const html = `
    <!-- Back Button & Class Header -->
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:20px">
        <button class="btn btn-outline" onclick="openClassDetail(null)" style="padding:8px 12px">
            <i class="bi bi-arrow-left"></i>
        </button>
        <div>
            <h2 style="font-size:24px;font-weight:800;margin-bottom:2px">Class ${className}</h2>
            <span style="font-size:13px;color:var(--text-muted)">Springfield International Academy • ${students.length} Students</span>
        </div>
    </div>

    <!-- Quick Stats -->
    <div class="stats-grid">
        ${Components.statCard({ title: 'Students', value: students.length, icon: 'people', iconBg: 'var(--primary-light)', iconColor: 'var(--primary)', accentColor: 'var(--primary)' })}
        ${Components.statCard({ title: 'Avg Attendance', value: avgAttendance + '%', icon: 'calendar-check', iconBg: 'var(--success-light)', iconColor: 'var(--success)', accentColor: 'var(--success)' })}
        ${Components.statCard({ title: 'Avg Marks', value: avgMarks + '%', icon: 'clipboard-data', iconBg: 'var(--info-light)', iconColor: 'var(--info)', accentColor: 'var(--info)' })}
        ${Components.statCard({ title: 'Fee Collection', value: Math.round(collectedFee / totalFee * 100) + '%', change: formatCurrency(totalFee - collectedFee) + ' due', changeDir: 'down', icon: 'cash-coin', iconBg: 'var(--warning-light)', iconColor: 'var(--warning)', accentColor: 'var(--warning)' })}
    </div>

    <!-- Tabs -->
    <div class="tabs" style="margin-bottom:0">
        <div class="tab-item active" onclick="switchClassTab('students', this)">
            <i class="bi bi-people"></i>&nbsp; Students (${students.length})
        </div>
        <div class="tab-item" onclick="switchClassTab('attendance', this)">
            <i class="bi bi-calendar-check"></i>&nbsp; Attendance
        </div>
        <div class="tab-item" onclick="switchClassTab('fees', this)">
            <i class="bi bi-cash-coin"></i>&nbsp; Fees
        </div>
        <div class="tab-item" onclick="switchClassTab('subjects', this)">
            <i class="bi bi-book"></i>&nbsp; Subjects
        </div>
        <div class="tab-item" onclick="switchClassTab('teachers', this)">
            <i class="bi bi-person-workspace"></i>&nbsp; Teachers (${teachers.length})
        </div>
    </div>

    <!-- Tab Content -->
    <div id="classTabContent" data-class="${className}">
        ${renderClassStudentsTab(students, attendance, marks)}
    </div>`;

    // Initialize table filters after render
    setTimeout(() => {
        Components.initColumnFilters('classStudentsTable', [
            { type: 'text' },    // Student
            { type: 'none' },    // Adm No
            { type: 'text' },    // DOB
            { type: 'select' },  // Gender
            { type: 'text' },    // Guardian
            { type: 'none' },    // Guardian Phone
            { type: 'none' },    // Attendance
            { type: 'none' },    // Marks
            { type: 'select' },  // Today
        ]);
    }, 200);

    return html;
}

// ---- Students Tab ----
function renderClassStudentsTab(students, attendance, marks) {
    return `
    <div class="content-card" style="border-top:none;border-radius:0 0 var(--radius) var(--radius)">
        <div class="card-header">
            <h3><i class="bi bi-people"></i>&nbsp; Student Roster</h3>
            <span class="filter-result-count" style="font-size:12px;color:var(--text-muted)">Showing ${students.length} of ${students.length}</span>
        </div>
        <div class="card-body" style="padding:0">
            <div class="table-wrapper">
                <table class="data-table" id="classStudentsTable">
                    <thead>
                        <tr>
                            <th>Student</th>
                            <th>Adm No</th>
                            <th>DOB</th>
                            <th>Gender</th>
                            <th>Guardian</th>
                            <th>Guardian Phone</th>
                            <th>Attendance</th>
                            <th>Marks</th>
                            <th>Today</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${students.map(s => {
        const att = attendance.find(a => a.studentId === s.id);
        const mark = marks.find(m => m.studentId === s.id);
        return `
                        <tr>
                            <td>
                                ${Components.userCell(s.name, s.email)}
                            </td>
                            <td><span style="font-family:monospace;font-size:12px;color:var(--text-muted)">${s.admissionNo}</span></td>
                            <td style="font-size:12.5px">${s.dob}</td>
                            <td>${Components.badge(s.gender, s.gender === 'Female' ? 'info' : 'primary')}</td>
                            <td>
                                <div style="font-size:13px;font-weight:500">${s.guardian}</div>
                                <div style="font-size:11px;color:var(--text-muted)">${s.address}</div>
                            </td>
                            <td style="font-size:13px">${s.guardianPhone}</td>
                            <td>
                                <div style="display:flex;align-items:center;gap:6px">
                                    <span style="font-weight:600;min-width:32px;color:${s.attendance >= 90 ? 'var(--success)' : s.attendance >= 75 ? 'var(--warning)' : 'var(--danger)'}">${s.attendance}%</span>
                                    ${Components.progressBar(s.attendance, s.attendance >= 90 ? 'var(--success)' : s.attendance >= 75 ? 'var(--warning)' : 'var(--danger)')}
                                </div>
                            </td>
                            <td>
                                <span style="font-weight:600;color:${(mark ? mark.percentage : s.avgMarks) >= 80 ? 'var(--success)' : (mark ? mark.percentage : s.avgMarks) >= 60 ? 'var(--warning)' : 'var(--danger)'}">${mark ? mark.percentage + '%' : s.avgMarks + '%'}</span>
                            </td>
                            <td>${att ? Components.statusBadge(att.present ? 'present' : 'absent') : '-'}</td>
                        </tr>`;
    }).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    </div>`;
}

// ---- Attendance Tab ----
function renderClassAttendanceTab(className) {
    const attendance = MockData.attendance.records.filter(r => r.class === className);
    const students = getMyStudents().filter(s => s.class === className);
    const presentCount = attendance.filter(r => r.present).length;
    const absentCount = attendance.length - presentCount;
    const pct = attendance.length ? Math.round((presentCount / attendance.length) * 100) : 0;

    return `
    <div class="content-card" style="border-top:none;border-radius:0 0 var(--radius) var(--radius)">
        <div class="card-body">
            <!-- Summary Cards -->
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:20px">
                <div style="padding:16px;background:var(--success-light);border-radius:10px;text-align:center">
                    <div style="font-size:28px;font-weight:800;color:var(--success)">${presentCount}</div>
                    <div style="font-size:12px;font-weight:600;color:var(--success)">Present Today</div>
                </div>
                <div style="padding:16px;background:var(--danger-light);border-radius:10px;text-align:center">
                    <div style="font-size:28px;font-weight:800;color:var(--danger)">${absentCount}</div>
                    <div style="font-size:12px;font-weight:600;color:var(--danger)">Absent Today</div>
                </div>
                <div style="padding:16px;background:var(--primary-light);border-radius:10px;text-align:center">
                    <div style="font-size:28px;font-weight:800;color:var(--primary)">${pct}%</div>
                    <div style="font-size:12px;font-weight:600;color:var(--primary)">Attendance Rate</div>
                </div>
            </div>

            <!-- Student Attendance List -->
            <h4 style="font-size:14px;font-weight:700;margin-bottom:12px">Today's Attendance</h4>
            <div class="attendance-grid">
                ${attendance.map(r => `
                <div class="attendance-student ${r.present ? 'present' : 'absent'}">
                    <div>
                        <div class="student-name">${r.name}</div>
                        <div style="font-size:11px;color:var(--text-muted)">${r.class}</div>
                    </div>
                    <span class="badge badge-${r.present ? 'success' : 'danger'}" style="font-size:11px">
                        <span class="badge-dot"></span> ${r.present ? 'Present' : 'Absent'}
                    </span>
                </div>`).join('')}
            </div>

            <!-- Overall Attendance Table -->
            <h4 style="font-size:14px;font-weight:700;margin:20px 0 12px">Overall Attendance</h4>
            <table class="data-table">
                <thead><tr><th>Student</th><th>Overall %</th><th>Status</th></tr></thead>
                <tbody>
                    ${students.map(s => `
                    <tr>
                        <td>${Components.userCell(s.name, `Roll: ${s.roll}`)}</td>
                        <td>
                            <div style="display:flex;align-items:center;gap:6px">
                                <span style="font-weight:600;min-width:36px">${s.attendance}%</span>
                                ${Components.progressBar(s.attendance, s.attendance >= 90 ? 'var(--success)' : s.attendance >= 75 ? 'var(--warning)' : 'var(--danger)')}
                            </div>
                        </td>
                        <td>${s.attendance >= 90 ? Components.badge('Excellent', 'success') : s.attendance >= 75 ? Components.badge('Good', 'warning') : Components.badge('Low', 'danger')}</td>
                    </tr>`).join('')}
                </tbody>
            </table>
        </div>
    </div>`;
}

// ---- Fees Tab ----
function renderClassFeesTab(className) {
    const fees = getMyFees().filter(f => f.class === className);
    const totalFee = fees.reduce((s, f) => s + f.totalFee, 0);
    const collected = fees.reduce((s, f) => s + f.paid, 0);
    const pending = totalFee - collected;
    const paidCount = fees.filter(f => f.status === 'paid').length;
    const partialCount = fees.filter(f => f.status === 'partial').length;
    const unpaidCount = fees.filter(f => f.status === 'unpaid').length;

    return `
    <div class="content-card" style="border-top:none;border-radius:0 0 var(--radius) var(--radius)">
        <div class="card-body">
            <!-- Fee Summary -->
            <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:20px">
                <div style="padding:14px;background:var(--primary-light);border-radius:10px;text-align:center">
                    <div style="font-size:18px;font-weight:800;color:var(--primary)">${formatCurrency(totalFee)}</div>
                    <div style="font-size:11px;font-weight:600;color:var(--primary)">Total Fees</div>
                </div>
                <div style="padding:14px;background:var(--success-light);border-radius:10px;text-align:center">
                    <div style="font-size:18px;font-weight:800;color:var(--success)">${formatCurrency(collected)}</div>
                    <div style="font-size:11px;font-weight:600;color:var(--success)">Collected</div>
                </div>
                <div style="padding:14px;background:var(--danger-light);border-radius:10px;text-align:center">
                    <div style="font-size:18px;font-weight:800;color:var(--danger)">${formatCurrency(pending)}</div>
                    <div style="font-size:11px;font-weight:600;color:var(--danger)">Pending</div>
                </div>
                <div style="padding:14px;background:var(--warning-light);border-radius:10px;text-align:center">
                    <div style="font-size:18px;font-weight:800;color:var(--warning)">${Math.round(collected / totalFee * 100)}%</div>
                    <div style="font-size:11px;font-weight:600;color:var(--warning)">Collection Rate</div>
                </div>
            </div>

            <!-- Fee Breakdown -->
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
                <div style="display:flex;gap:12px;">
                    <span class="badge badge-success" style="font-size:12px;padding:6px 14px"><i class="bi bi-check-circle"></i>&nbsp; ${paidCount} Paid</span>
                    <span class="badge badge-warning" style="font-size:12px;padding:6px 14px"><i class="bi bi-exclamation-circle"></i>&nbsp; ${partialCount} Partial</span>
                    <span class="badge badge-danger" style="font-size:12px;padding:6px 14px"><i class="bi bi-x-circle"></i>&nbsp; ${unpaidCount} Unpaid</span>
                </div>
                <button class="btn btn-outline btn-sm" onclick="showEditClassFeesModal('${className}')">
                    <i class="bi bi-gear"></i> Configure Class Fees
                </button>
            </div>

            <!-- Fee Table -->
            <table class="data-table">
                <thead><tr><th>Student</th><th>Total Fee</th><th>Paid</th><th>Due</th><th>Status</th><th>Last Payment</th></tr></thead>
                <tbody>
                    ${fees.map(f => `
                    <tr>
                        <td>${Components.userCell(f.studentName, `ID: ${f.studentId}`)}</td>
                        <td>
                            <strong>${formatCurrency(f.totalFee)}</strong>
                            ${f.breakdown && f.breakdown.discount > 0 ? `<div style="font-size:10px;color:var(--success);margin-top:2px"><i class="bi bi-tag-fill"></i> -${formatCurrency(f.breakdown.discount)} Discount</div>` : ''}
                        </td>
                        <td style="color:var(--success)">${formatCurrency(f.paid)}</td>
                        <td style="color:${f.due > 0 ? 'var(--danger)' : 'var(--success)'}"><strong>${formatCurrency(f.due)}</strong></td>
                        <td>${Components.statusBadge(f.status)}</td>
                        <td>${f.date}</td>
                    </tr>`).join('')}
                </tbody>
            </table>
        </div>
    </div>`;
}

// ---- Teachers Tab ----
function renderClassTeachersTab(className) {
    const teachers = getMyTeachers().filter(t => (t.classes || []).includes(className));

    return `
    <div class="content-card" style="border-top:none;border-radius:0 0 var(--radius) var(--radius)">
        <div class="card-body">
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px">
                ${teachers.map(t => `
                <div style="padding:16px;background:var(--bg-hover);border-radius:10px;border:1px solid var(--border-light)">
                    <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px">
                        ${Components.userCell(t.name, t.subject)}
                    </div>
                    <div style="font-size:12px;color:var(--text-muted);display:grid;gap:6px">
                        <div><i class="bi bi-envelope"></i>&nbsp; ${t.email}</div>
                        <div><i class="bi bi-telephone"></i>&nbsp; ${t.phone}</div>
                        <div><i class="bi bi-award"></i>&nbsp; ${t.qualification}</div>
                        <div><i class="bi bi-clock-history"></i>&nbsp; ${t.experience} exp</div>
                    </div>
                    <div style="margin-top:8px">${Components.statusBadge(t.status)}</div>
                </div>`).join('')}
            </div>
            ${teachers.length === 0 ? '<p style="text-align:center;color:var(--text-muted);padding:20px">No teachers assigned to this class.</p>' : ''}
        </div>
    </div>`;
}

// ---- Subjects Tab ----
function renderClassSubjectsTab(className) {
    const subjects = MockData.classSubjects[className] || [];

    return `
    <div class="content-card" style="border-top:none;border-radius:0 0 var(--radius) var(--radius)">
        <div class="card-body">
            <h4 style="font-size:14px;font-weight:700;margin-bottom:12px">Curriculum for Class ${className}</h4>
            <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(200px, 1fr));gap:12px">
                ${subjects.map(s => `
                <div style="padding:15px;background:var(--bg-hover);border-radius:10px;border:1px solid var(--border-light);display:flex;align-items:center;gap:12px">
                    <div style="width:36px;height:36px;border-radius:50%;background:var(--primary-light);color:var(--primary);display:flex;align-items:center;justify-content:center;font-size:16px">
                        <i class="bi bi-book"></i>
                    </div>
                    <span style="font-weight:600;font-size:14px">${s}</span>
                </div>`).join('')}
            </div>
            ${subjects.length === 0 ? '<p style="text-align:center;color:var(--text-muted);padding:20px">No subjects assigned to this class.</p>' : ''}
        </div>
    </div>`;
}

// ---- Tab Switching ----
function switchClassTab(tab, el) {
    // Update active tab
    document.querySelectorAll('.tab-item').forEach(t => t.classList.remove('active'));
    el.classList.add('active');

    // Get current class from data attribute
    const container = document.getElementById('classTabContent');
    if (!container) return;
    const className = container.dataset.class;

    if (tab === 'students') {
        const students = getMyStudents().filter(s => s.class === className);
        const attendance = MockData.attendance.records.filter(r => r.class === className);
        const marks = MockData.marks.filter(m => m.class === className);
        container.innerHTML = renderClassStudentsTab(students, attendance, marks);
        setTimeout(() => {
            Components.initColumnFilters('classStudentsTable', [
                { type: 'text' }, { type: 'none' }, { type: 'text' }, { type: 'select' },
                { type: 'text' }, { type: 'none' }, { type: 'none' }, { type: 'none' }, { type: 'select' },
            ]);
        }, 100);
    } else if (tab === 'attendance') {
        container.innerHTML = renderClassAttendanceTab(className);
    } else if (tab === 'fees') {
        container.innerHTML = renderClassFeesTab(className);
    } else if (tab === 'subjects') {
        container.innerHTML = renderClassSubjectsTab(className);
    } else if (tab === 'teachers') {
        container.innerHTML = renderClassTeachersTab(className);
    }
}

// ---- Navigate to class detail ----
function openClassDetail(className) {
    if (className) {
        const contentArea = document.getElementById('contentArea');
        contentArea.innerHTML = renderClassDetail(className);
    } else {
        navigateTo('classes');
    }
}

// ---- Edit Class Fees ----
function showEditClassFeesModal(className) {
    if (!MockData.classFees) MockData.classFees = {};
    const defaultFees = { academic: 40000, books: 3000, uniform: 1500, sports: 500 };
    const currentFees = MockData.classFees[className] || defaultFees;

    const body = `
        <div style="background:var(--bg-hover);padding:12px;border-radius:10px;margin-bottom:16px">
            Configure fee structure for newly added students in <strong>Class ${className}</strong>.
            <br><small style="color:var(--text-muted)">Does not affect existing students.</small>
        </div>
        ${Components.formField('Academic Fee (₹)', `<input class="form-input-custom" id="editClassFeeAcademic" type="number" value="${currentFees.academic}">`)}
        ${Components.formField('Books & Stationery (₹)', `<input class="form-input-custom" id="editClassFeeBooks" type="number" value="${currentFees.books}">`)}
        ${Components.formField('Uniform Fee (₹)', `<input class="form-input-custom" id="editClassFeeUniform" type="number" value="${currentFees.uniform}">`)}
        ${Components.formField('Sports/Other Fee (₹)', `<input class="form-input-custom" id="editClassFeeSports" type="number" value="${currentFees.sports}">`)}
    `;
    Components.showModal('Configure Class Fees', body, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveClassFees('${className}')"><i class="bi bi-check-lg"></i> Save Fees</button>
    `);
}

function saveClassFees(className) {
    if (!MockData.classFees) MockData.classFees = {};
    const academic = parseInt(document.getElementById('editClassFeeAcademic').value) || 0;
    const books = parseInt(document.getElementById('editClassFeeBooks').value) || 0;
    const uniform = parseInt(document.getElementById('editClassFeeUniform').value) || 0;
    const sports = parseInt(document.getElementById('editClassFeeSports').value) || 0;

    MockData.classFees[className] = { academic, books, uniform, sports };
    if (typeof persistMockData === 'function') persistMockData();
    closeModal();
    
    // Optional refresh if fee tab is open
    const contentArea = document.getElementById('contentArea');
    if (contentArea) openClassDetail(className);
}

// ---- Add New Class ----
function showAddClassModal() {
    const body = `
        ${Components.formField('Class Name', '<input class="form-input-custom" id="newClassName" placeholder="e.g. 7-A or 11-Science">')}
        ${Components.formField('Grade / Standard', '<input class="form-input-custom" id="newClassGrade" placeholder="e.g. 7, 8, 9, 10, 11">')}
        ${Components.formField('Section', '<input class="form-input-custom" id="newClassSection" placeholder="e.g. A, B, C">')}
        ${Components.formField('Class Teacher', `<select class="form-input-custom" id="newClassTeacher">
            <option value="">-- Select Teacher --</option>
            ${getMyTeachers().map(t => `<option value="${t.name}">${t.name} (${t.subject})</option>`).join('')}
        </select>`)}
        ${Components.formField('Room Number', '<input class="form-input-custom" id="newClassRoom" placeholder="e.g. Room 105">')}
        ${Components.formField('Max Strength', '<input class="form-input-custom" id="newClassStrength" type="number" placeholder="e.g. 40" value="40">')}
    `;
    Components.showModal('Add New Class', body, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveNewClass()"><i class="bi bi-plus-lg"></i> Create Class</button>
    `);
}

function saveNewClass() {
    const nameInput = document.getElementById('newClassName');
    const grade = document.getElementById('newClassGrade')?.value.trim();
    const section = document.getElementById('newClassSection')?.value.trim();
    const teacher = document.getElementById('newClassTeacher')?.value;

    // Determine class name: use custom name if given, else build from grade + section
    let className = nameInput?.value.trim();
    if (!className && grade && section) className = `${grade}-${section}`;
    if (!className && grade) className = grade;

    if (!className) {
        nameInput.style.borderColor = 'var(--danger)';
        nameInput.placeholder = 'Class name is required!';
        return;
    }

    // Check for duplicates (school-scoped)
    const myClasses = getMyClasses();
    if (myClasses.includes(className)) {
        nameInput.style.borderColor = 'var(--warning)';
        nameInput.value = '';
        nameInput.placeholder = `"${className}" already exists!`;
        return;
    }

    // Save to the school-specific class list
    
    if (!MockData.schoolClasses[schoolId]) MockData.schoolClasses[schoolId] = [];
    MockData.schoolClasses[schoolId].push(className);
    MockData.schoolClasses[schoolId].sort((a, b) => {
        const [ag, as_] = a.split('-');
        const [bg, bs] = b.split('-');
        return (+ag - +bg) || (as_ || '').localeCompare(bs || '');
    });

    // Also keep legacy flat list in sync
    if (!MockData.classes.includes(className)) {
        MockData.classes.push(className);
    }

    // Assign class to selected teacher
    if (teacher) {
        const t = getMyTeachers().find(t => t.name === teacher);
        if (t) {
            if (!t.classes) t.classes = [];
            if (!t.classes.includes(className)) t.classes.push(className);
        }
    }

    // Persist changes
    if (typeof persistMockData === 'function') persistMockData();

    closeModal();

    // Re-render immediately so the new class card appears right away
    const contentArea = document.getElementById('contentArea');
    if (contentArea) contentArea.innerHTML = renderClassList();
}

