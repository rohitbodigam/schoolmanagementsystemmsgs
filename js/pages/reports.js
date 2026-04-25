/**
 * ============================================
 * REPORTS.JS - Reports & Analytics Page
 * Report generation, filters, export UI
 * ============================================
 */

registerPage('reports', function () {
    return renderReportsPage();
});

function renderReportsPage() {
    const html = `
    <!-- Report Type Tabs -->
    <div class="tabs" style="margin-bottom:0">
        <div class="tab-item active" onclick="switchReportTab(this, 'academic')">Academic</div>
        <div class="tab-item" onclick="switchReportTab(this, 'attendance')">Attendance</div>
        <div class="tab-item" onclick="switchReportTab(this, 'financial')">Financial</div>
        <div class="tab-item" onclick="switchReportTab(this, 'performance')">Performance</div>
    </div>

    <!-- Filters Bar -->
    <div class="content-card" style="margin-bottom:24px;border-radius:0 0 var(--radius) var(--radius);border-top:none">
        <div class="card-body" style="padding:12px 20px">
            <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center">
                <select class="filter-select" id="reportClass">
                    <option value="">All Classes</option>
                    ${MockData.classes.map(c => `<option>${c}</option>`).join('')}
                </select>
                <select class="filter-select" id="reportExam">
                    ${MockData.exams.map(e => `<option>${e.name}</option>`).join('')}
                </select>
                <input type="date" class="filter-select" value="2026-01-01" style="padding:7px 12px">
                <span style="color:var(--text-muted)">to</span>
                <input type="date" class="filter-select" value="2026-02-22" style="padding:7px 12px">
                <button class="btn btn-primary btn-sm" onclick="generateReport()"><i class="bi bi-play-fill"></i> Generate</button>
                <div style="margin-left:auto;display:flex;gap:8px">
                    <button class="btn btn-outline btn-sm" onclick="alert('Export to PDF')"><i class="bi bi-file-pdf"></i> PDF</button>
                    <button class="btn btn-outline btn-sm" onclick="alert('Export to Excel')"><i class="bi bi-file-earmark-excel"></i> Excel</button>
                    <button class="btn btn-outline btn-sm" onclick="window.print()"><i class="bi bi-printer"></i> Print</button>
                </div>
            </div>
        </div>
    </div>

    <!-- Report Content -->
    <div id="reportContent">
        ${renderAcademicReport()}
    </div>`;

    return html;
}

function switchReportTab(el, tab) {
    document.querySelectorAll('.tab-item').forEach(t => t.classList.remove('active'));
    el.classList.add('active');

    const content = document.getElementById('reportContent');
    content.classList.remove('fade-in');
    void content.offsetWidth;
    content.classList.add('fade-in');

    if (tab === 'academic') content.innerHTML = renderAcademicReport();
    else if (tab === 'attendance') content.innerHTML = renderAttendanceReport();
    else if (tab === 'financial') content.innerHTML = renderFinancialReport();
    else if (tab === 'performance') content.innerHTML = renderPerformanceReport();

    // Re-init charts after tab switch
    setTimeout(() => {
        if (tab === 'performance') initPerformanceCharts();
        if (tab === 'financial') initFinancialCharts();
    }, 100);
}

function renderAcademicReport() {
    const sorted = [...MockData.marks].sort((a, b) => b.percentage - a.percentage);
    return `
    <div class="content-card" style="margin-bottom:24px">
        <div class="card-header">
            <h3><i class="bi bi-file-earmark-bar-graph"></i>&nbsp; Academic Report - Mid-Term Exam 2026</h3>
        </div>
        <div class="card-body" style="padding:0">
            <div class="table-wrapper">
                <table class="data-table">
                    <thead>
                        <tr><th>Rank</th><th>Student</th><th>Class</th><th>Math</th><th>Eng</th><th>Sci</th><th>Hindi</th><th>Social</th><th>CS</th><th>Total</th><th>%</th><th>Grade</th></tr>
                    </thead>
                    <tbody>
                        ${sorted.map((m, i) => `
                        <tr>
                            <td><strong>${i + 1}</strong></td>
                            <td><strong>${m.studentName}</strong></td>
                            <td>${m.class}</td>
                            <td>${m.math}</td>
                            <td>${m.english}</td>
                            <td>${m.science}</td>
                            <td>${m.hindi}</td>
                            <td>${m.social}</td>
                            <td>${m.cs}</td>
                            <td><strong>${m.total}</strong>/600</td>
                            <td><strong>${m.percentage}%</strong></td>
                            <td>${getReportGrade(m.percentage)}</td>
                        </tr>`).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    </div>

    <!-- Summary Stats -->
    <div class="stats-grid">
        <div class="content-card"><div class="card-body" style="text-align:center;padding:20px">
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:var(--text-muted);margin-bottom:8px">Highest Score</div>
            <div style="font-size:28px;font-weight:800;color:var(--success)">${sorted[0].percentage}%</div>
            <div style="font-size:13px;color:var(--text-secondary)">${sorted[0].studentName}</div>
        </div></div>
        <div class="content-card"><div class="card-body" style="text-align:center;padding:20px">
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:var(--text-muted);margin-bottom:8px">Class Average</div>
            <div style="font-size:28px;font-weight:800;color:var(--primary)">${Math.round(sorted.reduce((s, m) => s + m.percentage, 0) / sorted.length)}%</div>
            <div style="font-size:13px;color:var(--text-secondary)">All Students</div>
        </div></div>
        <div class="content-card"><div class="card-body" style="text-align:center;padding:20px">
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:var(--text-muted);margin-bottom:8px">Pass Rate</div>
            <div style="font-size:28px;font-weight:800;color:var(--info)">${Math.round(sorted.filter(m => m.percentage >= 40).length / sorted.length * 100)}%</div>
            <div style="font-size:13px;color:var(--text-secondary)">${sorted.filter(m => m.percentage >= 40).length}/${sorted.length} passed</div>
        </div></div>
        <div class="content-card"><div class="card-body" style="text-align:center;padding:20px">
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:var(--text-muted);margin-bottom:8px">Lowest Score</div>
            <div style="font-size:28px;font-weight:800;color:var(--danger)">${sorted[sorted.length - 1].percentage}%</div>
            <div style="font-size:13px;color:var(--text-secondary)">${sorted[sorted.length - 1].studentName}</div>
        </div></div>
    </div>`;
}

function renderAttendanceReport() {
    return `
    <div class="content-card">
        <div class="card-header"><h3><i class="bi bi-calendar-check"></i>&nbsp; Attendance Report</h3></div>
        <div class="card-body" style="padding:0">
            <div class="table-wrapper">
                <table class="data-table">
                    <thead><tr><th>Student</th><th>Class</th><th>Total Days</th><th>Present</th><th>Absent</th><th>%</th><th>Status</th></tr></thead>
                    <tbody>
                        ${MockData.students.map(s => {
        const totalDays = 180;
        const present = Math.round(totalDays * s.attendance / 100);
        const absent = totalDays - present;
        return `
                            <tr>
                                <td><strong>${s.name}</strong></td>
                                <td>${s.class}</td>
                                <td>${totalDays}</td>
                                <td style="color:var(--success)">${present}</td>
                                <td style="color:var(--danger)">${absent}</td>
                                <td>
                                    <div style="display:flex;align-items:center;gap:8px">
                                        <strong>${s.attendance}%</strong>
                                        ${Components.progressBar(s.attendance, s.attendance >= 90 ? 'var(--success)' : s.attendance >= 75 ? 'var(--warning)' : 'var(--danger)')}
                                    </div>
                                </td>
                                <td>${s.attendance >= 75 ? Components.badge('Regular', 'success') : Components.badge('Irregular', 'danger')}</td>
                            </tr>`;
    }).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    </div>`;
}

function renderFinancialReport() {
    const html = `
    <div class="grid-2" style="margin-bottom:24px">
        <div class="content-card">
            <div class="card-header"><h3>Revenue Overview</h3></div>
            <div class="card-body"><div class="chart-container"><canvas id="finRevenueChart"></canvas></div></div>
        </div>
        <div class="content-card">
            <div class="card-header"><h3>Fee Collection Rate</h3></div>
            <div class="card-body"><div class="chart-container"><canvas id="finCollectionChart"></canvas></div></div>
        </div>
    </div>
    <div class="content-card">
        <div class="card-header"><h3><i class="bi bi-cash-coin"></i>&nbsp; Financial Summary</h3></div>
        <div class="card-body" style="padding:0">
            <div class="table-wrapper">
                <table class="data-table">
                    <thead><tr><th>Class</th><th>Students</th><th>Total Fees</th><th>Collected</th><th>Pending</th><th>Rate</th></tr></thead>
                    <tbody>
                        ${MockData.classes.map(cls => {
        const students = MockData.fees.filter(f => f.class === cls);
        const total = students.reduce((s, f) => s + f.totalFee, 0);
        const paid = students.reduce((s, f) => s + f.paid, 0);
        const rate = total ? Math.round(paid / total * 100) : 0;
        return `
                            <tr>
                                <td><strong>Class ${cls}</strong></td>
                                <td>${students.length}</td>
                                <td>${formatCurrency(total)}</td>
                                <td style="color:var(--success)">${formatCurrency(paid)}</td>
                                <td style="color:var(--danger)">${formatCurrency(total - paid)}</td>
                                <td>
                                    <div style="display:flex;align-items:center;gap:8px">
                                        <strong>${rate}%</strong>
                                        ${Components.progressBar(rate, rate >= 90 ? 'var(--success)' : 'var(--warning)')}
                                    </div>
                                </td>
                            </tr>`;
    }).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    </div>`;

    setTimeout(initFinancialCharts, 100);
    return html;
}

function renderPerformanceReport() {
    const html = `
    <div class="grid-2">
        <div class="content-card">
            <div class="card-header"><h3>Class-wise Performance</h3></div>
            <div class="card-body"><div class="chart-container"><canvas id="perfClassChart"></canvas></div></div>
        </div>
        <div class="content-card">
            <div class="card-header"><h3>Subject-wise Performance</h3></div>
            <div class="card-body"><div class="chart-container"><canvas id="perfSubjectChart"></canvas></div></div>
        </div>
    </div>`;

    setTimeout(initPerformanceCharts, 100);
    return html;
}

function initFinancialCharts() {
    Components.createChart('finRevenueChart', {
        type: 'line',
        data: {
            labels: MockData.monthLabels.slice(-6),
            datasets: [{
                label: 'Revenue',
                data: MockData.monthlyRevenue.slice(-6),
                borderColor: '#10B981', backgroundColor: 'rgba(16,185,129,0.1)', fill: true, tension: 0.4, borderWidth: 2
            }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: false }, x: {} } }
    });

    Components.createChart('finCollectionChart', {
        type: 'doughnut',
        data: {
            labels: ['Collected', 'Pending'],
            datasets: [{
                data: [
                    MockData.fees.reduce((s, f) => s + f.paid, 0),
                    MockData.fees.reduce((s, f) => s + f.due, 0)
                ], backgroundColor: ['#10B981', '#EF4444']
            }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
    });
}

function initPerformanceCharts() {
    const classes = [...new Set(MockData.marks.map(m => m.class))];
    const classAvgs = classes.map(cls => {
        const students = MockData.marks.filter(m => m.class === cls);
        return Math.round(students.reduce((s, m) => s + m.percentage, 0) / students.length);
    });

    Components.createChart('perfClassChart', {
        type: 'bar',
        data: {
            labels: classes.map(c => 'Class ' + c),
            datasets: [{ label: 'Avg %', data: classAvgs, backgroundColor: ['#6366F1', '#8B5CF6', '#06B6D4', '#10B981'].map(c => c + 'BB'), borderRadius: 8 }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, max: 100 }, x: {} } }
    });

    const subjects = ['math', 'english', 'science', 'hindi', 'social', 'cs'];
    const subjectAvgs = subjects.map(s => Math.round(MockData.marks.reduce((sum, m) => sum + m[s], 0) / MockData.marks.length));

    Components.createChart('perfSubjectChart', {
        type: 'radar',
        data: {
            labels: ['Math', 'English', 'Science', 'Hindi', 'Social', 'CS'],
            datasets: [{ label: 'Average', data: subjectAvgs, backgroundColor: 'rgba(99,102,241,0.15)', borderColor: '#6366F1', borderWidth: 2, pointBackgroundColor: '#6366F1' }]
        },
        options: { responsive: true, maintainAspectRatio: false, scales: { r: { beginAtZero: true, max: 100 } }, plugins: { legend: { display: false } } }
    });
}

function getReportGrade(pct) {
    if (pct >= 90) return '<span style="color:var(--success);font-weight:700">A+</span>';
    if (pct >= 80) return '<span style="color:var(--primary);font-weight:700">A</span>';
    if (pct >= 70) return '<span style="color:var(--info);font-weight:700">B+</span>';
    if (pct >= 60) return '<span style="color:var(--warning);font-weight:700">B</span>';
    if (pct >= 50) return '<span style="color:var(--warning);font-weight:700">C</span>';
    return '<span style="color:var(--danger);font-weight:700">F</span>';
}

function generateReport() {
    Components.showModal('Report Generated', `
        <div style="text-align:center;padding:20px 0">
            <div style="width:64px;height:64px;border-radius:50%;background:linear-gradient(135deg,#6366F1,#8B5CF6);display:inline-flex;align-items:center;justify-content:center;font-size:28px;color:white;margin-bottom:16px">
                <i class="bi bi-file-earmark-check"></i>
            </div>
            <h3 style="font-size:18px;margin-bottom:4px">Report Generated!</h3>
            <p style="color:var(--text-muted)">Your report has been generated successfully.</p>
        </div>
    `, `
        <button class="btn btn-outline" onclick="closeModal()">Close</button>
        <button class="btn btn-primary" onclick="closeModal()"><i class="bi bi-download"></i> Download</button>
    `);
}
