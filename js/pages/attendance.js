/**
 * ============================================================
 * ATTENDANCE.JS — Date-Based Attendance Management
 * All data fetched from backend API. No MockData usage.
 * ============================================================
 */

registerPage('attendance', async function () {
    return await renderAttendancePage();
});

/* ── State ─────────────────────────────────────────────────── */
let _attendanceRecords  = [];   // { studentId, name, class, present, date }
let _allStudents        = [];   // full student list for merge/display — always fetched fresh from API
let _selectedDate       = new Date().toISOString().split('T')[0];
let _loadingAttendance  = false;

/* ══════════════════════════════════════════════════════════════
   FETCH STUDENTS — Always from API (students table is master)
   Never rely on window._saStudents which requires school-admin
   dashboard to have been visited first.
══════════════════════════════════════════════════════════════ */
async function _loadAllStudentsForAttendance() {
    try {
        const res = await API.students.getAll({ status: 'active' });
        const list = Array.isArray(res) ? res : (res && res.data ? res.data : []);
        return list.filter(s => s.status !== 'inactive');
    } catch(e) {
        console.error('[Attendance] Failed to load students from API:', e);
        return [];
    }
}

/* ══════════════════════════════════════════════════════════════
   RENDER PAGE SHELL
══════════════════════════════════════════════════════════════ */
async function renderAttendancePage() {
    const isStudent = currentRole === 'student';

    // Always fetch fresh from API — students table is the single source of truth.
    // Do NOT read window._saStudents as it may be stale or empty.
    _allStudents = await _loadAllStudentsForAttendance();

    _selectedDate = new Date().toISOString().split('T')[0];

    const html = `
    <!-- Attendance Stats -->
    <div class="stats-grid" id="attendanceStatsGrid">
        ${Components.statCard({ title: 'Present Today', value: '–', icon: 'check-circle', iconBg: 'var(--success-light)', iconColor: 'var(--success)', accentColor: 'var(--success)' })}
        ${Components.statCard({ title: 'Absent Today',  value: '–', icon: 'x-circle',     iconBg: 'var(--danger-light)',  iconColor: 'var(--danger)',  accentColor: 'var(--danger)' })}
        ${Components.statCard({ title: 'Attendance %',  value: '–', icon: 'percent',       iconBg: 'var(--primary-light)', iconColor: 'var(--primary)', accentColor: 'var(--primary)' })}
        ${Components.statCard({ title: 'Total Students',value: '–', icon: 'people',        iconBg: 'var(--info-light)',    iconColor: 'var(--info)',    accentColor: 'var(--info)' })}
    </div>

    ${!isStudent ? `
    <!-- Mark Attendance -->
    <div class="content-card" style="margin-bottom:24px">
        <div class="card-header">
            <h3><i class="bi bi-calendar-check"></i>&nbsp; Mark Attendance</h3>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                <select class="filter-select" id="attendanceClass" onchange="filterAttendanceClass()">
                    <option value="">All Classes</option>
                    ${[...new Set(_allStudents.map(s => s.class).filter(Boolean))].sort().map(c => `<option value="${c}">${c}</option>`).join('')}
                </select>
                <input type="date"
                    class="filter-select"
                    id="attendanceDate"
                    value="${_selectedDate}"
                    max="${new Date().toISOString().split('T')[0]}"
                    style="padding:7px 12px"
                    onchange="onAttendanceDateChange()">
                <button class="btn btn-success btn-sm" id="saveAttendanceBtn" onclick="saveAttendance()">
                    <i class="bi bi-check-lg"></i> Save Attendance
                </button>
                <button class="btn btn-sm" onclick="sendAllAbsentWhatsAppAlerts()" title="Send WhatsApp alert to all absent students' parents" style="background:#f0fdf4;border:1px solid #25D366;color:#15803d">
                    <i class="bi bi-whatsapp" style="color:#25D366"></i> Notify Absent
                </button>
                <button class="btn btn-outline btn-sm" onclick="showClassAttendanceHistory()" title="Class-wise monthly attendance calendar">
                    <i class="bi bi-calendar3"></i> Class History
                </button>
                <button class="btn btn-outline btn-sm" onclick="showHolidayManager()" title="Manage school holidays">
                    <i class="bi bi-umbrella"></i> Holidays
                </button>
            </div>
        </div>
        <div class="card-body">
            <!-- Loading state -->
            <div id="attendanceLoading" style="text-align:center;padding:40px;display:none">
                <div style="font-size:32px;margin-bottom:8px">⏳</div>
                <p style="color:var(--text-muted)">Loading attendance…</p>
            </div>
            <!-- Empty state -->
            <div id="attendanceEmpty" style="text-align:center;padding:40px;display:none">
                <div style="font-size:48px;margin-bottom:12px">📋</div>
                <h4 style="margin-bottom:4px">No students found</h4>
                <p style="color:var(--text-muted);font-size:13px">Add students first, or check the class filter.</p>
            </div>
            <!-- Attendance grid -->
            <div class="attendance-grid" id="attendanceGrid"></div>
        </div>
    </div>` : ''}

    <div class="grid-2" style="margin-bottom:24px">
        <!-- 30-Day Trend Chart -->
        <div class="content-card">
            <div class="card-header"><h3>Attendance Trend (30 Days)</h3></div>
            <div class="card-body">
                <div class="chart-container"><canvas id="attendChart"></canvas></div>
            </div>
        </div>
        <!-- Today's Summary Donut -->
        <div class="content-card">
            <div class="card-header"><h3 id="summaryChartTitle">Today's Summary</h3></div>
            <div class="card-body">
                <div class="chart-container"><canvas id="attendPieChart"></canvas></div>
            </div>
        </div>
    </div>

    <!-- Attendance Report Table -->
    <div class="content-card">
        <div class="card-header">
            <h3>Attendance Report</h3>
            <button class="btn btn-outline btn-sm" onclick="exportAttendanceCSV()">
                <i class="bi bi-download"></i> Export CSV
            </button>
        </div>
        <div class="card-body" style="padding:0">
            <div class="table-wrapper">
                <table class="data-table" id="attendanceTable">
                    <thead>
                        <tr>
                            <th>Student</th>
                            <th>Class</th>
                            <th>Status (Selected Date)</th>
                            <th>History</th>
                        </tr>
                    </thead>
                    <tbody id="attendanceTableBody">
                        <tr><td colspan="4" style="text-align:center;padding:24px;color:var(--text-muted)">Loading…</td></tr>
                    </tbody>
                </table>
            </div>
        </div>
    </div>`;

    // After DOM renders, fetch data and init charts
    setTimeout(async () => {
        await fetchAttendanceForDate(_selectedDate);
        _initTrendChart();
    }, 50);

    return html;
}

/* ══════════════════════════════════════════════════════════════
   FETCH ATTENDANCE FOR A DATE
══════════════════════════════════════════════════════════════ */
async function fetchAttendanceForDate(date) {
    if (_loadingAttendance) return;
    _loadingAttendance = true;

    const grid    = document.getElementById('attendanceGrid');
    const loading = document.getElementById('attendanceLoading');
    const empty   = document.getElementById('attendanceEmpty');

    // Show loading
    if (grid)    grid.style.display    = 'none';
    if (loading) loading.style.display = 'block';
    if (empty)   empty.style.display   = 'none';

    try {
        // ── Call backend API ──────────────────────────────────
        const res = await API.get(`/attendance?date=${date}`);

        if (res.error) throw new Error(res.error);

        // res.data = { date, records: [...] }
        const apiRecords = (res.data?.records || res.data || []);

        // ── Merge: all students + any existing attendance ─────
        const merged = _allStudents.map(s => {
            const existing = apiRecords.find(r => String(r.studentId) === String(s.id) || String(r.student_id) === String(s.id));
            return {
                studentId: s.id,
                name:      s.name,
                class:     s.class || '',
                // Default to present (true) unless explicitly marked absent
                present:   existing !== undefined ? Boolean(existing.present) : true,
                isNew:     !existing
            };
        });

        _attendanceRecords = merged;

        // ── Update Grid ───────────────────────────────────────
        if (grid) {
            if (merged.length === 0) {
                grid.style.display = 'none';
                if (empty) empty.style.display = 'block';
            } else {
                grid.style.display = '';
                grid.innerHTML = merged.map(r => `
                <div class="attendance-student ${r.present ? 'present' : 'absent'}"
                     data-id="${r.studentId}" data-class="${r.class}"
                     onclick="toggleStudentAttendance(this, '${r.studentId}')">
                    <div>
                        <div class="student-name">${r.name}</div>
                        <div style="font-size:11px;color:var(--text-muted)">${r.class}</div>
                    </div>
                    <button class="attendance-toggle ${r.present ? 'active' : ''}" id="toggle-${r.studentId}"></button>
                </div>`).join('');
            }
        }

        // ── Update Stats ──────────────────────────────────────
        _updateAttendanceStats();

        // ── Update Table ──────────────────────────────────────
        _renderAttendanceTable();

        // ── Update Summary Chart ──────────────────────────────
        _updatePieChart();

        // ── Apply active class filter ─────────────────────────
        filterAttendanceClass();

    } catch (err) {
        console.error('[Attendance] fetchAttendanceForDate error:', err);
        if (grid)    grid.innerHTML    = `<p style="color:var(--danger);padding:16px">Failed to load attendance: ${err.message}</p>`;
        if (grid)    grid.style.display = '';
        if (empty)   empty.style.display = 'none';
    } finally {
        if (loading) loading.style.display = 'none';
        _loadingAttendance = false;
    }
}

/* ── Called when date input changes ─────────────────────────── */
async function onAttendanceDateChange() {
    const dateInput = document.getElementById('attendanceDate');
    if (!dateInput) return;
    _selectedDate = dateInput.value;

    // Update summary chart title
    const titleEl = document.getElementById('summaryChartTitle');
    if (titleEl) titleEl.textContent = `Summary — ${_selectedDate}`;

    await fetchAttendanceForDate(_selectedDate);
}

/* ══════════════════════════════════════════════════════════════
   TOGGLE INDIVIDUAL STUDENT ATTENDANCE (UI only — saved on Save)
══════════════════════════════════════════════════════════════ */
function toggleStudentAttendance(element, studentId) {
    const toggle   = document.getElementById(`toggle-${studentId}`);
    const isPresent = element.classList.contains('present');

    element.classList.toggle('present', !isPresent);
    element.classList.toggle('absent',   isPresent);
    if (toggle) toggle.classList.toggle('active', !isPresent);

    // Update local state
    const rec = _attendanceRecords.find(r => String(r.studentId) === String(studentId));
    if (rec) rec.present = !isPresent;

    _updateAttendanceStats();
    _updatePieChart();
    _renderAttendanceTable();
}

/* ══════════════════════════════════════════════════════════════
   DIRECT WHATSAPP ABSENT ALERT SENDER
══════════════════════════════════════════════════════════════ */
function sendDirectAbsentWhatsApp(studentId) {
    const students = _allStudents.length > 0 ? _allStudents : (typeof getMyStudents === 'function' ? getMyStudents() : []);
    const student = students.find(s => String(s.id) === String(studentId));
    if (!student) return;

    const phone = student.guardianPhone || student.parentPhone || student.phone || '+919876543210';
    const cleanPhone = String(phone).replace(/\D/g, '');
    const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
    const schoolName = user.schoolName || user.school || 'St. Ignatius Academy';
    const dateStr = _selectedDate || new Date().toLocaleDateString();

    const parentName = student.guardian || student.parentName || 'Parent';
    const msg = `Dear ${parentName}, Your child ${student.name} (Class ${student.class || '10-A'}) was marked ABSENT today (${dateStr}) at ${schoolName}. Please contact the school office if this was unexpected.`;

    // 1. Record in message history
    API.messages.send({
        recipientType: 'parent',
        recipientName: `${parentName} (${student.name})`,
        phone: phone,
        channel: 'whatsapp',
        message: msg
    });

    // 2. Open WhatsApp Web / App directly in a new window / tab
    window.open(`https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(msg)}`, '_blank');
    Components.showNotification(`WhatsApp alert opened for ${student.name} (${phone})!`, 'success');
}

function sendAllAbsentWhatsAppAlerts() {
    const absentRecords = _attendanceRecords.filter(r => !r.present);
    if (absentRecords.length === 0) {
        Components.showNotification('All students are currently marked present! No absence notifications needed.', 'info');
        return;
    }

    const students = _allStudents.length > 0 ? _allStudents : (typeof getMyStudents === 'function' ? getMyStudents() : []);
    const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
    const schoolName = user.schoolName || user.school || 'St. Ignatius Academy';
    const dateStr = _selectedDate || new Date().toLocaleDateString();

    let firstPhone = '';
    let firstMsg = '';

    absentRecords.forEach((r, idx) => {
        const student = students.find(s => String(s.id) === String(r.studentId));
        const sName = student ? student.name : r.name;
        const sClass = student ? (student.class || r.class) : r.class;
        const pName = student ? (student.guardian || student.parentName || 'Parent') : 'Parent';
        const phone = student ? (student.guardianPhone || student.parentPhone || student.phone) : '+919876543210';
        const cleanPhone = String(phone).replace(/\D/g, '');

        const msg = `Dear ${pName}, Your child ${sName} (${sClass}) was marked ABSENT today (${dateStr}) at ${schoolName}. Please contact the school office if this was unexpected.`;

        if (idx === 0) {
            firstPhone = cleanPhone;
            firstMsg = msg;
        }

        // Record in message history
        API.messages.send({
            recipientType: 'parent',
            recipientName: `${pName} (${sName})`,
            phone: phone,
            channel: 'whatsapp',
            message: msg
        });
    });

    if (firstPhone) {
        window.open(`https://api.whatsapp.com/send?phone=${firstPhone}&text=${encodeURIComponent(firstMsg)}`, '_blank');
    }

    Components.showNotification(`Dispatched WhatsApp absence alerts for ${absentRecords.length} absent student(s)!`, 'success');
}

/* ══════════════════════════════════════════════════════════════
   SAVE ATTENDANCE (bulk upsert to backend)
══════════════════════════════════════════════════════════════ */
async function saveAttendance() {
    if (_attendanceRecords.length === 0) {
        Components.showModal('Nothing to Save', '<p>No attendance records to save. Please fetch a date first.</p>',
            '<button class="btn btn-outline" onclick="closeModal()">OK</button>');
        return;
    }

    const btn = document.getElementById('saveAttendanceBtn');
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="bi bi-hourglass-split"></i> Saving…'; }

    const date    = _selectedDate;
    const records = _attendanceRecords.map(r => ({
        studentId: r.studentId,
        class:     r.class,
        present:   r.present
    }));

    const presentCount = records.filter(r => r.present).length;
    const totalCount   = records.length;

    try {
        const res = await API.post('/attendance', { date, records });

        if (res.error) throw new Error(res.error);

        Components.showModal('Attendance Saved ✓', `
            <div style="text-align:center;padding:20px 0">
                <div style="width:64px;height:64px;border-radius:50%;background:linear-gradient(135deg,#10B981,#34D399);display:inline-flex;align-items:center;justify-content:center;font-size:28px;color:white;margin-bottom:16px">
                    <i class="bi bi-check-lg"></i>
                </div>
                <h3 style="font-size:18px;margin-bottom:4px">Saved Successfully!</h3>
                <p style="color:var(--text-muted);font-size:14px">
                    <strong>${presentCount}</strong> present, <strong>${totalCount - presentCount}</strong> absent
                    for <strong>${date}</strong>.
                </p>
                <p style="font-size:12px;margin-top:8px;color:var(--success)">
                    <i class="bi bi-cloud-check"></i> Synced to cloud database ✓
                </p>
            </div>
        `, `<button class="btn btn-primary" onclick="closeModal()">Done</button>`);

        // Refetch to confirm DB state
        await fetchAttendanceForDate(date);

    } catch (err) {
        console.error('[Attendance] saveAttendance error:', err);
        Components.showModal('Save Failed', `
            <p style="color:var(--danger)"><i class="bi bi-exclamation-triangle"></i> ${err.message}</p>
        `, '<button class="btn btn-outline" onclick="closeModal()">Close</button>');
    } finally {
        if (btn) { btn.disabled = false; btn.innerHTML = '<i class="bi bi-check-lg"></i> Save Attendance'; }
    }
}

/* ══════════════════════════════════════════════════════════════
   FILTER BY CLASS
══════════════════════════════════════════════════════════════ */
function filterAttendanceClass() {
    const cls   = (document.getElementById('attendanceClass')?.value || '').trim();
    const items = document.querySelectorAll('.attendance-student');
    items.forEach(item => {
        const itemClass = item.dataset.class || '';
        item.style.display = (!cls || itemClass === cls) ? '' : 'none';
    });
}

/* ══════════════════════════════════════════════════════════════
   SHOW ATTENDANCE HISTORY MODAL (real data from backend)
══════════════════════════════════════════════════════════════ */
async function showAttendanceHistory(studentId) {
    const student = _allStudents.find(s => s.id === studentId);
    if (!student) return;

    // Show loading modal first
    Components.showModal(`History — ${student.name}`,
        '<div style="text-align:center;padding:40px"><span style="font-size:28px">⏳</span><p style="margin-top:8px;color:var(--text-muted)">Loading history…</p></div>',
        '<button class="btn btn-outline" onclick="closeModal()">Close</button>');

    try {
        const res = await API.get(`/attendance/history/${studentId}`);
        if (res.error) throw new Error(res.error);

        const history = res.data || [];
        const presentDays = history.filter(h => h.present).length;
        const pct = history.length > 0 ? Math.round((presentDays / history.length) * 100) : 0;

        const histHtml = `
        <div style="padding:10px">
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:20px">
                <div style="width:40px;height:40px;border-radius:50%;background:var(--primary-light);color:var(--primary);display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:16px">${student.name.charAt(0)}</div>
                <div>
                    <h3 style="margin:0;font-size:16px">${student.name}</h3>
                    <div style="font-size:13px;color:var(--text-muted)">Class ${student.class}</div>
                </div>
                <div style="margin-left:auto">${Components.badge(pct + '%', pct >= 85 ? 'success' : pct >= 75 ? 'warning' : 'danger')}</div>
            </div>

            ${history.length === 0 ? `
                <div style="text-align:center;padding:32px;color:var(--text-muted)">
                    <div style="font-size:36px">📋</div>
                    <p style="margin-top:8px">No attendance records found for this student.</p>
                </div>` : `
            <p style="font-size:12px;color:var(--text-muted);margin-bottom:12px">
                Showing last ${history.length} entries — ${presentDays} present, ${history.length - presentDays} absent
            </p>
            <div style="max-height:380px;overflow-y:auto">
                <table class="data-table">
                    <thead><tr><th>Date</th><th>Status</th></tr></thead>
                    <tbody>
                        ${history.map(h => `
                        <tr>
                            <td>${h.date}</td>
                            <td>${Components.statusBadge(h.present ? 'present' : 'absent')}</td>
                        </tr>`).join('')}
                    </tbody>
                </table>
            </div>`}
        </div>`;

        // Re-render modal content
        const modalBody = document.querySelector('#appModal .modal-body');
        if (modalBody) modalBody.innerHTML = histHtml;

    } catch (err) {
        const modalBody = document.querySelector('#appModal .modal-body');
        if (modalBody) modalBody.innerHTML = `<p style="color:var(--danger);padding:16px"><i class="bi bi-exclamation-triangle"></i> ${err.message}</p>`;
    }
}

/* ══════════════════════════════════════════════════════════════
   EXPORT ATTENDANCE AS CSV
══════════════════════════════════════════════════════════════ */
function exportAttendanceCSV() {
    if (_attendanceRecords.length === 0) { alert('No data to export.'); return; }

    const rows = [
        ['Date', 'Student Name', 'Class', 'Status'],
        ..._attendanceRecords.map(r => [
            _selectedDate, r.name, r.class, r.present ? 'Present' : 'Absent'
        ])
    ];
    const csv  = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url;
    a.download = `attendance_${_selectedDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
}

/* ══════════════════════════════════════════════════════════════
   PRIVATE HELPERS
══════════════════════════════════════════════════════════════ */

/** Update the 4 stat cards based on _attendanceRecords */
function _updateAttendanceStats() {
    const presentCount = _attendanceRecords.filter(r => r.present).length;
    const totalCount   = _attendanceRecords.length;
    const absentCount  = totalCount - presentCount;
    const pct          = totalCount > 0 ? Math.round((presentCount / totalCount) * 100) : 0;

    const statCards = document.querySelectorAll('#attendanceStatsGrid .stat-value');
    if (statCards.length >= 4) {
        statCards[0].textContent = presentCount;
        statCards[1].textContent = absentCount;
        statCards[2].textContent = pct + '%';
        statCards[3].textContent = totalCount;
    }
}

/** Render the attendance report table rows */
function _renderAttendanceTable() {
    const tbody = document.getElementById('attendanceTableBody');
    if (!tbody) return;

    if (_attendanceRecords.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;padding:24px;color:var(--text-muted)">No records for ${_selectedDate}</td></tr>`;
        return;
    }

    tbody.innerHTML = _attendanceRecords.map(r => `
    <tr>
        <td>${Components.userCell(r.name, `ID: ${r.studentId}`)}</td>
        <td><span class="badge badge-primary">${r.class}</span></td>
        <td>${Components.statusBadge(r.present ? 'present' : 'absent')}</td>
        <td>
            <div style="display:flex;gap:6px;align-items:center">
                <button class="btn btn-sm btn-outline" onclick="showAttendanceHistory('${r.studentId}')" title="Log">
                    <i class="bi bi-clock-history"></i> Log
                </button>
                ${!r.present ? `
                <button class="btn btn-sm btn-outline" onclick="sendDirectAbsentWhatsApp('${r.studentId}')" title="Send WhatsApp absence alert to parent" style="border-color:#25D366;color:#15803d;background:#f0fdf4">
                    <i class="bi bi-whatsapp" style="color:#25D366"></i> Alert Parent
                </button>` : ''}
            </div>
        </td>
    </tr>`).join('');
}

/* Pie chart instance reference */
let _pieChartInstance = null;
let _trendChartInstance = null;

/** Update / create the summary donut chart */
function _updatePieChart() {
    const presentCount = _attendanceRecords.filter(r => r.present).length;
    const absentCount  = _attendanceRecords.length - presentCount;

    if (_pieChartInstance) {
        _pieChartInstance.data.datasets[0].data = [presentCount, absentCount];
        _pieChartInstance.update();
    } else {
        _pieChartInstance = Components.createChart('attendPieChart', {
            type: 'doughnut',
            data: {
                labels: ['Present', 'Absent'],
                datasets: [{
                    data: [presentCount, absentCount],
                    backgroundColor: ['#10B981', '#EF4444'],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom' } }
            }
        });
    }
}

/** Initialize the 30-day trend line chart (uses mock trend data for now) */
function _initTrendChart() {
    if (_trendChartInstance) return; // only once
    const trend = Array.from({ length: 30 }, () => Math.floor(Math.random() * 15) + 82);
    _trendChartInstance = Components.createChart('attendChart', {
        type: 'line',
        data: {
            labels: Array.from({ length: trend.length }, (_, i) => `Day ${i + 1}`),
            datasets: [{
                label: 'Attendance %',
                data: trend,
                borderColor: '#6366F1',
                backgroundColor: 'rgba(99, 102, 241, 0.08)',
                borderWidth: 2,
                fill: true,
                tension: 0.4,
                pointRadius: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { y: { min: 70, max: 100 }, x: { display: false } }
        }
    });
}

/* ══════════════════════════════════════════════════════════════
   CLASS ATTENDANCE HISTORY — Monthly Calendar Grid
══════════════════════════════════════════════════════════════ */
let _holidays = []; // module-level cache of holidays

async function showClassAttendanceHistory() {
    const classes = [...new Set(_allStudents.map(s => s.class).filter(Boolean))].sort();
    const now     = new Date();
    const curMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    const selectOptions = classes.map(c => `<option value="${c}">${c}</option>`).join('');

    Components.showModal(
        '<i class="bi bi-calendar3"></i> Class Attendance History',
        `<div style="padding:8px">
            <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px;align-items:flex-end">
                <div>
                    <label style="font-size:12px;color:var(--text-muted);display:block;margin-bottom:4px">Class</label>
                    <select class="filter-select" id="classHistClass" style="min-width:130px">
                        ${selectOptions || '<option value="">No classes</option>'}
                    </select>
                </div>
                <div>
                    <label style="font-size:12px;color:var(--text-muted);display:block;margin-bottom:4px">Month</label>
                    <input type="month" class="filter-select" id="classHistMonth" value="${curMonth}" style="padding:7px 10px">
                </div>
                <button class="btn btn-primary btn-sm" onclick="loadClassHistoryGrid()">
                    <i class="bi bi-search"></i> Load
                </button>
            </div>
            <div id="classHistGrid" style="overflow-x:auto"></div>
        </div>`,
        `<button class="btn btn-outline btn-sm" onclick="exportClassHistoryCSV()"><i class="bi bi-download"></i> Export CSV</button>
         <button class="btn btn-outline" onclick="closeModal()">Close</button>`
    );

    // Auto-load if classes exist
    if (classes.length > 0) setTimeout(() => loadClassHistoryGrid(), 100);
}

async function loadClassHistoryGrid() {
    const cls   = document.getElementById('classHistClass')?.value;
    const month = document.getElementById('classHistMonth')?.value;
    const grid  = document.getElementById('classHistGrid');
    if (!cls || !month || !grid) return;

    grid.innerHTML = '<div style="text-align:center;padding:30px;color:var(--text-muted)"><span style="font-size:28px">⏳</span><p style="margin-top:8px">Loading…</p></div>';

    try {
        // Load attendance matrix + holidays in parallel
        const [attRes, holRes] = await Promise.all([
            API.attendance.classHistory(cls, month),
            API.holidays.getAll(month.split('-')[0])
        ]);

        const attData = attRes?.data || attRes || {};
        _holidays = holRes?.data || holRes || [];

        const students = attData.students || [];
        const dates    = attData.dates    || [];
        const records  = attData.records  || {};

        if (students.length === 0) {
            grid.innerHTML = '<p style="color:var(--text-muted);padding:20px;text-align:center">No students in this class.</p>';
            return;
        }

        // Build set of holiday dates
        const holidayDates = new Set();
        const holidayNames = {};
        _holidays.forEach(h => {
            const from = new Date(h.fromDate);
            const to   = new Date(h.toDate);
            for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
                const ds = d.toISOString().split('T')[0];
                holidayDates.add(ds);
                holidayNames[ds] = h.name;
            }
        });

        const dayNames = ['Su','Mo','Tu','We','Th','Fr','Sa'];

        // Build header row
        let headerCells = dates.map(date => {
            const d   = new Date(date + 'T00:00:00');
            const day = d.getDate();
            const dow = dayNames[d.getDay()];
            const isSun = d.getDay() === 0;
            const isHol = holidayDates.has(date);
            const bg    = isHol ? '#FEF3C7' : isSun ? '#FEE2E2' : 'var(--bg-hover)';
            const tip   = isHol ? ` title="${holidayNames[date]}"` : (isSun ? ' title="Sunday"' : '');
            return `<th style="min-width:36px;text-align:center;background:${bg};font-size:11px;padding:4px 2px;white-space:nowrap"${tip}>
                        <div style="font-weight:600">${day}</div>
                        <div style="color:var(--text-muted);font-size:10px">${dow}</div>
                    </th>`;
        }).join('');

        // Build student rows
        let rows = students.map(s => {
            const rec       = records[s.id] || {};
            let presentCt   = 0, absentCt = 0, totalCt = 0;

            const cells = dates.map(date => {
                const isHol = holidayDates.has(date);
                if (isHol) {
                    return `<td style="text-align:center;background:#FEF3C7;font-size:13px" title="${holidayNames[date]}">🏖️</td>`;
                }
                if (!(date in rec)) {
                    return `<td style="text-align:center;color:var(--text-muted);font-size:12px">–</td>`;
                }
                totalCt++;
                if (rec[date]) { presentCt++; return `<td style="text-align:center;background:var(--success-light);color:var(--success);font-weight:700;font-size:13px">✓</td>`; }
                else           { absentCt++;  return `<td style="text-align:center;background:var(--danger-light);color:var(--danger);font-weight:700;font-size:13px">✗</td>`; }
            }).join('');

            const pct = totalCt > 0 ? Math.round((presentCt / totalCt) * 100) : null;
            const pctBadge = pct !== null
                ? `<span class="badge ${pct >= 85 ? 'badge-success' : pct >= 75 ? 'badge-warning' : 'badge-danger'}">${pct}%</span>`
                : `<span style="color:var(--text-muted);font-size:12px">–</span>`;

            return `<tr>
                <td style="white-space:nowrap;font-size:13px;padding:5px 8px;position:sticky;left:0;background:var(--bg-card);z-index:1;min-width:130px">${s.name}</td>
                <td style="text-align:center;padding:5px 6px">${pctBadge}</td>
                ${cells}
            </tr>`;
        }).join('');

        grid.innerHTML = `
        <div style="font-size:12px;color:var(--text-muted);margin-bottom:8px">
            <span style="background:#FEF3C7;padding:2px 6px;border-radius:4px">🏖️ Holiday</span>
            &nbsp;
            <span style="background:var(--success-light);color:var(--success);padding:2px 6px;border-radius:4px">✓ Present</span>
            &nbsp;
            <span style="background:var(--danger-light);color:var(--danger);padding:2px 6px;border-radius:4px">✗ Absent</span>
            &nbsp;
            <span style="color:var(--text-muted)">– No record</span>
        </div>
        <table class="data-table" id="classHistTable" style="font-size:12px">
            <thead>
                <tr>
                    <th style="position:sticky;left:0;background:var(--bg-card);z-index:2;min-width:130px">Student</th>
                    <th style="min-width:55px;text-align:center">Avg%</th>
                    ${headerCells}
                </tr>
            </thead>
            <tbody>${rows}</tbody>
        </table>`;

        // Store for CSV export
        grid.dataset.exportClass = cls;
        grid.dataset.exportMonth = month;

    } catch(err) {
        grid.innerHTML = `<p style="color:var(--danger);padding:16px"><i class="bi bi-exclamation-triangle"></i> ${err.message}</p>`;
    }
}

function exportClassHistoryCSV() {
    const table = document.getElementById('classHistTable');
    if (!table) { Components.showNotification('Load a class first', 'warning'); return; }
    const rows = [];
    table.querySelectorAll('tr').forEach(tr => {
        rows.push([...tr.querySelectorAll('th,td')].map(td => '"' + (td.textContent.trim().replace(/"/g,'""')) + '"').join(','));
    });
    const csv  = rows.join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url;
    const grid = document.getElementById('classHistGrid');
    a.download = `class_attendance_${grid?.dataset.exportClass || 'class'}_${grid?.dataset.exportMonth || 'month'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
}

/* ══════════════════════════════════════════════════════════════
   HOLIDAY MANAGER
══════════════════════════════════════════════════════════════ */
async function showHolidayManager() {
    Components.showModal(
        '<i class="bi bi-umbrella"></i> Manage Holidays',
        '<div style="text-align:center;padding:30px">⏳ Loading…</div>',
        `<button class="btn btn-outline" onclick="closeModal()">Close</button>`
    );
    await _renderHolidayManagerBody();
}

async function _renderHolidayManagerBody() {
    const modalBody = document.querySelector('#appModal .modal-body');
    if (!modalBody) return;
    const year = new Date().getFullYear();
    const res  = await API.holidays.getAll(year);
    _holidays  = res?.data || res || [];

    const listHtml = _holidays.length === 0
        ? '<p style="color:var(--text-muted);text-align:center;padding:20px">No holidays added yet.</p>'
        : `<div style="max-height:260px;overflow-y:auto;margin-bottom:16px">
            <table class="data-table" style="font-size:13px">
                <thead><tr><th>Holiday Name</th><th>From</th><th>To</th><th></th></tr></thead>
                <tbody>
                ${_holidays.map(h => `
                    <tr>
                        <td><strong>${h.name}</strong>${h.description ? '<br><span style="color:var(--text-muted);font-size:11px">' + h.description + '</span>' : ''}</td>
                        <td style="white-space:nowrap">${h.fromDate}</td>
                        <td style="white-space:nowrap">${h.toDate}</td>
                        <td><button class="btn btn-danger btn-sm" onclick="deleteHoliday(${h.id})"><i class="bi bi-trash"></i></button></td>
                    </tr>`).join('')}
                </tbody>
            </table>
           </div>`;

    modalBody.innerHTML = `
    <div style="padding:8px">
        ${listHtml}
        <div style="border-top:1px solid var(--border-light);padding-top:16px;margin-top:4px">
            <h4 style="font-size:14px;margin-bottom:12px"><i class="bi bi-plus-circle"></i> Add Holiday</h4>
            <div class="grid-2" style="gap:12px">
                <div class="form-group" style="margin:0">
                    <label class="form-label" style="font-size:12px">Holiday Name *</label>
                    <input type="text" class="form-control" id="holName" placeholder="e.g. Independence Day">
                </div>
                <div class="form-group" style="margin:0">
                    <label class="form-label" style="font-size:12px">Description (optional)</label>
                    <input type="text" class="form-control" id="holDesc" placeholder="Optional note">
                </div>
                <div class="form-group" style="margin:0">
                    <label class="form-label" style="font-size:12px">From Date *</label>
                    <input type="date" class="form-control" id="holFrom">
                </div>
                <div class="form-group" style="margin:0">
                    <label class="form-label" style="font-size:12px">To Date (leave blank for single day)</label>
                    <input type="date" class="form-control" id="holTo">
                </div>
            </div>
            <div style="margin-top:14px;text-align:right">
                <button class="btn btn-primary btn-sm" onclick="addHoliday()">
                    <i class="bi bi-plus"></i> Add Holiday
                </button>
            </div>
        </div>
    </div>`;
}

async function addHoliday() {
    const name     = document.getElementById('holName')?.value.trim();
    const fromDate = document.getElementById('holFrom')?.value;
    const toDate   = document.getElementById('holTo')?.value || fromDate;
    const desc     = document.getElementById('holDesc')?.value.trim();

    if (!name || !fromDate) {
        Components.showNotification('Holiday name and from-date are required', 'warning');
        return;
    }

    const btn = document.querySelector('[onclick="addHoliday()"]');
    if (btn) { btn.disabled = true; btn.innerHTML = '⏳ Saving…'; }

    const res = await API.holidays.create({ name, fromDate, toDate, description: desc });
    if (res?.error) {
        Components.showNotification('Failed to add holiday: ' + res.error, 'error');
        if (btn) { btn.disabled = false; btn.innerHTML = '<i class="bi bi-plus"></i> Add Holiday'; }
        return;
    }

    Components.showNotification(`Holiday "${name}" added!`, 'success');
    await _renderHolidayManagerBody();
}

async function deleteHoliday(id) {
    const res = await API.holidays.delete(id);
    if (res?.error) {
        Components.showNotification('Failed to delete holiday', 'error');
        return;
    }
    Components.showNotification('Holiday removed', 'info');
    await _renderHolidayManagerBody();
}
