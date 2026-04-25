/**
 * ============================================
 * TEACHER.JS - Teacher Dashboard
 * Classes, schedule, homework, quick actions
 * ============================================
 */

registerPage('teacher-dashboard', function (tab) {
    if (tab === 'classes') return renderTeacherClasses();
    if (tab === 'homework') return renderHomeworkManagement();
    return renderTeacherDashboard();
});

function getTeacherData() {
    const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
    const teacher = MockData.teachers.find(t => t.id === Number(user.id)) || MockData.teachers[0];
    return { user, teacher };
}

function renderTeacherDashboard() {
    const { teacher } = getTeacherData();
    const teacherClasses = teacher.classes || [];
    const totalStudents = MockData.students.filter(s => teacherClasses.includes(s.class)).length;
    const presentToday = MockData.attendance.records.filter(r => teacherClasses.includes(r.class) && r.present).length;
    const totalToday = MockData.attendance.records.filter(r => teacherClasses.includes(r.class)).length;
    const pendingHomework = MockData.homework.filter(h => h.status !== 'completed').length;

    const html = `
    <!-- Stats -->
    <div class="stats-grid">
        ${Components.statCard({ title: 'My Classes', value: teacherClasses.length, icon: 'journal-bookmark', iconBg: 'var(--primary-light)', iconColor: 'var(--primary)', accentColor: 'var(--primary)' })}
        ${Components.statCard({ title: 'Total Students', value: totalStudents, icon: 'people-fill', iconBg: 'var(--info-light)', iconColor: 'var(--info)', accentColor: 'var(--info)' })}
        ${Components.statCard({ title: 'Present Today', value: `${presentToday}/${totalToday}`, icon: 'calendar-check', iconBg: 'var(--success-light)', iconColor: 'var(--success)', accentColor: 'var(--success)' })}
        ${Components.statCard({ title: 'Pending Homework', value: pendingHomework, icon: 'book', iconBg: 'var(--warning-light)', iconColor: 'var(--warning)', accentColor: 'var(--warning)' })}
    </div>

    <div class="grid-2" style="margin-bottom:24px">
        <!-- Today's Schedule -->
        <div class="content-card">
            <div class="card-header">
                <h3>Today's Schedule</h3>
                <span class="badge badge-info"><i class="bi bi-calendar3"></i>&nbsp; ${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}</span>
            </div>
            <div class="card-body">
                ${MockData.schedule.map(s => `
                <div class="schedule-item" style="${s.subject === 'Free Period' || s.subject === 'Lunch Break' ? 'opacity:0.6' : ''}">
                    <span class="schedule-time">${s.time}</span>
                    <div class="schedule-content">
                        <h4>${s.subject}</h4>
                        <p>${s.class !== '-' ? `Class ${s.class} · ${s.room}` : s.room !== '-' ? s.room : ''}</p>
                    </div>
                    ${s.class !== '-' ? `<span class="badge badge-primary">${s.class}</span>` : ''}
                </div>`).join('')}
            </div>
        </div>

        <!-- Quick Actions & Homework -->
        <div style="display:flex;flex-direction:column;gap:20px">
            <!-- Quick Actions -->
            <div class="content-card">
                <div class="card-header"><h3>Quick Actions</h3></div>
                <div class="card-body">
                    <div class="quick-actions">
                        <div class="quick-action-item" onclick="navigateTo('attendance')">
                            <i class="bi bi-calendar-check"></i>
                            <span>Mark Attendance</span>
                        </div>
                        <div class="quick-action-item" onclick="navigateTo('marks')">
                            <i class="bi bi-clipboard-data"></i>
                            <span>Upload Marks</span>
                        </div>
                        <div class="quick-action-item" onclick="showHomeworkModal()">
                            <i class="bi bi-book"></i>
                            <span>Assign Homework</span>
                        </div>
                        <div class="quick-action-item" onclick="navigateTo('reports')">
                            <i class="bi bi-graph-up"></i>
                            <span>View Reports</span>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Recent Homework -->
            <div class="content-card">
                <div class="card-header">
                    <h3>Recent Homework</h3>
                    <button class="btn btn-primary btn-sm" onclick="showHomeworkModal()">
                        <i class="bi bi-plus-lg"></i> Assign
                    </button>
                </div>
                <div class="card-body">
                    ${MockData.homework.slice(0, 3).map(hw => `
                    <div class="homework-item">
                        <h4>${hw.title}</h4>
                        <p>${hw.subject} · Class ${hw.class}</p>
                        <div class="homework-meta">
                            <span><i class="bi bi-calendar"></i> Due: ${hw.dueDate}</span>
                            <span><i class="bi bi-people"></i> ${hw.submitted}/${hw.total} submitted</span>
                            ${Components.statusBadge(hw.status)}
                        </div>
                    </div>`).join('')}
                </div>
            </div>
        </div>
    </div>

    <!-- Class Performance -->
    <div class="content-card" style="margin-bottom:24px">
        <div class="card-header"><h3>Class Performance Overview</h3></div>
        <div class="card-body">
            <div class="chart-container">
                <canvas id="classPerformanceChart"></canvas>
            </div>
        </div>
    </div>`;

    setTimeout(() => {
        const classData = teacherClasses.map(cls => {
            const students = MockData.marks.filter(m => m.class === cls);
            return students.length ? Math.round(students.reduce((sum, s) => sum + s.percentage, 0) / students.length) : 0;
        });

        Components.createChart('classPerformanceChart', {
            type: 'bar',
            data: {
                labels: teacherClasses.map(c => 'Class ' + c),
                datasets: [{
                    label: 'Avg. Percentage',
                    data: classData,
                    backgroundColor: ['rgba(99, 102, 241, 0.7)', 'rgba(139, 92, 246, 0.7)', 'rgba(6, 182, 212, 0.7)'],
                    borderRadius: 8
                }]
            },
            options: {
                responsive: true, maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { y: { beginAtZero: true, max: 100 }, x: {} }
            }
        });
    }, 100);

    return html;
}

function renderTeacherClasses() {
    const { teacher } = getTeacherData();
    const classes = teacher.classes || [];
    
    return `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px">
        <h2 style="font-size:20px;font-weight:700">My Assigned Classes</h2>
        <button class="btn btn-primary" onclick="navigateTo('marks')"><i class="bi bi-plus-lg"></i> Manage Exams</button>
    </div>
    
    <div class="stats-grid" style="grid-template-columns: repeat(auto-fill, minmax(320px, 1fr))">
        ${classes.map(cls => {
        const students = MockData.students.filter(s => s.class === cls);
        const avgMarks = students.length ? Math.round(students.reduce((sum, s) => sum + s.avgMarks, 0) / students.length) : 0;
        const avgAtt = students.length ? Math.round(students.reduce((sum, s) => sum + s.attendance, 0) / students.length) : 0;
        const subjects = MockData.classSubjects[cls] || [];
        
        return `
            <div class="content-card">
                <div class="card-body" style="padding:24px">
                    <div style="display:flex;align-items:center;gap:12px;margin-bottom:16px">
                        <div style="width:48px;height:48px;border-radius:12px;background:var(--primary-light);display:flex;align-items:center;justify-content:center">
                            <i class="bi bi-journal-bookmark" style="font-size:20px;color:var(--primary)"></i>
                        </div>
                        <div style="flex:1">
                            <h3 style="font-size:18px;font-weight:700">Class ${cls}</h3>
                            <p style="font-size:13px;color:var(--text-muted)">${subjects.length} Subjects Assigned</p>
                        </div>
                        <button class="btn btn-outline btn-sm" style="padding:6px" onclick="showManageClassSubjectsModal('${cls}')" title="Manage Subjects">
                            <i class="bi bi-gear" style="font-size:16px"></i>
                        </button>
                    </div>
                    
                    <div style="margin-bottom:16px;display:flex;flex-wrap:wrap;gap:4px">
                        ${subjects.map(s => `<span class="badge badge-outline" style="font-size:10px">${s}</span>`).join('')}
                        ${subjects.length === 0 ? '<span style="font-size:11px;color:var(--danger)">No subjects mapped yet</span>' : ''}
                    </div>

                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:16px">
                        <div style="padding:10px;background:var(--bg-hover);border-radius:8px;text-align:center">
                            <div style="font-size:20px;font-weight:700;color:var(--primary)">${students.length}</div>
                            <div style="font-size:11px;color:var(--text-muted)">Students</div>
                        </div>
                        <div style="padding:10px;background:var(--bg-hover);border-radius:8px;text-align:center">
                            <div style="font-size:20px;font-weight:700;color:var(--success)">${avgAtt}%</div>
                            <div style="font-size:11px;color:var(--text-muted)">Attendance</div>
                        </div>
                    </div>
                    
                    <div style="display:flex;gap:8px">
                        <button class="btn btn-primary btn-sm" style="flex:1" onclick="navigateTo('attendance')">
                            <i class="bi bi-calendar-check"></i> Attendance
                        </button>
                        <button class="btn btn-outline btn-sm" style="flex:1" onclick="navigateTo('marks')">
                            <i class="bi bi-clipboard-data"></i> Marks
                        </button>
                    </div>
                </div>
            </div>`;
    }).join('')}
    </div>`;
}

function showManageClassSubjectsModal(clsName) {
    const currentSubjects = MockData.classSubjects[clsName] || [];
    const allSubjects = MockData.subjects;

    const body = `
        <p style="font-size:13px;color:var(--text-muted);margin-bottom:12px">Select subjects to map to <strong>Class ${clsName}</strong>.</p>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px" id="classSubjectMapper">
            ${allSubjects.map(s => `
                <label style="display:flex;align-items:center;gap:10px;padding:8px;background:var(--bg-hover);border-radius:8px;cursor:pointer">
                    <input type="checkbox" value="${s}" ${currentSubjects.includes(s) ? 'checked' : ''} class="cls-sub-check" style="width:16px;height:16px">
                    <span style="font-size:13px">${s}</span>
                </label>
            `).join('')}
        </div>
    `;

    Components.showModal(`Manage Subjects: Class ${clsName}`, body, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveClassSubjects('${clsName}')">Save Changes</button>
    `);
}

function saveClassSubjects(clsName) {
    const selectedFields = document.querySelectorAll('.cls-sub-check:checked');
    const selected = Array.from(selectedFields).map(i => i.value);
    MockData.classSubjects[clsName] = selected;
    closeModal();
    navigateTo('teacher-dashboard', 'classes');
}

function renderHomeworkManagement() {
    return `
    <div class="content-card">
        <div class="card-header">
            <h3>All Homework Assignments</h3>
            <button class="btn btn-primary btn-sm" onclick="showHomeworkModal()">
                <i class="bi bi-plus-lg"></i> Assign New
            </button>
        </div>
        <div class="card-body" style="padding:0">
            <div class="table-wrapper">
                <table class="data-table">
                    <thead><tr><th>Title</th><th>Subject</th><th>Class</th><th>Due Date</th><th>Submissions</th><th>Status</th><th>Actions</th></tr></thead>
                    <tbody>
                        ${MockData.homework.map(hw => `
                        <tr>
                            <td><strong>${hw.title}</strong></td>
                            <td><span class="badge badge-info">${hw.subject}</span></td>
                            <td><span class="badge badge-primary">${hw.class}</span></td>
                            <td>${hw.dueDate}</td>
                            <td>
                                <div style="display:flex;align-items:center;gap:8px">
                                    <span>${hw.submitted}/${hw.total}</span>
                                    ${Components.progressBar(Math.round(hw.submitted / hw.total * 100), 'var(--primary)')}
                                </div>
                            </td>
                            <td>${Components.statusBadge(hw.status)}</td>
                            <td>${Components.actionButtons([
        { icon: 'eye', onclick: `alert('View submissions')`, title: 'View' },
        { icon: 'pencil', onclick: `alert('Edit homework')`, title: 'Edit' },
    ])}</td>
                        </tr>`).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    </div>`;
}

function showHomeworkModal() {
    const { teacher } = getTeacherData();
    const teacherClasses = teacher.classes || [];
    
    const body = `
        ${Components.formField('Title', '<input class="form-input-custom" id="hwTitle" placeholder="Homework title">')}
        ${Components.formField('Subject', `<select class="form-input-custom" id="hwSubject">${MockData.subjects.map(s => `<option>${s}</option>`).join('')}</select>`)}
        ${Components.formField('Class', `<select class="form-input-custom" id="hwClass">${teacherClasses.map(c => `<option>${c}</option>`).join('')}</select>`)}
        ${Components.formField('Description', '<textarea class="form-input-custom" id="hwDesc" rows="3" placeholder="Homework description..."></textarea>')}
        ${Components.formField('Due Date', '<input class="form-input-custom" type="date" id="hwDate">')}
    `;
    Components.showModal('Assign Homework', body, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="closeModal()"><i class="bi bi-send"></i> Assign</button>
    `);
}
