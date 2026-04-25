/**
 * ============================================
/**
 * ============================================
 * SCHOOL-ADMIN.JS - School Admin Dashboard
 * Students, teachers, classes, announcements
 * ============================================
 */

registerPage('schooladmin-dashboard', function (tab) {
    if (tab === 'students') return renderStudentManagement();
    if (tab === 'teachers') return renderTeacherManagement();
    if (tab === 'classes') return renderClassManagement();
    if (tab === 'subjects') return renderSubjectManagement();
    if (tab === 'announcements') return renderAnnouncementsPage();
    if (tab === 'accounts') return renderSchoolUserAccountsPage();
    return renderSchoolAdminDashboard();
});

function renderSchoolAdminDashboard() {
    const myFees = getMyFees();
    const myStudents = getMyStudents();
    const myTeachers = getMyTeachers();
    const totalFees = myFees.reduce((sum, f) => sum + f.totalFee, 0);
    const paidFees = myFees.reduce((sum, f) => sum + f.paid, 0);
    const dueFees = totalFees - paidFees;
    const presentToday = MockData.attendance.records.filter(r => r.present).length;
    const totalToday = MockData.attendance.records.length;
    const attendancePct = totalToday > 0 ? Math.round((presentToday / totalToday) * 100) : 0;

    const html = `
    <!-- Stats -->
    <div class="stats-grid">
        ${Components.statCard({ title: 'Total Students', value: myStudents.length, change: '+5 this month', icon: 'people-fill', iconBg: 'var(--primary-light)', iconColor: 'var(--primary)', accentColor: 'var(--primary)' })}
        ${Components.statCard({ title: 'Total Teachers', value: myTeachers.length, icon: 'person-workspace', iconBg: 'var(--info-light)', iconColor: 'var(--info)', accentColor: 'var(--info)' })}
        ${Components.statCard({ title: 'Fees Collected', value: formatCurrency(paidFees), change: `${formatCurrency(dueFees)} due`, changeDir: 'down', icon: 'cash-coin', iconBg: 'var(--success-light)', iconColor: 'var(--success)', accentColor: 'var(--success)' })}
        ${Components.statCard({ title: 'Today\'s Attendance', value: attendancePct + '%', change: `${presentToday}/${totalToday} present`, icon: 'calendar-check', iconBg: 'var(--warning-light)', iconColor: 'var(--warning)', accentColor: 'var(--warning)' })}
    </div>

    <div class="grid-2" style="margin-bottom:24px">
        <!-- Attendance Chart -->
        <div class="content-card">
            <div class="card-header">
                <h3>Attendance Trend (30 Days)</h3>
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
                <ul class="activity-list">
                    <li class="activity-item">
                        <div class="activity-icon" style="background:var(--success-light);color:var(--success)"><i class="bi bi-person-plus"></i></div>
                        <div class="activity-content"><h4>New student enrolled</h4><p>Ananya Singh joined Class 10-A</p></div>
                        <span class="activity-time">2 min ago</span>
                    </li>
                    <li class="activity-item">
                        <div class="activity-icon" style="background:var(--primary-light);color:var(--primary)"><i class="bi bi-cash"></i></div>
                        <div class="activity-content"><h4>Fee payment received</h4><p>₹45,000 from Priya Patel (Class 10-B)</p></div>
                        <span class="activity-time">15 min ago</span>
                    </li>
                    <li class="activity-item">
                        <div class="activity-icon" style="background:var(--warning-light);color:var(--warning)"><i class="bi bi-exclamation-triangle"></i></div>
                        <div class="activity-content"><h4>Attendance alert</h4><p>3 students absent in Class 10-B today</p></div>
                        <span class="activity-time">1 hour ago</span>
                    </li>
                    <li class="activity-item">
                        <div class="activity-icon" style="background:var(--info-light);color:var(--info)"><i class="bi bi-file-check"></i></div>
                        <div class="activity-content"><h4>Exam results published</h4><p>Mid-Term exam results are now available</p></div>
                        <span class="activity-time">2 hours ago</span>
                    </li>
                    <li class="activity-item">
                        <div class="activity-icon" style="background:var(--danger-light);color:var(--danger)"><i class="bi bi-megaphone"></i></div>
                        <div class="activity-content"><h4>New announcement</h4><p>Annual Sports Day on March 5</p></div>
                        <span class="activity-time">3 hours ago</span>
                    </li>
                </ul>
            </div>
        </div>

        <!-- Announcements -->
        <div class="content-card">
            <div class="card-header">
                <h3>Announcements</h3>
                <button class="btn btn-primary btn-sm" onclick="showAnnouncementModal()">
                    <i class="bi bi-plus-lg"></i> New
                </button>
            </div>
            <div class="card-body">
                ${MockData.announcements.slice(0, 4).map(a => Components.announcement(a)).join('')}
            </div>
        </div>
    </div>

    <!-- Top Performers -->
    <div class="content-card">
        <div class="card-header"><h3>Top Performers</h3></div>
        <div class="card-body">
            ${MockData.marks.sort((a, b) => b.percentage - a.percentage).slice(0, 5).map((m, i) => `
            <div class="top-performer">
                <div class="rank-badge ${i === 0 ? 'gold' : i === 1 ? 'silver' : i === 2 ? 'bronze' : 'default'}">${i + 1}</div>
                ${Components.userCell(m.studentName, `Class ${m.class}`)}
                <div class="performer-score">${m.percentage}%</div>
            </div>`).join('')}
        </div>
    </div>`;

    setTimeout(() => initSchoolAdminCharts(), 50);
    return html;
}

function initSchoolAdminCharts() {
    Components.createChart('attendanceTrendChart', {
        type: 'line',
        data: {
            labels: Array.from({ length: 30 }, (_, i) => i + 1),
            datasets: [{
                label: 'Attendance %',
                data: MockData.attendanceTrend,
                borderColor: '#6366F1',
                backgroundColor: 'rgba(99, 102, 241, 0.08)',
                borderWidth: 2,
                fill: true,
                tension: 0.4,
                pointRadius: 2
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: { min: 70, max: 100 },
                x: { title: { display: true, text: 'Days' } }
            }
        }
    });

    const paidCount = MockData.fees.filter(f => f.status === 'paid').length;
    const partialCount = MockData.fees.filter(f => f.status === 'partial').length;
    const unpaidCount = MockData.fees.filter(f => f.status === 'unpaid').length;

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

function renderStudentManagement() {
    return `
    <div class="content-card">
        <div class="card-header">
            <h3>All Students</h3>
            <div style="display:flex;gap:8px">
                <select class="filter-select" onchange="filterStudentsByClass(this.value)">
                    <option value="">All Classes</option>
                    ${getMyClasses().map(c => `<option value="${c}">${c}</option>`).join('')}
                </select>
                <button class="btn btn-primary btn-sm" onclick="showAddStudentModal()">
                    <i class="bi bi-plus-lg"></i> Add Student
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
                        ${getMyStudents().map(s => `
                        <tr data-class="${s.class}">
                            <td>${Components.userCell(s.name, s.email, s.avatar)}</td>
                            <td><span class="badge badge-primary">${s.class}</span></td>
                            <td>${s.roll}</td>
                            <td>${s.guardian}</td>
                            <td>
                                <div style="display:flex;align-items:center;gap:8px">
                                    <span>${s.attendance}%</span>
                                    ${Components.progressBar(s.attendance, s.attendance >= 90 ? 'var(--success)' : s.attendance >= 75 ? 'var(--warning)' : 'var(--danger)')}
                                </div>
                            </td>
                            <td><strong>${s.avgMarks}%</strong></td>
                            <td>${Components.statusBadge(s.status)}</td>
                            <td>
                                ${Components.actionButtons([
        { icon: 'eye', onclick: `viewStudentProfile(${s.id})`, title: 'View' },
        { icon: 'pencil', onclick: `editStudent(${s.id})`, title: 'Edit' },
        { icon: 'arrow-left-right', onclick: `transferStudent(${s.id})`, title: 'Transfer Class' },
    ])}
                            </td>
                        </tr>`).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    </div>`;
}

function renderTeacherManagement() {
    return `
    <div class="content-card">
        <div class="card-header">
            <h3>All Staff / Teachers</h3>
            <button class="btn btn-primary btn-sm" onclick="showAddTeacherModal()">
                <i class="bi bi-plus-lg"></i> Add Staff
            </button>
        </div>
        <div class="card-body" style="padding:0">
            <div class="table-wrapper">
                <table class="data-table">
                    <thead>
                        <tr><th>Staff Name</th><th>Type</th><th>Dept / Subject</th><th>Classes</th><th>Experience</th><th>Status</th><th>Actions</th></tr>
                    </thead>
                    <tbody>
                        ${getMyTeachers().map(t => `
                        <tr>
                            <td>${Components.userCell(t.name, t.email, t.avatar)}</td>
                            <td>${Components.badge(t.staffType === 'teaching' ? 'Teaching' : 'Non-Teaching', t.staffType === 'teaching' ? 'primary' : 'warning')}</td>
                            <td><span class="badge badge-info">${t.department || t.subject}</span></td>
                            <td>${(t.classes || []).includes('All') ? '<span class="badge badge-outline">All</span>' : (t.classes || []).map(c => `<span class="badge badge-primary" style="margin-right:4px">${c}</span>`).join('')}</td>
                            <td>${t.experience}</td>
                            <td>${Components.statusBadge(t.status)}</td>
                            <td>
                                ${Components.actionButtons([
                                    { icon: 'eye', onclick: `viewTeacherProfile(${t.id})`, title: 'View' },
                                    { icon: 'pencil', onclick: `editTeacher(${t.id})`, title: 'Edit' },
                                ])}
                            </td>
                        </tr>`).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    </div>`;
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

function renderAnnouncementsPage() {
    return `
    <div class="content-card">
        <div class="card-header">
            <h3>All Announcements</h3>
            <button class="btn btn-primary btn-sm" onclick="showAnnouncementModal()">
                <i class="bi bi-plus-lg"></i> New Announcement
            </button>
        </div>
        <div class="card-body">
            ${MockData.announcements.map(a => Components.announcement(a)).join('')}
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
                ${Components.formField('Class *', `<select class="form-input-custom" id="newStudentClass">${getMyClasses().map(c => `<option>${c}</option>`).join('')}</select>`)}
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

    const newId = Math.max(...MockData.students.map(s => s.id), 0) + 1;
    const admNo = 'ADM-' + new Date().getFullYear() + '-' + String(newId).padStart(3, '0');

    const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
    

    let studentRecord = {
        id: newId,
        name,
        email: phone + '@student.school.com',
        phone, class: cls,
        roll: roll || String(newId).padStart(3, '0'),
        gender, dob: dob || '', guardian, guardianPhone, address, bloodGroup,
        status: 'active', attendance: 100, avgMarks: 0, admissionNo: admNo, avatar};

    if (typeof DB !== 'undefined' && DB_READY) {
        const created = await DB.students.create(studentRecord);
        if (created) studentRecord = created;
    }
    MockData.students.push(studentRecord);

    // Add attendance record
    MockData.attendance.records.push({ studentId: newId, name, class: cls, present: true });

    // Handle Fee Setup
    const defaultFees = { academic: 40000, books: 3000, uniform: 1500, sports: 500 };
    const structure = (MockData.classFees && MockData.classFees[cls]) ? MockData.classFees[cls] : defaultFees;
    
    // Academic Fee with discount applied, clamped to 0 mapping
    const finalAcademic = Math.max(0, structure.academic - discount);
    const books = structure.books;
    const uniform = structure.uniform;
    const sports = structure.sports;
    const totalFee = finalAcademic + books + uniform + sports;
    
    let feeRecord = {
        id: Math.max(...MockData.fees.map(f => f.id), 0) + 1,
        studentId: studentRecord.id || newId,
        studentName: name,
        class: cls,
        totalFee: totalFee,
        paid: 0,
        due: totalFee,
        status: 'unpaid',
        date: '-',
        receipt: '-',
        remarks: 'Initial Enrollment',
        breakdown: { baseAcademic: structure.academic, discount, finalAcademic, books, uniform, sports }
    };

    if (typeof DB !== 'undefined' && DB_READY) {
        await DB.fees.upsert(feeRecord);
    }
    MockData.fees.push(feeRecord);

    if (typeof persistMockData === 'function') persistMockData();

    closeModal();
    // Refresh student table if open
    const contentArea = document.getElementById('contentArea');
    if (contentArea && document.getElementById('studentsTable')) {
        contentArea.innerHTML = renderStudentManagement();
    }
    Components.showModal('Student Added!', `
        <div style="text-align:center;padding:8px">
            <div style="width:56px;height:56px;border-radius:50%;background:var(--success-light);display:inline-flex;align-items:center;justify-content:center;font-size:24px;color:var(--success);margin-bottom:12px"><i class="bi bi-check-lg"></i></div>
            <h3>${name}</h3>
            <p style="color:var(--text-muted);font-size:13px">Class ${cls} · Adm No: ${admNo}</p>
        </div>
        <div style="background:linear-gradient(135deg,#f0f4ff,#f5f0ff);border-radius:10px;padding:14px;margin-top:12px">
            <p style="font-size:12px;font-weight:700;color:var(--text-secondary);margin-bottom:8px"><i class="bi bi-key-fill" style="color:var(--primary)"></i> &nbsp;Login Credentials (auto-generated)</p>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px" id="studentCredBox">Loading...</div>
        </div>
    `, '<button class="btn btn-primary" onclick="closeModal(); navigateTo(\'students\');">Done</button>');

    // Create credentials after modal renders
    const schoolName = user.school || 'School';
    AuthStore.addStudent({ name, cls }).then(cred => {
        const credBox = document.getElementById('studentCredBox');
        if (credBox && cred) credBox.innerHTML = `
            <div style="background:#fff;border-radius:8px;padding:10px;border:1px solid var(--border-light)">
                <div style="font-size:11px;color:var(--text-muted)">User ID</div>
                <div style="font-size:13px;font-weight:700;color:var(--primary)">${cred.userId}</div>
            </div>
            <div style="background:#fff;border-radius:8px;padding:10px;border:1px solid var(--border-light)">
                <div style="font-size:11px;color:var(--text-muted)">Password</div>
                <div style="font-size:13px;font-weight:700;color:var(--primary)">${cred.password}</div>
            </div>`;
        else if (credBox) credBox.innerHTML = '<p style="color:var(--text-muted)">Credentials generated.</p>';
    });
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
    const checkedClasses = [...document.querySelectorAll('.teacher-class-check:checked')].map(cb => cb.value);

    if (!name || !dept) {
        if (!name) document.getElementById('newTeacherName').style.borderColor = 'var(--danger)';
        if (!dept) document.getElementById('newTeacherDept').style.borderColor = 'var(--danger)';
        return;
    }

    const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
    
    const schoolName = user.school || 'School';

    const newId = Math.max(...MockData.teachers.map(t => t.id), 0) + 1;
    let teacherRecord = {
        id: newId, name, email, staffType: type, department: dept, subject: dept,
        qualification: qual || '-', experience: exp || '-',
        classes: checkedClasses, status: 'active', avatar};

    if (typeof DB !== 'undefined' && DB_READY) {
        const created = await DB.teachers.create(teacherRecord);
        if (created) teacherRecord = created;
    }
    MockData.teachers.push(teacherRecord);

    // Create teacher credentials
    AuthStore.addTeacher({ name, email }).then(cred => {
        closeModal();
        const contentArea = document.getElementById('contentArea');
        if (contentArea) contentArea.innerHTML = renderTeacherManagement();
        
        Components.showModal('Staff Added!', `
            <div style="text-align:center;padding:8px">
                <div style="width:56px;height:56px;border-radius:50%;background:var(--success-light);display:inline-flex;align-items:center;justify-content:center;font-size:24px;color:var(--success);margin-bottom:12px"><i class="bi bi-check-lg"></i></div>
                <h3 style="margin-bottom:4px">${name}</h3>
                <p style="color:var(--text-muted);font-size:13px">${dept} (${type === 'teaching' ? 'Teaching' : 'Non-Teaching'})</p>
            </div>
            <div style="background:linear-gradient(135deg,#f0f4ff,#f5f0ff);border-radius:10px;padding:14px;margin-top:12px">
                <p style="font-size:12px;font-weight:700;color:var(--text-secondary);margin-bottom:8px"><i class="bi bi-key-fill" style="color:var(--primary)"></i> &nbsp;Login Credentials</p>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
                    <div style="background:#fff;border-radius:8px;padding:10px;border:1px solid var(--border-light)">
                        <div style="font-size:11px;color:var(--text-muted)">User ID</div>
                        <div style="font-size:13px;font-weight:700;color:var(--primary)">${cred ? cred.userId : '-'}</div>
                    </div>
                    <div style="background:#fff;border-radius:8px;padding:10px;border:1px solid var(--border-light)">
                        <div style="font-size:11px;color:var(--text-muted)">Password</div>
                        <div style="font-size:13px;font-weight:700;color:var(--primary)">${cred ? cred.password : '-'}</div>
                    </div>
                </div>
            </div>
        `, '<button class="btn btn-primary" onclick="closeModal();">Done</button>');
    });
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
    const s = MockData.students.find(st => st.id === id);
    if (!s) return;
    const marks = MockData.marks.find(m => m.studentId === id);
    const fee = MockData.fees.find(f => f.studentId === id);
    Components.showModal(s.name, `
        <div class="profile-header" style="padding:0 0 16px 0">
            <div class="profile-avatar">${s.avatar ? `<img src="${s.avatar}" style="width:100%;height:100%;object-fit:cover">` : s.name.charAt(0)}</div>
            <div class="profile-info">
                <h2>${s.name}</h2>
                <span class="role-badge">Class ${s.class} | Roll: ${s.roll}</span>
                <p>${s.email} · ${s.phone}</p>
            </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px">
            <div style="padding:12px;background:var(--bg-hover);border-radius:8px">
                <span style="font-size:12px;color:var(--text-muted)">Attendance</span>
                <div style="font-size:20px;font-weight:700">${s.attendance}%</div>
            </div>
            <div style="padding:12px;background:var(--bg-hover);border-radius:8px">
                <span style="font-size:12px;color:var(--text-muted)">Avg. Marks</span>
                <div style="font-size:20px;font-weight:700">${s.avgMarks}%</div>
            </div>
            <div style="padding:12px;background:var(--bg-hover);border-radius:8px">
                <span style="font-size:12px;color:var(--text-muted)">Guardian</span>
                <div style="font-size:14px;font-weight:600">${s.guardian}</div>
            </div>
            <div style="padding:12px;background:var(--bg-hover);border-radius:8px">
                <span style="font-size:12px;color:var(--text-muted)">Fee Status</span>
                <div>${fee ? Components.statusBadge(fee.status) : '-'}</div>
            </div>
        </div>
    `, '<button class="btn btn-outline" onclick="closeModal()">Close</button>');
}

function viewTeacherProfile(id) {
    const t = MockData.teachers.find(tr => tr.id === id);
    if (!t) return;
    Components.showModal(t.name, `
        <div class="profile-header" style="padding:0 0 16px 0">
            <div class="profile-avatar">${t.avatar ? `<img src="${t.avatar}" style="width:100%;height:100%;object-fit:cover">` : t.name.charAt(0)}</div>
            <div class="profile-info">
                <h2>${t.name}</h2>
                <div style="display:flex;gap:4px;margin-top:4px">
                    <span class="role-badge"><i class="bi bi-tag"></i> ${t.department || t.subject}</span>
                    <span class="badge ${t.staffType === 'teaching' ? 'badge-primary' : 'badge-warning'}">${t.staffType === 'teaching' ? 'Teaching' : 'Non-Teaching'}</span>
                </div>
                <p style="margin-top:8px">${t.email || 'No email'} · ${t.phone || 'No phone'}</p>
            </div>
        </div>
        <div style="margin-top:12px">
            <div style="padding:12px;background:var(--bg-hover);border-radius:8px;margin-bottom:8px">
                <span style="font-size:12px;color:var(--text-muted)">Assigned Classes</span>
                <div style="margin-top:4px">${(t.classes || []).includes('All') ? '<span class="badge badge-outline">All Classes (PE/Dance/Arts)</span>' : (t.classes || []).map(c => `<span class="badge badge-primary" style="margin-right:4px">${c}</span>`).join('')}</div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
                <div style="padding:12px;background:var(--bg-hover);border-radius:8px">
                    <span style="font-size:12px;color:var(--text-muted)">Experience</span>
                    <div style="font-size:14px;font-weight:600">${t.experience}</div>
                </div>
                <div style="padding:12px;background:var(--bg-hover);border-radius:8px">
                    <span style="font-size:12px;color:var(--text-muted)">Qualification</span>
                    <div style="font-size:14px;font-weight:600">${t.qualification}</div>
                </div>
            </div>
        </div>
    `, '<button class="btn btn-outline" onclick="closeModal()">Close</button>');
}

function editStudent(id) {
    const s = MockData.students.find(st => st.id === id);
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
    const s = MockData.students.find(st => st.id === id);
    if (!s) return;
    s.name = document.getElementById('editStudentName').value.trim() || s.name;
    s.phone = document.getElementById('editStudentPhone').value.trim();
    s.class = document.getElementById('editStudentClass').value;
    s.roll = document.getElementById('editStudentRoll').value.trim();
    s.status = document.getElementById('editStudentStatus').value;
    s.guardian = document.getElementById('editStudentGuardian').value.trim();
    s.avatar = document.getElementById('editStudentAvatarData').value;

    // Save to Supabase
    if (typeof DB !== 'undefined' && DB.students && id < 2000000000) {
        const ok = await DB.students.update(id, s);
        if (!ok) console.error('[SchoolSync] Failed to update student in Supabase:', id);
    }
    if (typeof persistMockData === 'function') persistMockData();

    closeModal();
    // Refresh student table
    const contentArea = document.getElementById('contentArea');
    if (contentArea) contentArea.innerHTML = renderStudentManagement();
}

function transferStudent(id) {
    const s = MockData.students.find(st => st.id === id);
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
    const s = MockData.students.find(st => st.id === id);
    if (!s) return;
    const newClass = document.getElementById('transferTargetClass').value;
    const oldClass = s.class;
    s.class = newClass;
    // Update attendance record class too
    const attRec = MockData.attendance.records.find(r => r.studentId === id);
    if (attRec) attRec.class = newClass;

    // Save to Supabase
    if (typeof DB !== 'undefined' && DB.students && id < 2000000000) {
        await DB.students.update(id, { class: newClass });
    }
    if (typeof persistMockData === 'function') persistMockData();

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
    `, `<button class="btn btn-primary" onclick="closeModal(); const ca=document.getElementById('contentArea'); if(ca) ca.innerHTML=renderStudentManagement();">Done</button>`);
}

function editTeacher(id) {
    const t = MockData.teachers.find(tr => tr.id === id);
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
                        <option value="teaching" ${t.staffType === 'teaching' ? 'selected' : ''}>Teaching Staff</option>
                        <option value="non-teaching" ${t.staffType === 'non-teaching' ? 'selected' : ''}>Non-Teaching Staff</option>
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
        ${Components.formField('Assigned Classes', `
            <div style="display:flex;flex-wrap:wrap;gap:8px;padding:10px;background:var(--bg-hover);border-radius:8px;border:1px solid var(--border-color)">
                <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-size:13px;width:100%;border-bottom:1px solid var(--border-light);padding-bottom:4px;margin-bottom:4px">
                    <input type="checkbox" value="All" class="edit-teacher-class-check" ${(t.classes || []).includes('All') ? 'checked' : ''}> <strong>All Classes</strong>
                </label>
                ${getMyClasses().map(c => `
                <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-size:13px;min-width:60px">
                    <input type="checkbox" value="${c}" class="edit-teacher-class-check" ${(t.classes || []).includes(c) ? 'checked' : ''}> ${c}
                </label>`).join('')}
            </div>`)}
    `;
    Components.showModal(`Edit: ${t.name}`, body, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveEditTeacher(${id})"><i class="bi bi-check-lg"></i> Save Changes</button>
    `);
}

async function saveEditTeacher(id) {
    const t = MockData.teachers.find(tr => tr.id === id);
    if (!t) return;
    t.name = document.getElementById('editTeacherName').value.trim() || t.name;
    t.email = document.getElementById('editTeacherEmail').value.trim();
    t.staffType = document.getElementById('editTeacherType').value;
    t.department = document.getElementById('editTeacherDept').value.trim();
    t.subject = t.department;
    t.status = document.getElementById('editTeacherStatus').value;
    t.qualification = document.getElementById('editTeacherQual').value.trim();
    t.experience = document.getElementById('editTeacherExp').value.trim();
    t.avatar = document.getElementById('editTeacherAvatarData').value;
    t.classes = [...document.querySelectorAll('.edit-teacher-class-check:checked')].map(cb => cb.value);

    // Save to Supabase
    if (typeof DB !== 'undefined' && DB.teachers && id < 2000000000) {
        const ok = await DB.teachers.update(id, {
            name: t.name, email: t.email, subject: t.subject,
            status: t.status, qualification: t.qualification,
            experience: t.experience, department: t.department,
            staff_type: t.staffType
        });
        if (!ok) console.error('[SchoolSync] Failed to update teacher in Supabase:', id);
    }
    if (typeof persistMockData === 'function') persistMockData();

    closeModal();
    // Refresh teacher table
    const contentArea = document.getElementById('contentArea');
    if (contentArea) contentArea.innerHTML = renderTeacherManagement();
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

// ---- Subject Management ----
function renderSubjectManagement() {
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
                        ${MockData.subjects.map(s => {
                            const assignedClasses = Object.entries(MockData.classSubjects)
                                .filter(([cls, subjs]) => subjs.includes(s.name))
                                .map(([cls]) => cls);
                            return `
                            <tr>
                                <td><strong>${s.name}</strong></td>
                                <td><code style="background:var(--bg-hover);padding:2px 6px;border-radius:4px">${s.code}</code></td>
                                <td>${Components.badge(s.type, s.type === 'Core' ? 'primary' : 'info')}</td>
                                <td>${assignedClasses.map(c => `<span class="badge badge-outline" style="margin-right:2px">${c}</span>`).join('') || '<span style="color:var(--text-muted);font-size:12px">None</span>'}</td>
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

function saveNewSubject() {
    const name = document.getElementById('subjName').value.trim();
    const code = document.getElementById('subjCode').value.trim();
    const type = document.getElementById('subjType').value;
    const selectedClasses = Array.from(document.querySelectorAll('input[name="subjClasses"]:checked')).map(cb => cb.value);

    if (!name || !code) {
        if (!name) document.getElementById('subjName').style.borderColor = 'var(--danger)';
        if (!code) document.getElementById('subjCode').style.borderColor = 'var(--danger)';
        return;
    }

    const newId = Math.max(...MockData.subjects.map(s => s.id), 0) + 1;
    MockData.subjects.push({ id: newId, name, code, type });
    
    // Assign to classes
    selectedClasses.forEach(cls => {
        if (!MockData.classSubjects[cls]) MockData.classSubjects[cls] = [];
        if (!MockData.classSubjects[cls].includes(name)) {
            MockData.classSubjects[cls].push(name);
        }
    });

    // Save & Refresh
    if (typeof persistMockData === 'function') persistMockData();
    closeModal();
    const contentArea = document.getElementById('contentArea');
    if (contentArea) contentArea.innerHTML = renderSubjectManagement();
    
    Components.showNotification('Subject created and assigned successfully!', 'success');
}

function editSubject(id) {
    const s = MockData.subjects.find(sub => sub.id === id);
    if (!s) return;

    const classes = getMyClasses();
    const assignedClasses = Object.entries(MockData.classSubjects)
        .filter(([cls, subjs]) => subjs.includes(s.name))
        .map(([cls]) => cls);

    const body = `
        ${Components.formField('Subject Name', `<input class="form-input-custom" id="editSubjName" value="${s.name}" placeholder="e.g. Physics">`)}
        ${Components.formField('Code', `<input class="form-input-custom" id="editSubjCode" value="${s.code}" placeholder="e.g. PHYS-01">`)}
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
        <p style="font-size:11px;color:var(--text-muted);margin-top:8px">Note: Renaming a subject will automatically update its mapping in all assigned classes.</p>
    `;

    Components.showModal('Edit Subject', body, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveEditedSubject(${id})">Save Changes</button>
    `);
}

function saveEditedSubject(id) {
    const s = MockData.subjects.find(sub => sub.id === id);
    if (!s) return;

    const newName = document.getElementById('editSubjName').value.trim();
    const newCode = document.getElementById('editSubjCode').value.trim();
    const newType = document.getElementById('editSubjType').value;
    const selectedClasses = Array.from(document.querySelectorAll('input[name="editSubjClasses"]:checked')).map(cb => cb.value);

    if (!newName || !newCode) return;

    const oldName = s.name;
    
    // 1. Update subject master record
    s.name = newName;
    s.code = newCode;
    s.type = newType;

    // 2. Clean old mappings and update with new assignments
    Object.keys(MockData.classSubjects).forEach(cls => {
        // Remove old name
        MockData.classSubjects[cls] = MockData.classSubjects[cls].filter(name => name !== oldName);
        
        // Add new name if class is selected
        if (selectedClasses.includes(cls)) {
            MockData.classSubjects[cls].push(newName);
        }
    });

    // Save & Refresh
    if (typeof persistMockData === 'function') persistMockData();
    closeModal();
    const contentArea = document.getElementById('contentArea');
    if (contentArea) contentArea.innerHTML = renderSubjectManagement();
    
    Components.showNotification('Subject updated successfully!', 'success');
}

function deleteSubject(id) {
    const sIndex = MockData.subjects.findIndex(sub => sub.id === id);
    if (sIndex === -1) return;

    const sName = MockData.subjects[sIndex].name;

    if (!confirm(`Are you sure you want to delete "${sName}"? This will remove it from all assigned classes.`)) return;

    // 1. Remove from master list
    MockData.subjects.splice(sIndex, 1);

    // 2. Remove from all class mappings
    Object.keys(MockData.classSubjects).forEach(cls => {
        MockData.classSubjects[cls] = MockData.classSubjects[cls].filter(name => name !== sName);
    });

    // Save & Refresh
    if (typeof persistMockData === 'function') persistMockData();
    const contentArea = document.getElementById('contentArea');
    if (contentArea) contentArea.innerHTML = renderSubjectManagement();
    
    Components.showNotification('Subject deleted successfully.', 'info');
}
