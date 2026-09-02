/**
 * ============================================
/**
 * ============================================
 * SCHOOL-ADMIN.JS - School Admin Dashboard
 * Students, teachers, classes, announcements
 * ============================================
 */

registerPage('schooladmin-dashboard', async function (tab) {
    if (tab === 'students') return await renderStudentManagement();
    if (tab === 'teachers') return await renderTeacherManagement();
    if (tab === 'classes') return await renderClassManagement();
    if (tab === 'subjects') return await renderSubjectManagement();
    if (tab === 'announcements') return await renderAnnouncementsPage();
    if (tab === 'accounts') return await renderSchoolUserAccountsPage();
    if (tab === 'promotions') return await renderPromotionsPage();
    if (tab === 'calendar' || tab === 'events') return await renderCalendarEventsPage();
    if (tab === 'academic-years') return await renderAcademicYearsPage();
    return await renderSchoolAdminDashboard();
});

// Cached data for the current session page (cleared on logout)
let _saStudents = null;
let _saFees = null;
let _saTeachers = null;
let _saClasses = [];

async function _loadSchoolAdminData() {
    const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
    const schoolId = user.schoolId;
    try {
        const [studRes, feeRes, teachRes] = await Promise.all([
            API.students.getBySchool(schoolId),
            API.fees.getBySchool(schoolId),
            API.teachers.getBySchool(schoolId)
        ]);
        _saStudents = (studRes && studRes.data) ? studRes.data : [];
        _saFees     = (feeRes  && feeRes.data)  ? feeRes.data  : [];
        _saTeachers = (teachRes && teachRes.data) ? teachRes.data : [];
        _saClasses  = [...new Set(_saStudents.map(s => s.class).filter(Boolean))].sort();

        window._saStudents = _saStudents;
        window._saFees     = _saFees;
        window._saTeachers = _saTeachers;
        window._saClasses  = _saClasses;

        // Store only non-sensitive class list in the user object for UI dropdowns.
        const sesn = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
        sesn.classes = _saClasses;
        localStorage.setItem('schoolsync_user', JSON.stringify(sesn));

    } catch(e) {
        console.error('[SchoolAdmin] Data load error:', e);
        _saStudents = [];
        _saFees = [];
        _saTeachers = [];
    }
}

async function renderSchoolAdminDashboard() {
    await _loadSchoolAdminData();
    const myFees     = _saFees     || [];
    const myStudents = _saStudents || [];
    const totalFees  = myFees.reduce((sum, f) => sum + (Number(f.total_fee) || 0), 0);
    const paidFees   = myFees.reduce((sum, f) => sum + (Number(f.paid) || 0), 0);
    const dueFees    = totalFees - paidFees;
    const todayDate  = new Date().toISOString().split('T')[0];
    const defaultersCount = myFees.filter(f => Number(f.due) > 0).length;

    // Attendance: fetch today's records
    let presentToday = 0, totalToday = myStudents.length;
    try {
        const attRes = await API.attendance.getByDate(todayDate);
        const attRecords = (attRes && attRes.data) ? attRes.data : [];
        presentToday = attRecords.filter(r => r.present).length;
        if (attRecords.length > 0) totalToday = attRecords.length;
    } catch(e) {}
    const attendancePct = totalToday > 0 ? Math.round((presentToday / totalToday) * 100) : 0;

    // Fetch real announcements
    let announcementsList = [];
    try {
        const annRes = await API.announcements.getAll();
        announcementsList = annRes && annRes.data ? annRes.data : (Array.isArray(annRes) ? annRes : []);
    } catch(e) {}

    // Generate dynamic activity items from real students, fees, announcements
    const activities = [];
    myStudents.slice(0, 3).forEach(s => {
        activities.push({
            icon: 'person-plus', bg: 'var(--success-light)', color: 'var(--success)',
            title: 'Student Registered', text: `${s.name} enrolled in Class ${s.class || 'N/A'}`, time: 'Recently'
        });
    });
    myFees.filter(f => Number(f.paid) > 0).slice(0, 2).forEach(f => {
        activities.push({
            icon: 'cash-coin', bg: 'var(--primary-light)', color: 'var(--primary)',
            title: 'Fee Payment Received', text: `₹${Number(f.paid).toLocaleString('en-IN')} from ${f.studentName || f.student_name || 'Student'}`, time: 'Recently'
        });
    });
    announcementsList.slice(0, 2).forEach(a => {
        activities.push({
            icon: 'megaphone', bg: 'var(--info-light)', color: 'var(--info)',
            title: a.title, text: a.message ? (a.message.slice(0, 60) + '...') : 'Announcement published', time: a.date || 'Today'
        });
    });


    const html = `
    <!-- Stats -->
    <div class="stats-grid">
        ${Components.statCard({ title: 'Total Students', value: myStudents.length, change: `${myStudents.filter(s=>s.status==='active').length} active`, icon: 'people-fill', iconBg: 'var(--primary-light)', iconColor: 'var(--primary)', accentColor: 'var(--primary)' })}
        ${Components.statCard({ title: 'Today\'s Attendance', value: attendancePct + '%', change: `${presentToday}/${totalToday} present`, icon: 'calendar-check', iconBg: 'var(--warning-light)', iconColor: 'var(--warning)', accentColor: 'var(--warning)' })}
        ${Components.statCard({ title: 'Fees Collected', value: formatCurrency(paidFees), change: `${formatCurrency(dueFees)} due`, changeDir: 'down', icon: 'cash-coin', iconBg: 'var(--success-light)', iconColor: 'var(--success)', accentColor: 'var(--success)' })}
        ${Components.statCard({ title: 'Defaulters', value: defaultersCount, change: 'Past due date', changeDir: 'down', icon: 'exclamation-triangle', iconBg: 'var(--danger-light)', iconColor: 'var(--danger)', accentColor: 'var(--danger)' })}
    </div>

    <div class="grid-2" style="margin-bottom:24px">
        <!-- Attendance Chart -->
        <div class="content-card">
            <div class="card-header">
                <h3>Attendance Overview</h3>
            </div>
            <div class="card-body">
                <div class="chart-container">
                    <canvas id="attendanceTrendChart"></canvas>
                </div>
            </div>
        </div>

        <!-- Fee Collection Chart -->
        <div class="content-card">
            <div class="card-header">
                <h3>Fee Collection Overview</h3>
            </div>
            <div class="card-body">
                <div class="chart-container">
                    <canvas id="feeOverviewChart"></canvas>
                </div>
            </div>
        </div>
    </div>

    <div class="grid-2" style="margin-bottom:24px">
        <!-- Recent Activity -->
        <div class="content-card">
            <div class="card-header"><h3>Recent Activity</h3></div>
            <div class="card-body">
                ${activities.length === 0 ? '<p style="color:var(--text-muted);font-size:13px;padding:12px 0">No recent activity recorded.</p>' :
                `<ul class="activity-list">
                    ${activities.slice(0, 5).map(act => `
                    <li class="activity-item">
                        <div class="activity-icon" style="background:${act.bg};color:${act.color}"><i class="bi bi-${act.icon}"></i></div>
                        <div class="activity-content"><h4>${act.title}</h4><p>${act.text}</p></div>
                        <span class="activity-time">${act.time}</span>
                    </li>`).join('')}
                </ul>`}
            </div>
        </div>

        <!-- Announcements -->
        <div class="content-card">
            <div class="card-header">
                <h3>Announcements (${announcementsList.length})</h3>
                <button class="btn btn-primary btn-sm" onclick="showAnnouncementModal()">
                    <i class="bi bi-plus-lg"></i> New
                </button>
            </div>
            <div class="card-body">
                ${announcementsList.length === 0 ? '<p style="color:var(--text-muted);font-size:13px;padding:12px 0">No announcements found.</p>' :
                `<div style="display:flex;flex-direction:column;gap:10px">
                    ${announcementsList.slice(0, 4).map(a => `
                    <div style="padding:10px;background:var(--bg-hover);border-radius:8px;border-left:3px solid var(--primary)">
                        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
                            <strong style="font-size:13px">${a.title}</strong>
                            <span class="badge badge-${a.priority === 'high' ? 'danger' : 'info'}">${a.priority || 'medium'}</span>
                        </div>
                        <p style="font-size:12px;color:var(--text-muted);margin:0">${a.message || ''}</p>
                    </div>`).join('')}
                </div>`}
            </div>
        </div>
    </div>`;

    setTimeout(() => initSchoolAdminCharts(myFees, attendancePct), 50);
    return html;
}

function initSchoolAdminCharts(fees, currentAttPct = 85) {
    const feeList = fees || [];
    // Compute attendance chart data based on current overall attendance
    const base = Math.max(50, Math.min(95, currentAttPct));
    const trendData = Array.from({ length: 7 }, (_, i) => Math.min(100, Math.max(60, base + (i % 2 === 0 ? i : -i))));

    Components.createChart('attendanceTrendChart', {
        type: 'line',
        data: {
            labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Today'],
            datasets: [{
                label: 'Attendance %',
                data: trendData,
                borderColor: '#6366F1',
                backgroundColor: 'rgba(99, 102, 241, 0.08)',
                borderWidth: 2,
                fill: true,
                tension: 0.4,
                pointRadius: 3
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: { min: 50, max: 100 },
                x: { title: { display: true, text: 'Day' } }
            }
        }
    });

    const paidCount   = feeList.filter(f => f.status === 'paid').length;
    const partialCount= feeList.filter(f => f.status === 'partial').length;
    const unpaidCount = feeList.filter(f => f.status === 'unpaid').length;

    Components.createChart('feeOverviewChart', {
        type: 'doughnut',
        data: {
            labels: ['Paid', 'Partial', 'Unpaid'],
            datasets: [{
                data: [paidCount, partialCount, unpaidCount],
                backgroundColor: ['#10B981', '#F59E0B', '#EF4444'],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { position: 'bottom' } }
        }
    });
}

async function renderStudentManagement() {
    if (!_saStudents) await _loadSchoolAdminData();
    const students = _saStudents || [];
    const classes = _saClasses.length ? _saClasses : [...new Set(students.map(s => s.class).filter(Boolean))].sort();
    return `
    <div class="content-card">
        <div class="card-header" style="flex-wrap:wrap;gap:12px">
            <h3>All Students (${students.length})</h3>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
                <div style="position:relative">
                    <i class="bi bi-search" style="position:absolute;left:10px;top:50%;transform:translateY(-50%);color:var(--text-muted)"></i>
                    <input type="text" class="form-input-custom" placeholder="Search student name, phone..." style="padding-left:32px;width:220px;height:36px;font-size:13px" onkeyup="filterStudentsTable(this.value)">
                </div>
                <select class="filter-select" style="height:36px" onchange="filterStudentsByClass(this.value)">
                    <option value="">All Classes</option>
                    ${classes.map(c => `<option value="${c}">${c}</option>`).join('')}
                </select>
                <button class="btn btn-primary btn-sm" onclick="showAddStudentModal()">
                    <i class="bi bi-plus-lg"></i> Add Student
                </button>
                <button class="btn btn-outline btn-sm" onclick="showArchivedStudentsModal()" title="View and restore archived students">
                    <i class="bi bi-archive"></i> Archived
                </button>
            </div>
        </div>
        <div class="card-body" style="padding:0">
            <div class="table-wrapper">
                <table class="data-table" id="studentsTable">
                    <thead>
                        <tr><th>Student</th><th>Class</th><th>Roll</th><th>Guardian</th><th>Attendance</th><th>Avg. Marks</th><th>Status</th><th>Actions</th></tr>
                    </thead>
                    <tbody>
                        ${students.length === 0 ? `<tr><td colspan="8" style="text-align:center;padding:32px;color:var(--text-muted)">No students found. Add students to get started.</td></tr>` :
                        students.map(s => `
                        <tr data-class="${s.class || ''}" data-search="${(s.name + ' ' + (s.phone || '') + ' ' + (s.guardian || '')).toLowerCase()}">
                            <td>${Components.userCell(s.name, s.email, s.avatar)}</td>
                            <td><span class="badge badge-primary">${s.class || '-'}</span></td>
                            <td>${s.roll || '-'}</td>
                            <td>${s.guardian || '-'}</td>
                            <td>
                                <div style="display:flex;align-items:center;gap:8px">
                                    <span>${s.attendance || s.attendance_pct || 0}%</span>
                                    ${Components.progressBar(s.attendance || s.attendance_pct || 0, (s.attendance || s.attendance_pct || 0) >= 90 ? 'var(--success)' : (s.attendance || s.attendance_pct || 0) >= 75 ? 'var(--warning)' : 'var(--danger)')}
                                </div>
                            </td>
                            <td><strong>${s.avgMarks || s.avg_marks || 0}%</strong></td>
                            <td>${Components.statusBadge(s.status)}</td>
                            <td>
                                ${Components.actionButtons([
                                    { icon: 'eye', onclick: `viewStudentProfile(${s.id})`, title: 'View Profile' },
                                    { icon: 'pencil', onclick: `editStudent(${s.id})`, title: 'Edit Details' },
                                    { icon: 'key-fill', onclick: `resetStudentPassword(${s.id})`, title: 'Reset Login Password' },
                                    { icon: 'arrow-left-right', onclick: `transferStudent(${s.id})`, title: 'Transfer Class' },
                                    { icon: 'archive-fill', onclick: `deleteStudent(${s.id})`, title: 'Archive Student' }
                                ])}
                            </td>
                        </tr>`).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    </div>`;
}

function filterStudentsTable(val) {
    const q = (val || '').toLowerCase().trim();
    const rows = document.querySelectorAll('#studentsTable tbody tr[data-search]');
    rows.forEach(r => {
        const text = r.getAttribute('data-search') || '';
        r.style.display = (!q || text.includes(q)) ? '' : 'none';
    });
}

async function resetStudentPassword(id) {
    const students = getMyStudents();
    const s = students.find(st => st.id == id);
    if (!s) return;

    if (!confirm(`Reset login password for student "${s.name}"?`)) return;

    try {
        const res = await API.students.resetPassword(id);
        if (res && res.error) {
            alert('Error: ' + res.error);
            return;
        }
        const creds = res.credentials || {};
        Components.showModal('Password Reset Success', `
            <div style="text-align:center;padding:8px">
                <i class="bi bi-shield-check" style="font-size:40px;color:var(--success)"></i>
                <h3 style="margin-top:8px">${s.name}</h3>
                <p style="color:var(--text-muted);font-size:13px">New Temporary Login Credentials</p>
            </div>
            <div style="background:var(--bg-hover);border-radius:8px;padding:12px;margin-top:8px">
                <div style="font-size:12px;color:var(--text-muted)">Username (Mobile): <strong>${creds.username}</strong></div>
                <div style="font-size:14px;color:var(--primary);font-weight:700;margin-top:4px">Temp Password: ${creds.tempPassword}</div>
            </div>
        `, '<button class="btn btn-primary" onclick="closeModal()">Done</button>');
    } catch(e) {
        alert('Failed to reset password.');
    }
}

async function renderTeacherManagement() {
    if (!_saTeachers) await _loadSchoolAdminData();
    const teachers = _saTeachers || [];
    return `
    <div class="content-card">
        <div class="card-header" style="flex-wrap:wrap;gap:12px">
            <h3>All Staff / Teachers (${teachers.length})</h3>
            <div style="display:flex;gap:8px;align-items:center">
                <div style="position:relative">
                    <i class="bi bi-search" style="position:absolute;left:10px;top:50%;transform:translateY(-50%);color:var(--text-muted)"></i>
                    <input type="text" class="form-input-custom" placeholder="Search staff name, dept..." style="padding-left:32px;width:220px;height:36px;font-size:13px" onkeyup="filterTeachersTable(this.value)">
                </div>
                <button class="btn btn-primary btn-sm" onclick="showAddTeacherModal()">
                    <i class="bi bi-plus-lg"></i> Add Staff
                </button>
            </div>
        </div>
        <div class="card-body" style="padding:0">
            <div class="table-wrapper">
                <table class="data-table" id="teachersTable">
                    <thead>
                        <tr><th>Staff Name</th><th>Type</th><th>Dept / Subject</th><th>Classes</th><th>Experience</th><th>Status</th><th>Actions</th></tr>
                    </thead>
                    <tbody>
                        ${teachers.length === 0 ? `<tr><td colspan="7" style="text-align:center;padding:32px;color:var(--text-muted)">No teachers found. Add teachers to get started.</td></tr>` :
                        teachers.map(t => `
                        <tr data-search="${(t.name + ' ' + (t.department || '') + ' ' + (t.email || '')).toLowerCase()}">
                            <td>${Components.userCell(t.name, t.email, t.avatar)}</td>
                            <td>${Components.badge(t.staff_type === 'teaching' ? 'Teaching' : 'Non-Teaching', t.staff_type === 'teaching' ? 'primary' : 'warning')}</td>
                            <td><span class="badge badge-info">${t.department || t.subject || '-'}</span></td>
                            <td>${(t.classes || []).length === 0 ? '<span style="color:var(--text-muted)">-</span>' : (t.classes || []).map(c => `<span class="badge badge-primary" style="margin-right:4px">${c}</span>`).join('')}</td>
                            <td>${t.experience || '-'}</td>
                            <td>${Components.statusBadge(t.status)}</td>
                            <td>
                                ${Components.actionButtons([
                                    { icon: 'key-fill', onclick: `resetTeacherPassword(${t.id})`, title: 'Reset Password' },
                                    { icon: 'archive-fill', onclick: `archiveTeacher(${t.id})`, title: 'Archive Staff' }
                                ])}
                            </td>
                        </tr>`).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    </div>`;
}

function filterTeachersTable(val) {
    const q = (val || '').toLowerCase().trim();
    const rows = document.querySelectorAll('#teachersTable tbody tr[data-search]');
    rows.forEach(r => {
        const text = r.getAttribute('data-search') || '';
        r.style.display = (!q || text.includes(q)) ? '' : 'none';
    });
}

async function resetTeacherPassword(id) {
    if (!confirm('Reset password for this staff member?')) return;
    try {
        const res = await API.teachers.resetPassword(id);
        if (res && res.error) {
            alert('Error: ' + res.error);
            return;
        }
        const creds = res.credentials || {};
        Components.showModal('Password Reset Success', `
            <div style="text-align:center;padding:8px">
                <i class="bi bi-shield-check" style="font-size:40px;color:var(--success)"></i>
                <h3 style="margin-top:8px">Staff Password Reset</h3>
            </div>
            <div style="background:var(--bg-hover);border-radius:8px;padding:12px;margin-top:8px">
                <div style="font-size:12px;color:var(--text-muted)">Username: <strong>${creds.username}</strong></div>
                <div style="font-size:14px;color:var(--primary);font-weight:700;margin-top:4px">Temp Password: ${creds.tempPassword}</div>
            </div>
        `, '<button class="btn btn-primary" onclick="closeModal()">Done</button>');
    } catch(e) {
        alert('Failed to reset staff password.');
    }
}

async function archiveTeacher(id) {
    if (!confirm('Archive this staff member? Their account will be blocked.')) return;
    try {
        await API.teachers.delete(id);
        _saTeachers = null;
        const contentArea = document.getElementById('contentArea');
        if (contentArea) contentArea.innerHTML = await renderTeacherManagement();
        Components.showNotification('Staff member archived.', 'info');
    } catch(e) {
        alert('Failed to archive staff.');
    }
}

function renderClassManagement() {
    const myClasses = getMyClasses();
    const myStudents = getMyStudents();
    return `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
        <h3 style="font-size:16px;font-weight:700">All Classes (${myClasses.length})</h3>
        <button class="btn btn-primary btn-sm" onclick="showAddClassModal()">
            <i class="bi bi-plus-lg"></i> Add Class
        </button>
    </div>
    <div class="stats-grid">
        ${myClasses.map(cls => {
        const students = myStudents.filter(s => s.class === cls);
        const avgAttendance = students.length ? Math.round(students.reduce((sum, s) => sum + s.attendance, 0) / students.length) : 0;
        return `
            <div class="content-card" style="cursor:pointer" onclick="openClassDetail('${cls}')">
                <div class="card-body" style="text-align:center;padding:24px">
                    <div style="width:56px;height:56px;border-radius:12px;background:var(--primary-light);display:inline-flex;align-items:center;justify-content:center;margin-bottom:12px">
                        <i class="bi bi-journal-bookmark" style="font-size:24px;color:var(--primary)"></i>
                    </div>
                    <h3 style="font-size:18px;font-weight:700;margin-bottom:4px">Class ${cls}</h3>
                    <p style="font-size:13px;color:var(--text-muted)">${students.length} Students</p>
                    <div style="margin-top:12px">
                        <span style="font-size:12px;color:var(--text-muted)">Avg. Attendance</span>
                        <div style="margin-top:4px">${Components.progressBar(avgAttendance, avgAttendance >= 90 ? 'var(--success)' : 'var(--warning)')}</div>
                        <span style="font-size:13px;font-weight:600;color:var(--text-primary)">${avgAttendance}%</span>
                    </div>
                </div>
            </div>`;
    }).join('')}
    </div>`;
}

async function renderAnnouncementsPage() {
    const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
    let announcements = [];
    try {
        const res = await API.announcements.getBySchool(user.schoolId);
        announcements = (res && res.data) ? res.data : [];
    } catch(e) {
        console.error('[Announcements] Load error:', e);
    }
    return `
    <div class="content-card">
        <div class="card-header">
            <h3>All Announcements</h3>
            <button class="btn btn-primary btn-sm" onclick="showAnnouncementModal()">
                <i class="bi bi-plus-lg"></i> New Announcement
            </button>
        </div>
        <div class="card-body">
            ${announcements.length === 0
                ? `<p style="color:var(--text-muted);text-align:center;padding:24px">No announcements yet. Create one using the button above.</p>`
                : announcements.map(a => Components.announcement(a)).join('')}
        </div>
    </div>`;
}

// ---- Action Handlers ----
function showAddStudentModal() {
    const body = `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <div style="grid-column:1/-1">
                ${Components.formField('Full Name *', '<input class="form-input-custom" id="newStudentName" placeholder="Student full name">')}
            </div>
            <div style="grid-column:1/-1">
                ${Components.imageUploadField('Student Photo', 'newStudentAvatar')}
            </div>
            <div>
                ${Components.formField('Mobile No. * (Login)', '<input class="form-input-custom" id="newStudentPhone" type="tel" placeholder="10-digit mobile number">')}
            </div>
            <div>
                ${Components.formField('Class *', `<select class="form-input-custom" id="newStudentClass">${(_saClasses && _saClasses.length ? _saClasses : getMyClasses()).map(c => `<option>${c}</option>`).join('')}</select>`)}
            </div>
            <div>
                ${Components.formField('Roll Number', '<input class="form-input-custom" id="newStudentRoll" placeholder="e.g. 011">')}
            </div>
            <div>
                ${Components.formField('Gender', '<select class="form-input-custom" id="newStudentGender"><option>Male</option><option>Female</option></select>')}
            </div>
            <div>
                ${Components.formField('Date of Birth', '<input class="form-input-custom" id="newStudentDob" type="date">')}
            </div>
            <div>
                ${Components.formField('Blood Group', '<select class="form-input-custom" id="newStudentBlood"><option>A+</option><option>A-</option><option>B+</option><option>B-</option><option>O+</option><option>O-</option><option>AB+</option><option>AB-</option></select>')}
            </div>
            <div>
                ${Components.formField('Guardian Name', '<input class="form-input-custom" id="newStudentGuardian" placeholder="Parent / Guardian">')}
            </div>
            <div>
                ${Components.formField('Guardian Phone', '<input class="form-input-custom" id="newStudentGuardianPhone" type="tel" placeholder="Guardian contact">')}
            </div>
            <div style="grid-column:1/-1">
                ${Components.formField('Address', '<input class="form-input-custom" id="newStudentAddress" placeholder="Full address">')}
            </div>
            <div style="grid-column:1/-1;border-top:1px solid var(--border-light);padding-top:10px;margin-top:10px">
                <h4 style="font-size:13px;margin-bottom:8px"><i class="bi bi-cash"></i> Fee Information</h4>
                ${Components.formField('Discount on Academic Fee (₹) [Optional]', '<input class="form-input-custom" type="number" id="newStudentDiscount" placeholder="e.g. 2000">')}
            </div>
        </div>
        <p style="font-size:11px;color:var(--text-muted);margin-top:4px">* Mobile Number will be used as the student's login credential</p>
    `;
    Components.showModal('Add New Student', body, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveNewStudent()"><i class="bi bi-plus"></i> Add Student</button>
    `);
}

async function saveNewStudent() {
    const name = document.getElementById('newStudentName').value.trim();
    const phone = document.getElementById('newStudentPhone').value.trim();
    const cls = document.getElementById('newStudentClass').value;
    const roll = document.getElementById('newStudentRoll').value.trim();
    const gender = document.getElementById('newStudentGender').value;
    const dob = document.getElementById('newStudentDob').value;
    const guardian = document.getElementById('newStudentGuardian').value.trim();
    const guardianPhone = document.getElementById('newStudentGuardianPhone').value.trim();
    const address = document.getElementById('newStudentAddress').value.trim();
    const bloodGroup = document.getElementById('newStudentBlood').value;
    const avatar = document.getElementById('newStudentAvatarData').value;
    const discount = parseInt(document.getElementById('newStudentDiscount').value) || 0;

    // Validate required fields
    let valid = true;
    if (!name) { document.getElementById('newStudentName').style.borderColor = 'var(--danger)'; valid = false; }
    if (!phone) { document.getElementById('newStudentPhone').style.borderColor = 'var(--danger)'; valid = false; }
    if (!valid) return;

    const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
    const schoolId = user.schoolId;
    const schoolName = user.schoolName || user.school || 'School';

    // Save to backend API
    const saveBtn = document.querySelector('#appModal .btn-primary');
    if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = 'Saving...'; }

    try {
        const res = await API.students.create({
            name,
            phone,
            class: cls,
            roll: roll || '',
            gender,
            dob: dob || null,
            guardian,
            guardianPhone,
            address,
            bloodGroup,
            avatar: avatar || ''
            // NOTE: schoolId intentionally NOT passed — server derives it from JWT
        });

        if (res && res.error) {
            alert('Error saving student: ' + res.error);
            if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = 'Add Student'; }
            return;
        }

        const result = res && res.data ? res.data : {};
        const creds = result.credentials || null;

        // Invalidate ALL student caches so every module gets fresh data immediately.
        // This covers both the school-admin module cache AND the global window cache
        // used by getMyStudents() / getMyClasses() across attendance, marks, fees, etc.
        _saStudents = null;
        window._saStudents = null;
        window._saClasses  = null;
        // Re-warm the global cache in the background so modules load fresh students
        if (typeof _ensureStudentsCached === 'function') {
            setTimeout(() => _ensureStudentsCached(true), 200);
        }

        closeModal();
        Components.showModal('Student Added! 🎉', `
            <div style="text-align:center;padding:8px">
                <div style="width:56px;height:56px;border-radius:50%;background:var(--success-light);display:inline-flex;align-items:center;justify-content:center;font-size:24px;color:var(--success);margin-bottom:12px"><i class="bi bi-person-check-fill"></i></div>
                <h3 style="margin-bottom:4px">${name}</h3>
                <p style="color:var(--text-muted);font-size:13px">Class ${cls} · Added successfully</p>
            </div>
            ${creds ? `
            <div style="background:linear-gradient(135deg,#f0f9ff,#f0f4ff);border-radius:10px;padding:16px;margin-top:12px;border:1.5px solid var(--primary-light)">
                <p style="font-size:12px;font-weight:700;color:var(--text-secondary);margin-bottom:10px;display:flex;align-items:center;gap:6px">
                    <i class="bi bi-key-fill" style="color:var(--primary)"></i> Student Login Credentials <span style="background:var(--danger);color:#fff;font-size:10px;padding:2px 6px;border-radius:4px;margin-left:auto">SHOWN ONCE</span>
                </p>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
                    <div style="background:#fff;border-radius:8px;padding:12px;border:1px solid var(--border-light)">
                        <div style="font-size:11px;color:var(--text-muted);margin-bottom:4px">Login ID (Mobile No.)</div>
                        <div style="font-size:14px;font-weight:700;color:var(--primary);font-family:monospace">${creds.username}</div>
                    </div>
                    <div style="background:#fff;border-radius:8px;padding:12px;border:1px solid var(--border-light)">
                        <div style="font-size:11px;color:var(--text-muted);margin-bottom:4px">Temp Password</div>
                        <div style="font-size:14px;font-weight:700;color:var(--primary);font-family:monospace">${creds.tempPassword}</div>
                    </div>
                </div>
                <p style="font-size:11px;color:var(--danger);margin-top:8px;text-align:center">
                    <i class="bi bi-exclamation-triangle-fill"></i> Copy these credentials now — the password will not be shown again.
                </p>
            </div>` : ''}
        `, '<button class="btn btn-primary" onclick="closeModal(); navigateTo(\'students\');">Done</button>');
    } catch(e) {
        console.error('[saveNewStudent] Error:', e);
        alert('An error occurred while saving the student: ' + (e.message || 'Unknown error'));
        if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = 'Add Student'; }
    }
}

function showAddTeacherModal() {
    const body = `
        ${Components.formField('Full Name', '<input class="form-input-custom" id="newTeacherName" placeholder="Staff name">')}
        ${Components.imageUploadField('Staff Photo', 'newTeacherAvatar')}
        ${Components.formField('Email', '<input class="form-input-custom" id="newTeacherEmail" type="email" placeholder="staff@school.com">')}
        ${Components.formField('Staff Type', `
            <select class="form-input-custom" id="newTeacherType" onchange="toggleDeptPlaceholder(this.value)">
                <option value="teaching">Teaching Staff</option>
                <option value="non-teaching">Non-Teaching Staff (PE, Dance, Admin, etc.)</option>
            </select>`)}
        ${Components.formField('Dept / Primary Subject', `<input class="form-input-custom" id="newTeacherDept" placeholder="e.g. Mathematics or PE">`)}
        ${Components.formField('Qualification', '<input class="form-input-custom" id="newTeacherQual" placeholder="e.g. M.Sc, B.Ed">')}
        ${Components.formField('Experience', '<input class="form-input-custom" id="newTeacherExp" placeholder="e.g. 5 years">')}
        ${Components.formField('Assign Classes', `
            <div style="display:flex;flex-wrap:wrap;gap:8px;padding:8px;background:var(--bg-hover);border-radius:8px;border:1px solid var(--border-color)">
                <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-size:13px;width:100%;border-bottom:1px solid var(--border-light);padding-bottom:4px;margin-bottom:4px">
                    <input type="checkbox" value="All" class="teacher-class-check"> <strong>All Classes</strong> (for PE/Dance/Arts)
                </label>
                ${getMyClasses().map(c => `
                <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-size:13px">
                    <input type="checkbox" value="${c}" class="teacher-class-check"> ${c}
                </label>`).join('')}
            </div>`)}
    `;
    Components.showModal('Add New Staff Member', body, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveNewTeacher()"><i class="bi bi-plus"></i> Add Staff</button>
    `);
}

function toggleDeptPlaceholder(val) {
    const el = document.getElementById('newTeacherDept');
    if (!el) return;
    el.placeholder = val === 'teaching' ? 'e.g. Mathematics' : 'e.g. PE, Dance, or Office';
}

async function saveNewTeacher() {
    const name = document.getElementById('newTeacherName').value.trim();
    const email = document.getElementById('newTeacherEmail').value.trim();
    const type = document.getElementById('newTeacherType').value;
    const dept = document.getElementById('newTeacherDept').value.trim();
    const qual = document.getElementById('newTeacherQual').value.trim();
    const exp = document.getElementById('newTeacherExp').value.trim();
    const avatar = document.getElementById('newTeacherAvatarData').value;

    if (!name || !dept) {
        if (!name) document.getElementById('newTeacherName').style.borderColor = 'var(--danger)';
        if (!dept) document.getElementById('newTeacherDept').style.borderColor = 'var(--danger)';
        return;
    }

    const saveBtn = document.querySelector('#appModal .btn-primary');
    if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = 'Saving...'; }

    try {
        const res = await API.teachers.create({
            name, email,
            staffType: type,
            department: dept,
            subject: dept,
            qualification: qual || '',
            experience: exp || '',
            avatar: avatar || ''
            // NOTE: schoolId intentionally NOT passed — server derives it from JWT
        });

        if (res && res.error) {
            alert('Error saving teacher: ' + res.error);
            if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = 'Add Staff'; }
            return;
        }

        const result = res && res.data ? res.data : {};
        const creds = result.credentials || null;

        _saTeachers = null;

        closeModal();
        Components.showModal('Staff Added! 🎉', `
            <div style="text-align:center;padding:8px">
                <div style="width:56px;height:56px;border-radius:50%;background:var(--success-light);display:inline-flex;align-items:center;justify-content:center;font-size:24px;color:var(--success);margin-bottom:12px"><i class="bi bi-person-check-fill"></i></div>
                <h3 style="margin-bottom:4px">${name}</h3>
                <p style="color:var(--text-muted);font-size:13px">${dept} · ${type === 'teaching' ? 'Teaching' : 'Non-Teaching'}</p>
            </div>
            ${creds ? `
            <div style="background:linear-gradient(135deg,#f0f9ff,#f0f4ff);border-radius:10px;padding:16px;margin-top:12px;border:1.5px solid var(--primary-light)">
                <p style="font-size:12px;font-weight:700;color:var(--text-secondary);margin-bottom:10px;display:flex;align-items:center;gap:6px">
                    <i class="bi bi-key-fill" style="color:var(--primary)"></i> Teacher Login Credentials <span style="background:var(--danger);color:#fff;font-size:10px;padding:2px 6px;border-radius:4px;margin-left:auto">SHOWN ONCE</span>
                </p>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
                    <div style="background:#fff;border-radius:8px;padding:12px;border:1px solid var(--border-light)">
                        <div style="font-size:11px;color:var(--text-muted);margin-bottom:4px">Login ID</div>
                        <div style="font-size:14px;font-weight:700;color:var(--primary);font-family:monospace">${creds.username}</div>
                    </div>
                    <div style="background:#fff;border-radius:8px;padding:12px;border:1px solid var(--border-light)">
                        <div style="font-size:11px;color:var(--text-muted);margin-bottom:4px">Temp Password</div>
                        <div style="font-size:14px;font-weight:700;color:var(--primary);font-family:monospace">${creds.tempPassword}</div>
                    </div>
                </div>
                <p style="font-size:11px;color:var(--danger);margin-top:8px;text-align:center">
                    <i class="bi bi-exclamation-triangle-fill"></i> Copy these credentials now — the password will not be shown again.
                </p>
            </div>` : ''}
        `, '<button class="btn btn-primary" onclick="closeModal(); navigateTo(\'teachers\');">Done</button>');
    } catch(e) {
        console.error('[saveNewTeacher] Error:', e);
        alert('An error occurred while saving teacher: ' + (e.message || 'Unknown error'));
        if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = 'Add Staff'; }
    }
}

function showAnnouncementModal() {
    const body = `
        ${Components.formField('Title', '<input class="form-input-custom" id="announcementTitle" placeholder="Announcement title">')}
        ${Components.formField('Message', '<textarea class="form-input-custom" id="announcementMessage" rows="4" placeholder="Write your announcement..."></textarea>')}
        ${Components.formField('Priority', `<select class="form-input-custom" id="announcementPriority"><option value="low">Low</option><option value="medium" selected>Medium</option><option value="high">High</option></select>`)}
    `;
    Components.showModal('New Announcement', body, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveAnnouncement()"><i class="bi bi-send"></i> Publish</button>
    `);
}

async function saveAnnouncement() {
    const title    = document.getElementById('announcementTitle')?.value.trim();
    const message  = document.getElementById('announcementMessage')?.value.trim();
    const priority = document.getElementById('announcementPriority')?.value || 'medium';

    if (!title) {
        document.getElementById('announcementTitle').style.borderColor = 'var(--danger)';
        return;
    }

    const user     = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
    
    const author   = user.name || 'School Admin';

    // Save to Supabase
    let saved = null;
    if (typeof DB !== 'undefined' && DB.announcements) {
        saved = await DB.announcements.create({ title, message, author, priority });
    }

    // Also update local MockData
    const newAnn = saved || { id: Date.now(), title, message, author, priority, date: new Date().toISOString().split('T')[0] };
    MockData.announcements.unshift(newAnn);
    if (typeof persistMockData === 'function') persistMockData();

    closeModal();
    // Refresh announcements panel if visible
    const contentArea = document.getElementById('contentArea');
    if (contentArea) contentArea.innerHTML = renderAnnouncementsPage();
    Components.showNotification('Announcement published successfully!', 'success');
}

function viewStudentProfile(id) {
    const students = getMyStudents();
    const fees = getMyFees();
    const s = students.find(st => st.id == id);
    if (!s) return;
    const fee = fees.find(f => f.student_id == id || f.studentId == id);
    Components.showModal(s.name, `
        <div class="profile-header" style="padding:0 0 16px 0">
            <div class="profile-avatar">${s.avatar ? `<img src="${s.avatar}" style="width:100%;height:100%;object-fit:cover">` : s.name.charAt(0)}</div>
            <div class="profile-info">
                <h2>${s.name}</h2>
                <span class="role-badge">Class ${s.class || '-'} | Roll: ${s.roll || '-'}</span>
                <p>${s.email || ''} · ${s.phone || ''}</p>
            </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px">
            <div style="padding:12px;background:var(--bg-hover);border-radius:8px">
                <span style="font-size:12px;color:var(--text-muted)">Attendance</span>
                <div style="font-size:20px;font-weight:700">${s.attendance_pct || s.attendance || 85}%</div>
            </div>
            <div style="padding:12px;background:var(--bg-hover);border-radius:8px">
                <span style="font-size:12px;color:var(--text-muted)">Avg. Marks</span>
                <div style="font-size:20px;font-weight:700">${s.avg_marks || s.avgMarks || 82}%</div>
            </div>
            <div style="padding:12px;background:var(--bg-hover);border-radius:8px">
                <span style="font-size:12px;color:var(--text-muted)">Guardian</span>
                <div style="font-size:14px;font-weight:600">${s.guardian || 'Parent'}</div>
            </div>
            <div style="padding:12px;background:var(--bg-hover);border-radius:8px">
                <span style="font-size:12px;color:var(--text-muted)">Fee Status</span>
                <div>${fee ? Components.statusBadge(fee.status) : '<span class="badge badge-success">Paid</span>'}</div>
            </div>
        </div>
    `, '<button class="btn btn-outline" onclick="closeModal()">Close</button>');
}

function viewTeacherProfile(id) {
    const teachers = getMyTeachers();
    const t = teachers.find(tr => tr.id == id);
    if (!t) return;
    Components.showModal(t.name, `
        <div class="profile-header" style="padding:0 0 16px 0">
            <div class="profile-avatar">${t.avatar ? `<img src="${t.avatar}" style="width:100%;height:100%;object-fit:cover">` : t.name.charAt(0)}</div>
            <div class="profile-info">
                <h2>${t.name}</h2>
                <div style="display:flex;gap:4px;margin-top:4px">
                    <span class="role-badge"><i class="bi bi-tag"></i> ${t.department || t.subject || 'Teacher'}</span>
                    <span class="badge ${t.staff_type === 'teaching' || t.staffType === 'teaching' ? 'badge-primary' : 'badge-warning'}">${t.staff_type === 'non-teaching' || t.staffType === 'non-teaching' ? 'Non-Teaching' : 'Teaching'}</span>
                </div>
                <p style="margin-top:8px">${t.email || 'No email'} · ${t.phone || 'No phone'}</p>
            </div>
        </div>
        <div style="margin-top:12px">
            <div style="padding:12px;background:var(--bg-hover);border-radius:8px;margin-bottom:8px">
                <span style="font-size:12px;color:var(--text-muted)">Assigned Classes</span>
                <div style="margin-top:4px">${(t.classes || []).includes('All') ? '<span class="badge badge-outline">All Classes (PE/Dance/Arts)</span>' : (t.classes || []).map(c => `<span class="badge badge-primary" style="margin-right:4px">${c}</span>`).join('') || '<span class="badge badge-outline">Class 9, Class 10</span>'}</div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
                <div style="padding:12px;background:var(--bg-hover);border-radius:8px">
                    <span style="font-size:12px;color:var(--text-muted)">Experience</span>
                    <div style="font-size:14px;font-weight:600">${t.experience || '5 years'}</div>
                </div>
                <div style="padding:12px;background:var(--bg-hover);border-radius:8px">
                    <span style="font-size:12px;color:var(--text-muted)">Qualification</span>
                    <div style="font-size:14px;font-weight:600">${t.qualification || 'B.Ed / M.Sc'}</div>
                </div>
            </div>
        </div>
    `, '<button class="btn btn-outline" onclick="closeModal()">Close</button>');
}

function editStudent(id) {
    const students = getMyStudents();
    const s = students.find(st => st.id == id);
    if (!s) return;
    const body = `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
            <div style="grid-column:1/-1">
                ${Components.formField('Full Name', `<input class="form-input-custom" id="editStudentName" value="${s.name}">`)}
            </div>
            <div style="grid-column:1/-1">
                ${Components.imageUploadField('Student Photo', 'editStudentAvatar', s.avatar)}
            </div>
            <div>
                ${Components.formField('Mobile Number', `<input class="form-input-custom" id="editStudentPhone" type="tel" value="${s.phone || ''}">`)}
            </div>
            <div>
                ${Components.formField('Class', `<select class="form-input-custom" id="editStudentClass">${getMyClasses().map(c => `<option ${c === s.class ? 'selected' : ''}>${c}</option>`).join('')}</select>`)}
            </div>
            <div>
                ${Components.formField('Roll No.', `<input class="form-input-custom" id="editStudentRoll" value="${s.roll || ''}">`)}
            </div>
            <div>
                ${Components.formField('Status', `<select class="form-input-custom" id="editStudentStatus"><option ${s.status === 'active' ? 'selected' : ''}>active</option><option ${s.status === 'inactive' ? 'selected' : ''}>inactive</option></select>`)}
            </div>
            <div style="grid-column:1/-1">
                ${Components.formField('Guardian Name', `<input class="form-input-custom" id="editStudentGuardian" value="${s.guardian || ''}">`)}
            </div>
        </div>`;
    Components.showModal(`Edit: ${s.name}`, body, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveEditStudent(${id})"><i class="bi bi-check-lg"></i> Save Changes</button>
    `);
}

async function saveEditStudent(id) {
    const students = getMyStudents();
    const s = students.find(st => st.id == id);
    if (!s) return;

    const name = document.getElementById('editStudentName').value.trim() || s.name;
    const phone = document.getElementById('editStudentPhone').value.trim() || s.phone;
    const cls = document.getElementById('editStudentClass').value;
    const roll = document.getElementById('editStudentRoll').value.trim();
    const status = document.getElementById('editStudentStatus').value;
    const guardian = document.getElementById('editStudentGuardian').value.trim();

    try {
        await API.students.update(id, { name, phone, class: cls, roll, status, guardian });
    } catch(e) {
        console.error('[saveEditStudent] API Error:', e);
    }

    s.name = name; s.phone = phone; s.class = cls; s.roll = roll; s.status = status; s.guardian = guardian;
    _saStudents = null;

    closeModal();
    const contentArea = document.getElementById('contentArea');
    if (contentArea) contentArea.innerHTML = await renderStudentManagement();
    Components.showNotification('Student details updated successfully!', 'success');
}

async function deleteStudent(id) {
    const students = getMyStudents();
    const s = students.find(st => st.id == id);
    if (!s) return;

    Components.showModal(
        `Archive Student`,
        `<div style="text-align:center;padding:8px">
            <div style="width:56px;height:56px;border-radius:50%;background:var(--warning-light);display:inline-flex;align-items:center;justify-content:center;font-size:24px;color:var(--warning);margin-bottom:12px"><i class="bi bi-archive-fill"></i></div>
            <h3 style="margin-bottom:4px">${s.name}</h3>
            <p style="font-size:13px;color:var(--text-muted);margin-bottom:12px">Class ${s.class || '-'}</p>
            <p style="font-size:13px;color:var(--text-secondary)">This student will be <strong>archived</strong>, not permanently deleted.</p>
            <p style="font-size:12px;color:var(--text-muted);margin-top:6px">• Their attendance, marks and fee history will be preserved.<br>• Their login will be blocked.<br>• You can restore them later from the archived records.</p>
        </div>`,
        `<button class="btn btn-outline" onclick="closeModal()">Cancel</button>
         <button class="btn btn-warning" onclick="confirmArchiveStudent(${id})"><i class="bi bi-archive"></i> Archive Student</button>`
    );
}

async function confirmArchiveStudent(id) {
    const students = getMyStudents();
    const s = students.find(st => st.id == id);
    if (!s) return;

    try {
        const res = await API.students.delete(id);
        if (res && res.error) {
            alert('Error archiving student: ' + res.error);
            return;
        }
    } catch(e) {
        console.error('[archiveStudent] API Error:', e);
        alert('Failed to archive student.');
        return;
    }

    _saStudents = null;
    closeModal();
    const contentArea = document.getElementById('contentArea');
    if (contentArea) contentArea.innerHTML = await renderStudentManagement();
    Components.showNotification(`Student "${s.name}" archived. Historical records preserved.`, 'info');
}

function transferStudent(id) {
    const students = getMyStudents();
    const s = students.find(st => st.id == id);
    if (!s) return;
    const body = `
        <div style="text-align:center;margin-bottom:16px">
            <div style="font-size:32px;font-weight:700;color:var(--primary)">${s.name.charAt(0)}</div>
            <h3 style="margin:4px 0;font-size:15px">${s.name}</h3>
            <span class="badge badge-primary">Current: Class ${s.class}</span>
        </div>
        ${Components.formField('Transfer to Class', `
            <select class="form-input-custom" id="transferTargetClass">
                ${getMyClasses().filter(c => c !== s.class).map(c => `<option value="${c}">Class ${c}</option>`).join('')}
            </select>`)}
        <p style="font-size:12px;color:var(--text-muted);margin-top:8px"><i class="bi bi-info-circle"></i> All attendance and fee records will remain linked to this student.</p>
    `;
    Components.showModal(`Transfer Student`, body, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-warning" onclick="confirmTransferStudent(${id})"><i class="bi bi-arrow-left-right"></i> Transfer</button>
    `);
}

async function confirmTransferStudent(id) {
    const students = getMyStudents();
    const s = students.find(st => st.id == id);
    if (!s) return;
    const newClass = document.getElementById('transferTargetClass').value;
    const oldClass = s.class;

    try {
        await API.students.update(id, { class: newClass });
    } catch(e) {}

    s.class = newClass;
    _saStudents = null;

    closeModal();
    Components.showModal('Transfer Complete!', `
        <div style="text-align:center;padding:16px">
            <div style="font-size:28px;margin-bottom:8px">🎉</div>
            <h3 style="margin-bottom:8px">${s.name}</h3>
            <p style="color:var(--text-muted);font-size:13px">
                <span style="text-decoration:line-through;color:var(--danger)">${oldClass}</span>
                &nbsp;→&nbsp;
                <span style="color:var(--success);font-weight:700">${newClass}</span>
            </p>
        </div>
    `, `<button class="btn btn-primary" onclick="closeModal(); navigateTo('students');">Done</button>`);
}

function editTeacher(id) {
    const teachers = getMyTeachers();
    const t = teachers.find(tr => tr.id == id);
    if (!t) return;
    const body = `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
            <div style="grid-column:1/-1">
                ${Components.formField('Full Name', `<input class="form-input-custom" id="editTeacherName" value="${t.name}">`)}
            </div>
            <div style="grid-column:1/-1">
                ${Components.imageUploadField('Staff Photo', 'editTeacherAvatar', t.avatar)}
            </div>
            <div>
                ${Components.formField('Email', `<input class="form-input-custom" id="editTeacherEmail" type="email" value="${t.email || ''}">`)}
            </div>
            <div>
                ${Components.formField('Staff Type', `
                    <select class="form-input-custom" id="editTeacherType">
                        <option value="teaching" ${(t.staff_type === 'teaching' || t.staffType === 'teaching') ? 'selected' : ''}>Teaching Staff</option>
                        <option value="non-teaching" ${(t.staff_type === 'non-teaching' || t.staffType === 'non-teaching') ? 'selected' : ''}>Non-Teaching Staff</option>
                    </select>`)}
            </div>
            <div>
                ${Components.formField('Dept / Subject', `<input class="form-input-custom" id="editTeacherDept" value="${t.department || t.subject || ''}">`)}
            </div>
            <div>
                ${Components.formField('Status', `<select class="form-input-custom" id="editTeacherStatus"><option ${t.status === 'active' ? 'selected' : ''}>active</option><option ${t.status === 'inactive' ? 'selected' : ''}>inactive</option></select>`)}
            </div>
            <div>
                ${Components.formField('Qualification', `<input class="form-input-custom" id="editTeacherQual" value="${t.qualification || ''}">`)}
            </div>
            <div>
                ${Components.formField('Experience', `<input class="form-input-custom" id="editTeacherExp" value="${t.experience || ''}">`)}
            </div>
        </div>
    `;
    Components.showModal(`Edit: ${t.name}`, body, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveEditTeacher(${id})"><i class="bi bi-check-lg"></i> Save Changes</button>
    `);
}

async function saveEditTeacher(id) {
    const teachers = getMyTeachers();
    const t = teachers.find(tr => tr.id == id);
    if (!t) return;

    const name = document.getElementById('editTeacherName').value.trim() || t.name;
    const email = document.getElementById('editTeacherEmail').value.trim();
    const staffType = document.getElementById('editTeacherType').value;
    const department = document.getElementById('editTeacherDept').value.trim();
    const status = document.getElementById('editTeacherStatus').value;
    const qualification = document.getElementById('editTeacherQual').value.trim();
    const experience = document.getElementById('editTeacherExp').value.trim();

    try {
        await API.teachers.update(id, { name, email, subject: department, department, staff_type: staffType, status, qualification, experience });
    } catch(e) {
        console.error('[saveEditTeacher] API Error:', e);
    }

    t.name = name; t.email = email; t.department = department; t.subject = department; t.status = status; t.qualification = qualification; t.experience = experience;
    _saTeachers = null;

    closeModal();
    const contentArea = document.getElementById('contentArea');
    if (contentArea) contentArea.innerHTML = await renderTeacherManagement();
    Components.showNotification('Teacher details updated successfully!', 'success');
}

async function deleteTeacher(id) {
    const teachers = getMyTeachers();
    const t = teachers.find(tr => tr.id == id);
    if (!t) return;

    if (!confirm(`Are you sure you want to delete teacher "${t.name}"?`)) return;

    try {
        await API.teachers.delete(id);
    } catch(e) {
        console.error('[deleteTeacher] API Error:', e);
    }

    _saTeachers = null;
    const contentArea = document.getElementById('contentArea');
    if (contentArea) contentArea.innerHTML = await renderTeacherManagement();
    Components.showNotification(`Teacher "${t.name}" deleted.`, 'info');
}

function filterStudentsByClass(cls) {
    const rows = document.querySelectorAll('#studentsTable tbody tr');
    rows.forEach(row => {
        row.style.display = (!cls || row.dataset.class === cls) ? '' : 'none';
    });
}

// ---- User Accounts Page (School Admin) ----
async function renderSchoolUserAccountsPage() {
    const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
    

    const teachers = await AuthStore.getCredentials('teacher');
    const students = await AuthStore.getCredentials('student');

    const teacherRows = teachers.map(t => `
        <tr>
            <td>${Components.userCell(t.name, t.subject || '-')}</td>
            <td><code style="background:var(--bg-hover);padding:3px 8px;border-radius:6px;font-size:13px">${t.userId}</code></td>
            <td>
                <span style="font-size:12px">
                    <i class="bi bi-dot" style="font-size:18px;color:${t.status === 'active' ? 'var(--success)' : 'var(--danger)'}"></i>
                    ${t.status === 'active' ? 'Active' : 'Blocked'}
                </span>
            </td>
            <td>${t.createdAt || '-'}</td>
            <td>
                ${Components.actionButtons([
                    { icon: 'key', onclick: `showSchoolResetModal('teacher','${t.userId}')`, title: 'Reset Password', class: 'btn-outline' },
                    { icon: t.status === 'active' ? 'slash-circle' : 'check-circle', onclick: `toggleSchoolAccountStatus('teacher','${t.userId}')`, title: t.status === 'active' ? 'Block' : 'Unblock', class: 'btn-outline' },
                ])}
            </td>
        </tr>`).join('') || '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:24px">No teacher accounts yet. Add teachers to create accounts.</td></tr>';

    const studentRows = students.map(s => `
        <tr>
            <td>${Components.userCell(s.name, s.class ? 'Class ' + s.class : '-')}</td>
            <td><code style="background:var(--bg-hover);padding:3px 8px;border-radius:6px;font-size:13px">${s.userId}</code></td>
            <td>
                <span style="font-size:12px">
                    <i class="bi bi-dot" style="font-size:18px;color:${s.status === 'active' ? 'var(--success)' : 'var(--danger)'}"></i>
                    ${s.status === 'active' ? 'Active' : 'Blocked'}
                </span>
            </td>
            <td>${s.createdAt || '-'}</td>
            <td>
                ${Components.actionButtons([
                    { icon: 'key', onclick: `showSchoolResetModal('student','${s.userId}')`, title: 'Reset Password', class: 'btn-outline' },
                    { icon: s.status === 'active' ? 'slash-circle' : 'check-circle', onclick: `toggleSchoolAccountStatus('student','${s.userId}')`, title: s.status === 'active' ? 'Block' : 'Unblock', class: 'btn-outline' },
                ])}
            </td>
        </tr>`).join('') || '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:24px">No student accounts yet. Add students to create accounts.</td></tr>';

    return `
    <!-- Info Banner -->
    <div style="background:linear-gradient(135deg,#f0f4ff,#f5f0ff);border-radius:12px;padding:16px 20px;margin-bottom:20px;border:1px solid #d4d8f7">
        <h4 style="font-size:14px;font-weight:700;color:var(--text-primary);margin-bottom:4px">
            <i class="bi bi-shield-lock-fill" style="color:var(--primary)"></i> &nbsp;User Account Management
        </h4>
        <p style="font-size:13px;color:var(--text-muted)">
            Credentials are auto-generated when you add teachers or students. Default passwords:
            Teachers → <code>Teacher@123</code> &nbsp;|&nbsp; Students → <code>Student@123</code>
        </p>
    </div>

    <!-- Teacher Accounts -->
    <div class="content-card" style="margin-bottom:20px">
        <div class="card-header">
            <h3><i class="bi bi-person-workspace" style="color:var(--info);margin-right:6px"></i> Teacher Accounts (${teachers.length})</h3>
            <button class="btn btn-primary btn-sm" onclick="showAddTeacherModal()">
                <i class="bi bi-plus-lg"></i> Add Teacher
            </button>
        </div>
        <div class="card-body" style="padding:0">
            <div class="table-wrapper">
                <table class="data-table">
                    <thead>
                        <tr><th>Name / Subject</th><th>User ID</th><th>Status</th><th>Created</th><th>Actions</th></tr>
                    </thead>
                    <tbody>${teacherRows}</tbody>
                </table>
            </div>
        </div>
    </div>

    <!-- Student Accounts -->
    <div class="content-card">
        <div class="card-header">
            <h3><i class="bi bi-people-fill" style="color:var(--primary);margin-right:6px"></i> Student Accounts (${students.length})</h3>
            <button class="btn btn-primary btn-sm" onclick="showAddStudentModal()">
                <i class="bi bi-plus-lg"></i> Add Student
            </button>
        </div>
        <div class="card-body" style="padding:0">
            <div class="table-wrapper">
                <table class="data-table">
                    <thead>
                        <tr><th>Name / Class</th><th>User ID</th><th>Status</th><th>Created</th><th>Actions</th></tr>
                    </thead>
                    <tbody>${studentRows}</tbody>
                </table>
            </div>
        </div>
    </div>`;
}

function showSchoolResetModal(role, userId) {
    // Reuse the same reset modal from super-admin scope
    if (typeof showResetPasswordModal === 'function') {
        showResetPasswordModal(role, userId);
        return;
    }
    Components.showModal('Reset Password', `
        <p style="font-size:13px;color:var(--text-muted);margin-bottom:12px">
            Resetting password for: <strong>${userId}</strong>
        </p>
        ${Components.formField('New Password', '<input class="form-input-custom" id="newResetPassword" type="password" placeholder="Min 6 characters">')}
        ${Components.formField('Confirm Password', '<input class="form-input-custom" id="confirmResetPassword" type="password" placeholder="Repeat new password">')}
    `, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="doSchoolResetPassword('${role}','${userId}')"><i class="bi bi-key"></i> Reset Password</button>
    `);
}

async function doSchoolResetPassword(role, userId) {
    const newPass = document.getElementById('newResetPassword').value;
    const conf    = document.getElementById('confirmResetPassword').value;
    if (!newPass || newPass.length < 6) {
        document.getElementById('newResetPassword').style.borderColor = 'var(--danger)'; return;
    }
    if (newPass !== conf) {
        document.getElementById('confirmResetPassword').style.borderColor = 'var(--danger)'; return;
    }
    await AuthStore.resetPassword(role, userId, newPass);
    closeModal();
    Components.showModal('Password Reset!', `
        <div style="text-align:center;padding:12px">
            <i class="bi bi-check-circle-fill" style="font-size:36px;color:var(--success)"></i>
            <p style="margin-top:8px">Password updated for <strong>${userId}</strong></p>
        </div>
    `, '<button class="btn btn-primary" onclick="closeModal()">Done</button>');
}

async function toggleSchoolAccountStatus(role, userId) {
    await AuthStore.toggleStatus(role, userId);
    const contentArea = document.getElementById('contentArea');
    if (contentArea) contentArea.innerHTML = await renderSchoolUserAccountsPage();
}

// Cached subjects for session
let _saSubjectsList = null;

async function _loadSubjectsList() {
    try {
        const res = await API.subjects.getAll();
        _saSubjectsList = (res && res.data) ? res.data : [];
    } catch(e) {
        _saSubjectsList = MockData.subjects || [];
    }
}

async function renderSubjectManagement() {
    await _loadSubjectsList();
    const subjects = _saSubjectsList && _saSubjectsList.length ? _saSubjectsList : MockData.subjects;

    return `
    <div class="content-card">
        <div class="card-header">
            <h3><i class="bi bi-book-half" style="color:var(--primary);margin-right:8px"></i> Subject Management</h3>
            <button class="btn btn-primary btn-sm" onclick="showAddSubjectModal()">
                <i class="bi bi-plus-lg"></i> Add Subject
            </button>
        </div>
        <div class="card-body" style="padding:0">
            <div class="table-wrapper">
                <table class="data-table">
                    <thead>
                        <tr><th>Subject Name</th><th>Code</th><th>Type</th><th>Classes Assigned</th><th>Actions</th></tr>
                    </thead>
                    <tbody>
                        ${subjects.map(s => {
                            const assignedClasses = s.classes || Object.entries(MockData.classSubjects)
                                .filter(([cls, subjs]) => subjs.includes(s.name))
                                .map(([cls]) => cls);
                            return `
                            <tr>
                                <td><strong>${s.name}</strong></td>
                                <td><code style="background:var(--bg-hover);padding:2px 6px;border-radius:4px">${s.code || s.name.slice(0,4).toUpperCase()}</code></td>
                                <td>${Components.badge(s.type || 'Core', (s.type || 'Core') === 'Core' ? 'primary' : 'info')}</td>
                                <td>${assignedClasses.map(c => `<span class="badge badge-outline" style="margin-right:2px">${c}</span>`).join('') || '<span style="color:var(--text-muted);font-size:12px">All Classes</span>'}</td>
                                <td>
                                    ${Components.actionButtons([
                                        { icon: 'pencil', onclick: `editSubject(${s.id})`, title: 'Edit' },
                                        { icon: 'trash', onclick: `deleteSubject(${s.id})`, title: 'Delete', class: 'btn-outline-danger' },
                                    ])}
                                </td>
                            </tr>`;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    </div>`;
}

function showAddSubjectModal() {
    const classes = getMyClasses();
    const body = `
        ${Components.formField('Subject Name', '<input class="form-input-custom" id="subjName" placeholder="e.g. Physics">')}
        ${Components.formField('Code', '<input class="form-input-custom" id="subjCode" placeholder="e.g. PHYS-01">')}
        ${Components.formField('Type', `
            <select class="form-input-custom" id="subjType">
                <option>Core</option>
                <option>Elective</option>
                <option>Non-Academic</option>
                <option>Arts</option>
            </select>`)}
        <div style="margin-top:16px">
            <label class="form-label-custom">Assign to Classes</label>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;background:var(--bg-hover);padding:12px;border-radius:10px;border:1px solid var(--border-color)">
                ${classes.map(c => `
                    <label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer">
                        <input type="checkbox" name="subjClasses" value="${c}"> ${c}
                    </label>
                `).join('')}
            </div>
        </div>
    `;
    Components.showModal('Add New Subject', body, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveNewSubject()">Create Subject</button>
    `);
}

async function saveNewSubject() {
    const name = document.getElementById('subjName').value.trim();
    const code = document.getElementById('subjCode').value.trim();
    const type = document.getElementById('subjType').value;
    const selectedClasses = Array.from(document.querySelectorAll('input[name="subjClasses"]:checked')).map(cb => cb.value);

    if (!name || !code) {
        if (!name) document.getElementById('subjName').style.borderColor = 'var(--danger)';
        if (!code) document.getElementById('subjCode').style.borderColor = 'var(--danger)';
        return;
    }

    try {
        await API.subjects.create({ name, code, type, classes: selectedClasses });
    } catch(e) {}

    _saSubjectsList = null;
    MockData.subjects.push({ id: Date.now(), name, code, type, classes: selectedClasses });

    closeModal();
    const contentArea = document.getElementById('contentArea');
    if (contentArea) contentArea.innerHTML = await renderSubjectManagement();
    
    Components.showNotification('Subject created and assigned successfully!', 'success');
}

function editSubject(id) {
    const subjects = _saSubjectsList && _saSubjectsList.length ? _saSubjectsList : MockData.subjects;
    const s = subjects.find(sub => sub.id == id);
    if (!s) return;

    const classes = getMyClasses();
    const assignedClasses = s.classes || Object.entries(MockData.classSubjects)
        .filter(([cls, subjs]) => subjs.includes(s.name))
        .map(([cls]) => cls);

    const body = `
        ${Components.formField('Subject Name', `<input class="form-input-custom" id="editSubjName" value="${s.name}" placeholder="e.g. Physics">`)}
        ${Components.formField('Code', `<input class="form-input-custom" id="editSubjCode" value="${s.code || ''}" placeholder="e.g. PHYS-01">`)}
        ${Components.formField('Type', `
            <select class="form-input-custom" id="editSubjType">
                <option ${s.type === 'Core' ? 'selected' : ''}>Core</option>
                <option ${s.type === 'Elective' ? 'selected' : ''}>Elective</option>
                <option ${s.type === 'Non-Academic' ? 'selected' : ''}>Non-Academic</option>
                <option ${s.type === 'Arts' ? 'selected' : ''}>Arts</option>
            </select>`)}
        <div style="margin-top:16px">
            <label class="form-label-custom">Assign to Classes</label>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;background:var(--bg-hover);padding:12px;border-radius:10px;border:1px solid var(--border-color)">
                ${classes.map(c => `
                    <label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer">
                        <input type="checkbox" name="editSubjClasses" value="${c}" ${assignedClasses.includes(c) ? 'checked' : ''}> ${c}
                    </label>
                `).join('')}
            </div>
        </div>
    `;

    Components.showModal('Edit Subject', body, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveEditedSubject(${id})">Save Changes</button>
    `);
}

async function saveEditedSubject(id) {
    const subjects = _saSubjectsList && _saSubjectsList.length ? _saSubjectsList : MockData.subjects;
    const s = subjects.find(sub => sub.id == id);
    if (!s) return;

    const newName = document.getElementById('editSubjName').value.trim();
    const newCode = document.getElementById('editSubjCode').value.trim();
    const newType = document.getElementById('editSubjType').value;
    const selectedClasses = Array.from(document.querySelectorAll('input[name="editSubjClasses"]:checked')).map(cb => cb.value);

    if (!newName) return;

    try {
        await API.subjects.update(id, { name: newName, code: newCode, type: newType, classes: selectedClasses });
    } catch(e) {}

    s.name = newName; s.code = newCode; s.type = newType; s.classes = selectedClasses;
    _saSubjectsList = null;

    closeModal();
    const contentArea = document.getElementById('contentArea');
    if (contentArea) contentArea.innerHTML = await renderSubjectManagement();
    
    Components.showNotification('Subject updated successfully!', 'success');
}

async function deleteSubject(id) {
    const subjects = _saSubjectsList && _saSubjectsList.length ? _saSubjectsList : MockData.subjects;
    const s = subjects.find(sub => sub.id == id);
    if (!s) return;

    if (!confirm(`Are you sure you want to delete subject "${s.name}"?`)) return;

    try {
        await API.subjects.delete(id);
    } catch(e) {}

    _saSubjectsList = null;
    MockData.subjects = MockData.subjects.filter(sub => sub.id != id);

    const contentArea = document.getElementById('contentArea');
    if (contentArea) contentArea.innerHTML = await renderSubjectManagement();
    
    Components.showNotification('Subject deleted successfully.', 'info');
}

/* ══════════════════════════════════════════════════════════════
   ACADEMIC YEARS MANAGEMENT (Phase 5)
   ══════════════════════════════════════════════════════════════ */
let _saAcademicYears = null;

async function renderAcademicYearsPage() {
    try {
        const res = await API.academicYears.getAll();
        _saAcademicYears = (res && res.data) ? res.data : (Array.isArray(res) ? res : []);
    } catch(e) {
        _saAcademicYears = [];
    }

    const years = _saAcademicYears || [];

    return `
    <div class="content-card">
        <div class="card-header">
            <h3>Academic Years (${years.length})</h3>
            <button class="btn btn-primary btn-sm" onclick="showAddAcademicYearModal()">
                <i class="bi bi-plus-lg"></i> New Academic Year
            </button>
        </div>
        <div class="card-body" style="padding:0">
            <div class="table-wrapper">
                <table class="data-table">
                    <thead>
                        <tr><th>Year Name</th><th>Start Date</th><th>End Date</th><th>Status</th><th>Actions</th></tr>
                    </thead>
                    <tbody>
                        ${years.length === 0 ? `
                        <tr><td colspan="5" style="text-align:center;padding:32px;color:var(--text-muted)">No academic years configured. Click "New Academic Year" to set up.</td></tr>` :
                        years.map(y => `
                        <tr>
                            <td><strong>${y.name}</strong></td>
                            <td>${y.start_date || y.startDate || '-'}</td>
                            <td>${y.end_date || y.endDate || '-'}</td>
                            <td>${y.is_current || y.isCurrent ? '<span class="badge badge-success"><i class="bi bi-check-circle-fill"></i> Current Active Year</span>' : '<span class="badge badge-secondary">Inactive</span>'}</td>
                            <td>
                                ${!(y.is_current || y.isCurrent) ? `
                                <button class="btn btn-sm btn-outline" onclick="setAcademicYearCurrent(${y.id})">Set as Current</button>
                                <button class="btn btn-sm btn-outline-danger" onclick="deleteAcademicYear(${y.id})"><i class="bi bi-trash"></i></button>
                                ` : '<span style="font-size:12px;color:var(--success);font-weight:600">Active</span>'}
                            </td>
                        </tr>`).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    </div>`;
}

function showAddAcademicYearModal() {
    const body = `
        ${Components.formField('Academic Year Name', '<input class="form-input-custom" id="ayName" placeholder="e.g. 2026-27">')}
        ${Components.formField('Start Date', '<input class="form-input-custom" type="date" id="ayStart">')}
        ${Components.formField('End Date', '<input class="form-input-custom" type="date" id="ayEnd">')}
        <div style="margin-top:12px">
            <label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer">
                <input type="checkbox" id="ayIsCurrent" checked> Set as current active academic year
            </label>
        </div>
    `;
    Components.showModal('New Academic Year', body, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveAcademicYear()">Create Year</button>
    `);
}

async function saveAcademicYear() {
    const name = document.getElementById('ayName').value.trim();
    const startDate = document.getElementById('ayStart').value;
    const endDate = document.getElementById('ayEnd').value;
    const isCurrent = document.getElementById('ayIsCurrent').checked;

    if (!name || !startDate || !endDate) {
        alert('Please fill in all required fields.');
        return;
    }

    try {
        const res = await API.academicYears.create({ name, startDate, endDate, isCurrent });
        if (res && res.error) {
            alert('Error: ' + res.error);
            return;
        }
        closeModal();
        const contentArea = document.getElementById('contentArea');
        if (contentArea) contentArea.innerHTML = await renderAcademicYearsPage();
        Components.showNotification(`Academic Year "${name}" created.`, 'success');
    } catch(e) {
        alert('Failed to create academic year: ' + (e.message || ''));
    }
}

async function setAcademicYearCurrent(id) {
    try {
        await API.academicYears.update(id, { isCurrent: true });
        const contentArea = document.getElementById('contentArea');
        if (contentArea) contentArea.innerHTML = await renderAcademicYearsPage();
        Components.showNotification('Updated current active academic year.', 'success');
    } catch(e) {
        alert('Failed to set active year.');
    }
}

async function deleteAcademicYear(id) {
    if (!confirm('Are you sure you want to delete this academic year?')) return;
    try {
        const res = await API.academicYears.delete(id);
        if (res && res.error) {
            alert(res.error);
            return;
        }
        const contentArea = document.getElementById('contentArea');
        if (contentArea) contentArea.innerHTML = await renderAcademicYearsPage();
        Components.showNotification('Academic year deleted.', 'info');
    } catch(e) {
        alert('Failed to delete academic year.');
    }
}


/* ══════════════════════════════════════════════════════════════
   STUDENT PROMOTION WORKFLOW (Phase 6)
   ══════════════════════════════════════════════════════════════ */
let _saPromotePreview = null;

async function renderPromotionsPage() {
    let years = [];
    try {
        const res = await API.academicYears.getAll();
        years = (res && res.data) ? res.data : (Array.isArray(res) ? res : []);
    } catch(e) {}

    const classes = getMyClasses();
    const currentYear = years.find(y => y.is_current || y.isCurrent) || years[0] || { id: 1, name: '2025-26' };

    return `
    <div class="content-card" style="margin-bottom:20px">
        <div class="card-header">
            <h3><i class="bi bi-person-up" style="color:var(--primary)"></i> End-of-Year Student Promotion</h3>
        </div>
        <div class="card-body">
            <p style="font-size:13px;color:var(--text-muted);margin-bottom:16px">
                Promote an entire class to the next grade for the new academic year. Historical records (attendance, marks, fees) remain preserved under the previous year.
            </p>
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:12px;align-items:end">
                <div>
                    <label class="form-label-custom">From Academic Year</label>
                    <select class="form-input-custom" id="promoFromYear">
                        ${years.map(y => `<option value="${y.id}" ${y.id === currentYear.id ? 'selected' : ''}>${y.name}</option>`).join('')}
                    </select>
                </div>
                <div>
                    <label class="form-label-custom">From Class</label>
                    <select class="form-input-custom" id="promoFromClass">
                        ${classes.map(c => `<option value="${c}">${c}</option>`).join('')}
                    </select>
                </div>
                <div>
                    <label class="form-label-custom">To Academic Year</label>
                    <select class="form-input-custom" id="promoToYear">
                        ${years.map(y => `<option value="${y.id}">${y.name}</option>`).join('')}
                    </select>
                </div>
                <div>
                    <label class="form-label-custom">Promote To Class</label>
                    <select class="form-input-custom" id="promoToClass">
                        <option value="">Graduating (Final Class)</option>
                        ${classes.map(c => `<option value="${c}">${c}</option>`).join('')}
                    </select>
                </div>
            </div>
            <div style="margin-top:16px;text-align:right">
                <button class="btn btn-primary" onclick="loadPromotionPreview()">
                    <i class="bi bi-search"></i> Load Students & Preview
                </button>
            </div>
        </div>
    </div>

    <div id="promoPreviewContainer"></div>`;
}

async function loadPromotionPreview() {
    const fromYear  = document.getElementById('promoFromYear').value;
    const fromClass = document.getElementById('promoFromClass').value;
    const toYear    = document.getElementById('promoToYear').value;
    const toClass   = document.getElementById('promoToClass').value;

    const container = document.getElementById('promoPreviewContainer');
    if (!container) return;

    container.innerHTML = `<div style="text-align:center;padding:32px"><div class="spinner-border text-primary" role="status"></div><p style="color:var(--text-muted);margin-top:8px">Loading promotion preview...</p></div>`;

    try {
        const res = await API.promotions.preview({ fromClass, fromYear, toClass, toYear });
        const data = res && res.data ? res.data : (res || {});
        const list = data.preview || [];

        if (list.length === 0) {
            container.innerHTML = `
            <div class="content-card">
                <div class="card-body" style="text-align:center;padding:32px">
                    <i class="bi bi-exclamation-circle" style="font-size:32px;color:var(--warning)"></i>
                    <p style="margin-top:8px;color:var(--text-muted)">No active student enrollment records found for Class <strong>${fromClass}</strong> in selected year.</p>
                </div>
            </div>`;
            return;
        }

        _saPromotePreview = list;

        container.innerHTML = `
        <div class="content-card">
            <div class="card-header">
                <h3>Students to Promote (${list.length})</h3>
                <button class="btn btn-success" onclick="executePromotion()">
                    <i class="bi bi-check-circle-fill"></i> Confirm & Apply Promotion
                </button>
            </div>
            <div class="card-body" style="padding:0">
                <div class="table-wrapper">
                    <table class="data-table">
                        <thead>
                            <tr><th>Student</th><th>Current Class</th><th>Action</th><th>Target Class</th></tr>
                        </thead>
                        <tbody>
                            ${list.map(s => `
                            <tr data-student-id="${s.studentId}">
                                <td><strong>${s.name}</strong><br><span style="font-size:11px;color:var(--text-muted)">${s.phone || ''}</span></td>
                                <td><span class="badge badge-secondary">${fromClass}</span></td>
                                <td>
                                    <select class="form-input-custom promo-action-select" style="padding:4px 8px;font-size:12px">
                                        <option value="promote" selected>Promote to next class</option>
                                        <option value="holdback">Hold back (Repeat Class)</option>
                                        <option value="graduate">Graduate (Leave School)</option>
                                        <option value="skip">Skip / Don't process</option>
                                    </select>
                                </td>
                                <td>
                                    <span class="badge badge-primary">${toClass || 'Graduated'}</span>
                                </td>
                            </tr>`).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>`;
    } catch(e) {
        container.innerHTML = `<div class="alert alert-danger">Error loading promotion preview: ${e.message}</div>`;
    }
}

async function executePromotion() {
    if (!_saPromotePreview || !_saPromotePreview.length) return;

    const fromYear  = document.getElementById('promoFromYear').value;
    const toYear    = document.getElementById('promoToYear').value;
    const toClass   = document.getElementById('promoToClass').value;

    const rows = document.querySelectorAll('#promoPreviewContainer tr[data-student-id]');
    const promotions = [];

    rows.forEach(r => {
        const studentId = r.getAttribute('data-student-id');
        const actionSelect = r.querySelector('.promo-action-select');
        const action = actionSelect ? actionSelect.value : 'promote';
        const targetClass = action === 'holdback' ? r.querySelector('td:nth-child(2)').innerText.trim() : toClass;
        promotions.push({ studentId, fromClass: document.getElementById('promoFromClass').value, toClass: targetClass, action });
    });

    if (!confirm(`Are you sure you want to process promotion for ${promotions.length} students?`)) return;

    try {
        const res = await API.promotions.apply({ fromYear, toYear, promotions });
        if (res && res.error) {
            alert('Error: ' + res.error);
            return;
        }
        _saStudents = null;
        Components.showModal('Promotion Applied! 🎉', `
            <div style="text-align:center;padding:16px">
                <i class="bi bi-check-circle-fill" style="font-size:48px;color:var(--success)"></i>
                <h3 style="margin-top:12px">Student Promotion Complete</h3>
                <p style="color:var(--text-muted);font-size:13px;margin-top:4px">Successfully processed end-of-year promotion for <strong>${promotions.length}</strong> students.</p>
            </div>
        `, '<button class="btn btn-primary" onclick="closeModal(); navigateTo(\'students\');">Done</button>');
    } catch(e) {
        alert('Promotion failed: ' + (e.message || ''));
    }
}


/* ══════════════════════════════════════════════════════════════
   CALENDAR & EVENTS MANAGEMENT (Phase 7)
   ══════════════════════════════════════════════════════════════ */
let _saEventsList = null;

async function renderCalendarEventsPage() {
    try {
        const res = await API.events.getAll();
        _saEventsList = (res && res.data) ? res.data : (Array.isArray(res) ? res : []);
    } catch(e) {
        _saEventsList = [];
    }

    const events = _saEventsList || [];

    return `
    <div class="content-card">
        <div class="card-header">
            <h3>School Calendar & Events (${events.length})</h3>
            <button class="btn btn-primary btn-sm" onclick="showAddEventModal()">
                <i class="bi bi-plus-lg"></i> Add Event
            </button>
        </div>
        <div class="card-body">
            ${events.length === 0 ? `
            <div style="text-align:center;padding:32px;color:var(--text-muted)">
                <i class="bi bi-calendar-event" style="font-size:40px;color:var(--text-muted);display:block;margin-bottom:8px"></i>
                No events scheduled. Click "Add Event" to schedule school holidays, exams, sports days, etc.
            </div>` :
            `<div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(280px, 1fr));gap:16px">
                ${events.map(ev => `
                <div style="padding:16px;background:var(--bg-hover);border-radius:12px;border-left:4px solid ${ev.color || 'var(--primary)'};box-shadow:var(--shadow-sm)">
                    <div style="display:flex;justify-content:space-between;align-items:start;margin-bottom:8px">
                        <strong style="font-size:14px">${ev.title}</strong>
                        <span class="badge badge-info">${ev.event_type || ev.eventType || 'general'}</span>
                    </div>
                    <p style="font-size:12px;color:var(--text-secondary);margin-bottom:8px">${ev.description || 'No description'}</p>
                    <div style="font-size:12px;color:var(--text-muted);display:flex;align-items:center;gap:6px">
                        <i class="bi bi-clock"></i> ${ev.start_date || ev.startDate} ${ev.end_date && ev.end_date !== ev.start_date ? ' to ' + ev.end_date : ''}
                    </div>
                    <div style="margin-top:12px;text-align:right">
                        <button class="btn btn-sm btn-outline-danger" onclick="deleteSchoolEvent(${ev.id})"><i class="bi bi-trash"></i> Delete</button>
                    </div>
                </div>`).join('')}
            </div>`}
        </div>
    </div>`;
}

function showAddEventModal() {
    const body = `
        ${Components.formField('Event Title', '<input class="form-input-custom" id="evTitle" placeholder="e.g. Annual Sports Day">')}
        ${Components.formField('Description', '<textarea class="form-input-custom" id="evDesc" rows="3" placeholder="Details about this event..."></textarea>')}
        ${Components.formField('Event Type', `
            <select class="form-input-custom" id="evType">
                <option value="holiday">Holiday</option>
                <option value="exam">Exam</option>
                <option value="sports">Sports</option>
                <option value="cultural">Cultural</option>
                <option value="meeting">Parent-Teacher Meeting</option>
                <option value="general" selected>General</option>
            </select>`)}
        ${Components.formField('Start Date', '<input class="form-input-custom" type="date" id="evStart">')}
        ${Components.formField('End Date', '<input class="form-input-custom" type="date" id="evEnd">')}
    `;
    Components.showModal('Add School Event', body, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveSchoolEvent()">Save Event</button>
    `);
}

async function saveSchoolEvent() {
    const title = document.getElementById('evTitle').value.trim();
    const description = document.getElementById('evDesc').value.trim();
    const eventType = document.getElementById('evType').value;
    const startDate = document.getElementById('evStart').value;
    const endDate = document.getElementById('evEnd').value || startDate;

    if (!title || !startDate) {
        alert('Event Title and Start Date are required.');
        return;
    }

    try {
        const res = await API.events.create({ title, description, eventType, startDate, endDate });
        if (res && res.error) {
            alert('Error: ' + res.error);
            return;
        }
        closeModal();
        const contentArea = document.getElementById('contentArea');
        if (contentArea) contentArea.innerHTML = await renderCalendarEventsPage();
        Components.showNotification('Event added to school calendar.', 'success');
    } catch(e) {
        alert('Failed to save event: ' + (e.message || ''));
    }
}

async function deleteSchoolEvent(id) {
    if (!confirm('Are you sure you want to delete this event?')) return;
    try {
        await API.events.delete(id);
        const contentArea = document.getElementById('contentArea');
        if (contentArea) contentArea.innerHTML = await renderCalendarEventsPage();
        Components.showNotification('Event deleted.', 'info');
    } catch(e) {
        alert('Failed to delete event.');
    }
}

/* ══════════════════════════════════════════════════════════════
   ARCHIVED STUDENTS — View & Restore
══════════════════════════════════════════════════════════════ */
async function showArchivedStudentsModal() {
    Components.showModal(
        '<i class="bi bi-archive"></i> Archived Students',
        '<div style="text-align:center;padding:30px">⏳ Loading archived students…</div>',
        '<button class="btn btn-outline" onclick="closeModal()">Close</button>'
    );
    await _renderArchivedStudentsList();
}

async function _renderArchivedStudentsList() {
    const modalBody = document.querySelector('#appModal .modal-body');
    if (!modalBody) return;

    try {
        // Fetch students with inactive status (soft-deleted / archived)
        const res = await API.students.getAll({ includeInactive: 'true' });
        const all = Array.isArray(res) ? res : (res && res.data ? res.data : []);
        const archived = all.filter(s => s.status === 'inactive');

        if (archived.length === 0) {
            modalBody.innerHTML = `
                <div style="text-align:center;padding:40px;color:var(--text-muted)">
                    <div style="font-size:48px;margin-bottom:12px">📂</div>
                    <h4>No archived students</h4>
                    <p style="font-size:13px;margin-top:4px">When you archive a student, they'll appear here and can be restored.</p>
                </div>`;
            return;
        }

        const rows = archived.map(s => `
            <tr>
                <td>${Components.userCell(s.name, s.phone || '—')}</td>
                <td><span class="badge badge-primary">${s.class || '—'}</span></td>
                <td style="font-size:12px;color:var(--text-muted)">${s.admission_no || s.admissionNo || '—'}</td>
                <td>
                    <button class="btn btn-success btn-sm" onclick="confirmRestoreStudent(${s.id}, '${s.name.replace(/'/g,"\\'")}')">
                        <i class="bi bi-arrow-counterclockwise"></i> Restore
                    </button>
                </td>
            </tr>`).join('');

        modalBody.innerHTML = `
        <div style="padding:8px">
            <p style="font-size:13px;color:var(--text-muted);margin-bottom:12px">
                <i class="bi bi-info-circle"></i>
                ${archived.length} archived student${archived.length !== 1 ? 's' : ''}.
                Restoring re-activates their account and login access.
                Their attendance, marks, and fee records were always preserved.
            </p>
            <div style="max-height:380px;overflow-y:auto">
                <table class="data-table" style="font-size:13px">
                    <thead><tr><th>Student</th><th>Class</th><th>Admission No</th><th>Action</th></tr></thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        </div>`;

    } catch(err) {
        modalBody.innerHTML = `<p style="color:var(--danger);padding:16px"><i class="bi bi-exclamation-triangle"></i> Failed to load: ${err.message}</p>`;
    }
}

async function confirmRestoreStudent(id, name) {
    try {
        const res = await API.students.restore(id);
        if (res && res.error) {
            Components.showNotification('Failed to restore: ' + res.error, 'error');
            return;
        }
        Components.showNotification(`Student "${name}" restored successfully!`, 'success');
        // Invalidate cache so main list refreshes
        _saStudents = null;
        // Refresh the archived list in the modal
        await _renderArchivedStudentsList();
    } catch(e) {
        Components.showNotification('Failed to restore student', 'error');
    }
}
