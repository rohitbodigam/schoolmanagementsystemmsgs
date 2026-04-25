/**
 * ============================================
 * ATTENDANCE.JS - Attendance Management Page
 * Mark attendance, view history, reports
 * ============================================
 */

registerPage('attendance', function () {
    return renderAttendancePage();
});

function renderAttendancePage() {
    const isStudent = currentRole === 'student';
    const isTeacher = currentRole === 'teacher';
    const records = MockData.attendance.records;
    const presentCount = records.filter(r => r.present).length;
    const absentCount = records.length - presentCount;
    const pct = Math.round((presentCount / records.length) * 100);

    const html = `
    <!-- Attendance Stats -->
    <div class="stats-grid">
        ${Components.statCard({ title: 'Present Today', value: presentCount, icon: 'check-circle', iconBg: 'var(--success-light)', iconColor: 'var(--success)', accentColor: 'var(--success)' })}
        ${Components.statCard({ title: 'Absent Today', value: absentCount, icon: 'x-circle', iconBg: 'var(--danger-light)', iconColor: 'var(--danger)', accentColor: 'var(--danger)' })}
        ${Components.statCard({ title: 'Attendance Rate', value: pct + '%', icon: 'percent', iconBg: 'var(--primary-light)', iconColor: 'var(--primary)', accentColor: 'var(--primary)' })}
        ${Components.statCard({ title: 'Total Students', value: records.length, icon: 'people', iconBg: 'var(--info-light)', iconColor: 'var(--info)', accentColor: 'var(--info)' })}
    </div>

    ${!isStudent ? `
    <!-- Mark Attendance Section -->
    <div class="content-card" style="margin-bottom:24px">
        <div class="card-header">
            <h3><i class="bi bi-calendar-check"></i>&nbsp; Mark Attendance</h3>
            <div style="display:flex;gap:8px;align-items:center">
                <select class="filter-select" id="attendanceClass" onchange="filterAttendanceClass()">
                    <option value="">All Classes</option>
                    ${getMyClasses().map(c => `<option value="${c}">${c}</option>`).join('')}
                </select>
                <input type="date" class="filter-select" id="attendanceDate" value="${new Date().toISOString().split('T')[0]}" style="padding:7px 12px" onchange="fetchAttendanceForDate()">
                <button class="btn btn-success btn-sm" onclick="saveAttendance()">
                    <i class="bi bi-check-lg"></i> Save Attendance
                </button>
            </div>
        </div>
        <div class="card-body">
            <div class="attendance-grid" id="attendanceGrid">
                ${records.map(r => `
                <div class="attendance-student ${r.present ? 'present' : 'absent'}" 
                     data-id="${r.studentId}" data-class="${r.class}"
                     onclick="toggleStudentAttendance(this, ${r.studentId})">
                    <div>
                        <div class="student-name">${r.name}</div>
                        <div style="font-size:11px;color:var(--text-muted)">${r.class}</div>
                    </div>
                    <button class="attendance-toggle ${r.present ? 'active' : ''}" id="toggle-${r.studentId}"></button>
                </div>`).join('')}
            </div>
        </div>
    </div>` : ''}

    <div class="grid-2" style="margin-bottom:24px">
        <!-- Attendance Chart -->
        <div class="content-card">
            <div class="card-header"><h3>Attendance Trend (30 Days)</h3></div>
            <div class="card-body">
                <div class="chart-container"><canvas id="attendChart"></canvas></div>
            </div>
        </div>

        <!-- Attendance Distribution -->
        <div class="content-card">
            <div class="card-header"><h3>Today's Summary</h3></div>
            <div class="card-body">
                <div class="chart-container"><canvas id="attendPieChart"></canvas></div>
            </div>
        </div>
    </div>

    <!-- Attendance Table -->
    <div class="content-card">
        <div class="card-header">
            <h3>Attendance Report</h3>
            <button class="btn btn-outline btn-sm" onclick="alert('Export attendance report')">
                <i class="bi bi-download"></i> Export
            </button>
        </div>
        <div class="card-body" style="padding:0">
            <div class="table-wrapper">
                <table class="data-table" id="attendanceTable">
                    <thead>
                        <tr>
                            <th>Student</th>
                            <th>Class</th>
                            <th>Overall %</th>
                            <th>Today</th>
                            <th>Trend</th>
                            <th>History</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${getMyStudents().map(s => {
        const rec = records.find(r => r.studentId === s.id);
        return `
                            <tr>
                                <td>${Components.userCell(s.name, `Roll: ${s.roll}`)}</td>
                                <td><span class="badge badge-primary">${s.class}</span></td>
                                <td>
                                    <div style="display:flex;align-items:center;gap:8px">
                                        <span style="font-weight:600;min-width:36px">${s.attendance}%</span>
                                        ${Components.progressBar(s.attendance, s.attendance >= 90 ? 'var(--success)' : s.attendance >= 75 ? 'var(--warning)' : 'var(--danger)')}
                                    </div>
                                </td>
                                <td>${rec ? Components.statusBadge(rec.present ? 'present' : 'absent') : '-'}</td>
                                <td>
                                    <i class="bi bi-${s.attendance >= 85 ? 'arrow-up-short text-success' : 'arrow-down-short text-danger'}"></i>
                                    ${s.attendance >= 85 ? 'Stable' : 'Declining'}
                                </td>
                                <td>
                                    <button class="btn btn-sm btn-outline" onclick="showAttendanceHistory(${s.id})"><i class="bi bi-clock-history"></i> Log</button>
                                </td>
                            </tr>`;
    }).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    </div>`;

    setTimeout(() => {
        Components.createChart('attendChart', {
            type: 'line',
            data: {
                labels: Array.from({ length: 30 }, (_, i) => `Day ${i + 1}`),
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
                scales: { y: { min: 70, max: 100 }, x: { display: false } }
            }
        });

        Components.createChart('attendPieChart', {
            type: 'doughnut',
            data: {
                labels: ['Present', 'Absent'],
                datasets: [{
                    data: [presentCount, absentCount],
                    backgroundColor: ['#10B981', '#EF4444'],
                    borderWidth: 0
                }]
            },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
        });
    }, 100);

    // Initialize column filters
    setTimeout(() => {
        Components.initColumnFilters('attendanceTable', [
            { type: 'text' },    // Student
            { type: 'select' },  // Class
            { type: 'none' },    // Overall %
            { type: 'select' },  // Today
            { type: 'select' },  // Trend
            { type: 'none' },    // History
        ]);
    }, 150);

    return html;
}

function toggleStudentAttendance(element, studentId) {
    const toggle = document.getElementById(`toggle-${studentId}`);
    const isPresent = element.classList.contains('present');

    if (isPresent) {
        element.classList.remove('present');
        element.classList.add('absent');
        toggle.classList.remove('active');
    } else {
        element.classList.remove('absent');
        element.classList.add('present');
        toggle.classList.add('active');
    }

    // Update mock data
    const record = MockData.attendance.records.find(r => r.studentId === studentId);
    if (record) record.present = !isPresent;

    // Live-update stat cards
    updateAttendanceStats();
}

function updateAttendanceStats() {
    const records = MockData.attendance.records;
    const presentCount = records.filter(r => r.present).length;
    const absentCount = records.length - presentCount;
    const pct = Math.round((presentCount / records.length) * 100);

    // Update stat card values
    const statCards = document.querySelectorAll('.stat-card .stat-value');
    if (statCards.length >= 4) {
        statCards[0].textContent = presentCount;
        statCards[1].textContent = absentCount;
        statCards[2].textContent = pct + '%';
    }

    // Update the table "Today" column badges
    const tableRows = document.querySelectorAll('.data-table tbody tr');
    tableRows.forEach(row => {
        const studentName = row.querySelector('td:first-child');
        if (!studentName) return;
        const name = studentName.textContent.trim().split('\n')[0].trim();
        const rec = records.find(r => r.name === name);
        if (rec) {
            const todayCell = row.querySelectorAll('td')[3];
            if (todayCell) {
                todayCell.innerHTML = Components.statusBadge(rec.present ? 'present' : 'absent');
            }
        }
    });
}

function filterAttendanceClass() {
    const cls = document.getElementById('attendanceClass').value;
    const items = document.querySelectorAll('.attendance-student');
    items.forEach(item => {
        const itemClass = item.dataset.class;
        item.style.display = (!cls || itemClass === cls) ? '' : 'none';
    });
}

async function saveAttendance() {
    const present = document.querySelectorAll('.attendance-student.present').length;
    const total = document.querySelectorAll('.attendance-student').length;
    const dateInput = document.getElementById('attendanceDate');
    const date = dateInput ? dateInput.value : new Date().toISOString().split('T')[0];

    const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
    

    // Update student overall attendance percentage in MockData
    MockData.attendance.records.forEach(r => {
        const student = getMyStudents().find(s => s.id === r.studentId);
        if (student) {
            student.attendance = r.present
                ? Math.min(100, student.attendance + 1)
                : Math.max(0, student.attendance - 1);
        }
    });

    // Build records for DB save
    const records = MockData.attendance.records.map(r => ({
        studentId: r.studentId,
        class: r.class,
        present: r.present
    }));

    // Save to Supabase
    let savedToCloud = false;
    if (typeof DB !== 'undefined' && DB.attendance) {
        const ok = await DB.attendance.save(date, records);
        if (ok) {
            savedToCloud = true;
            // Also update each student's attendance_pct in Supabase
            if (DB.students) {
                for (const r of MockData.attendance.records) {
                    const student = getMyStudents().find(s => s.id === r.studentId);
                    if (student && student.id && student.id < 2000000000) {
                        await supabase
                            .from('students')
                            .update({ attendance_pct: student.attendance })
                            .eq('id', student.id);
                    }
                }
            }
        } else {
            console.error('[SchoolSync] Attendance save to Supabase failed.');
        }
    }

    // Also persist to localStorage as fallback
    if (typeof persistMockData === 'function') persistMockData();

    Components.showModal('Attendance Saved', `
        <div style="text-align:center;padding:20px 0">
            <div class="success-icon" style="width:64px;height:64px;border-radius:50%;background:linear-gradient(135deg,#10B981,#34D399);display:inline-flex;align-items:center;justify-content:center;font-size:28px;color:white;margin-bottom:16px">
                <i class="bi bi-check-lg"></i>
            </div>
            <h3 style="font-size:18px;margin-bottom:4px">Attendance Saved Successfully!</h3>
            <p style="color:var(--text-muted);font-size:14px">${present}/${total} students marked present for <strong>${date}</strong>.</p>
            <p style="font-size:12px;margin-top:8px;color:${savedToCloud ? 'var(--success)' : 'var(--warning)'}">
                <i class="bi bi-${savedToCloud ? 'cloud-check' : 'cloud-slash'}"></i>
                ${savedToCloud ? 'Synced to cloud database ✓' : 'Saved locally only (check connection)'}
            </p>
        </div>
    `, `<button class="btn btn-primary" onclick="closeModal(); navigateTo('attendance')">Done</button>`);
}

function showAttendanceHistory(studentId) {
    const student = getMyStudents().find(s => s.id === studentId);
    if (!student) return;

    // Build random 30-day history for mock if DB lacks full history
    const history = [];
    const today = new Date();
    for (let i = 0; i < 30; i++) {
        const d = new Date(today);
        d.setDate(d.getDate() - i);
        // Skip weekends roughly
        if (d.getDay() === 0 || d.getDay() === 6) continue;
        
        // Randomly present or absent based on their attendance logic
        const isPresent = Math.random() < (student.attendance / 100);
        history.push({
            date: d.toISOString().split('T')[0],
            present: isPresent
        });
    }

    const html = `
        <div style="padding: 10px;">
            <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 20px;">
                ${student.avatar ? `<img src="${student.avatar}" style="width:40px;height:40px;border-radius:50%;object-fit:cover">` : `<div style="width:40px;height:40px;border-radius:50%;background:var(--primary-light);color:var(--primary);display:flex;align-items:center;justify-content:center;font-weight:bold">${student.name.charAt(0)}</div>`}
                <div>
                    <h3 style="margin: 0; font-size: 16px;">${student.name}</h3>
                    <div style="font-size: 13px; color: var(--text-muted);">Class ${student.class}</div>
                </div>
                <div style="margin-left: auto;">
                     ${Components.badge(student.attendance + '%', student.attendance >= 85 ? 'success' : 'warning')}
                </div>
            </div>
            
            <div style="max-height: 400px; overflow-y: auto;">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${history.map(h => `
                            <tr>
                                <td>${h.date}</td>
                                <td>${Components.statusBadge(h.present ? 'present' : 'absent')}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    `;

    Components.showModal('Attendance History', html, '<button class="btn btn-outline" onclick="closeModal()">Close</button>');
}

async function fetchAttendanceForDate() {
    const dateInput = document.getElementById('attendanceDate');
    if (!dateInput) return;
    const date = dateInput.value;

    const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
    

    let records = [];
    if (typeof DB !== 'undefined' && DB.attendance) {
        records = await DB.attendance.getByDate(date);
    }

    const allStudents = getMyStudents();
    
    // If no records for that date (or DB not ready), prepopulate
    if (!records || records.length === 0) {
        // Find existing mock records for today or create new ones
        if (date === new Date().toISOString().split('T')[0]) {
             records = MockData.attendance.records;
        } else {
             // Create default records for the selected date
             records = allStudents.map(s => ({
                 studentId: s.id,
                 name: s.name,
                 class: s.class,
                 present: true // default to present for a new unmarked day
             }));
        }
    } else {
        // Merge with all students in case some are missing in DB
        const mergedRecords = allStudents.map(s => {
            const existing = records.find(r => r.studentId === s.id);
            return existing || {
                studentId: s.id,
                name: s.name,
                class: s.class,
                present: true // default new students to true
            };
        });
        records = mergedRecords;
    }

    // Update MockData
    MockData.attendance.records = records;

    // Update the attendance grid
    const grid = document.getElementById('attendanceGrid');
    if (grid) {
        grid.innerHTML = records.map(r => `
            <div class="attendance-student ${r.present ? 'present' : 'absent'}" 
                 data-id="${r.studentId}" data-class="${r.class}"
                 onclick="toggleStudentAttendance(this, ${r.studentId})">
                <div>
                    <div class="student-name">${r.name}</div>
                    <div style="font-size:11px;color:var(--text-muted)">${r.class}</div>
                </div>
                <button class="attendance-toggle ${r.present ? 'active' : ''}" id="toggle-${r.studentId}"></button>
            </div>`).join('');
    }

    // Apply any active class filter
    filterAttendanceClass();

    // Update stat cards and table badges
    updateAttendanceStats();
}
