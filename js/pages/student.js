/**
 * ============================================
 * STUDENT.JS - Student Dashboard (View Only)
 * Attendance, marks, fees, announcements
 * ============================================
 */

registerPage('student-dashboard', function (tab) {
    if (tab === 'announcements') return renderStudentAnnouncements();
    return renderStudentDashboard();
});

async function renderStudentDashboard() {
    const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
    let studentId = 1;
    const sFound = getMyStudents().find(s => s.name === user.name);
    if (sFound) studentId = sFound.id;
    const student = getMyStudents().find(s => s.id === studentId) || MockData.students[0];

    const marks = MockData.marks.find(m => m.studentId === student.id);
    const fee = getMyFees().find(f => f.studentId === student.id);

    let feeHistory = typeof DB !== 'undefined' && DB.feePayments ? 
        await DB.feePayments.getByStudent(student.id) : [];

    // Construct simple mock attendance history for demo
    const attendanceHistory = [];
    const today = new Date();
    for (let i = 0; i < 10; i++) {
        const d = new Date(today);
        d.setDate(d.getDate() - i);
        if (d.getDay() === 0 || d.getDay() === 6) continue;
        const isPresent = Math.random() < (student.attendance / 100);
        attendanceHistory.push({ date: d.toISOString().split('T')[0], present: isPresent });
    }

    const html = `
    <!-- Profile Banner -->
    <div class="content-card" style="margin-bottom:24px">
        <div class="card-body" style="padding:24px">
            <div class="profile-header" style="padding:0">
                <div class="profile-avatar" style="width:72px;height:72px;font-size:28px">${student.name.charAt(0)}</div>
                <div class="profile-info">
                    <h2 style="font-size:22px">${student.name}</h2>
                    <span class="role-badge"><i class="bi bi-mortarboard"></i> Class ${student.class} · Roll No: ${student.roll}</span>
                    <p>${student.email} · ${student.phone}</p>
                </div>
            </div>
        </div>
    </div>

    <!-- Stats -->
    <div class="stats-grid">
        ${Components.statCard({ title: 'Attendance', value: student.attendance + '%', change: student.attendance >= 90 ? 'Excellent' : student.attendance >= 75 ? 'Good' : 'Needs Improvement', changeDir: student.attendance >= 75 ? 'up' : 'down', icon: 'calendar-check', iconBg: 'var(--success-light)', iconColor: 'var(--success)', accentColor: 'var(--success)' })}
        ${Components.statCard({ title: 'Overall Marks', value: marks ? marks.percentage + '%' : '-', change: marks ? 'Rank #' + marks.rank : '', icon: 'clipboard-data', iconBg: 'var(--primary-light)', iconColor: 'var(--primary)', accentColor: 'var(--primary)' })}
        ${Components.statCard({ title: 'Fee Status', value: fee ? (fee.status === 'paid' ? 'Paid' : formatCurrency(fee.due) + ' Due') : '-', icon: 'cash-coin', iconBg: fee && fee.status === 'paid' ? 'var(--success-light)' : 'var(--warning-light)', iconColor: fee && fee.status === 'paid' ? 'var(--success)' : 'var(--warning)', accentColor: fee && fee.status === 'paid' ? 'var(--success)' : 'var(--warning)' })}
        ${Components.statCard({ title: 'Exam Rank', value: marks ? '#' + marks.rank : '-', icon: 'trophy', iconBg: 'var(--info-light)', iconColor: 'var(--info)', accentColor: 'var(--info)' })}
    </div>

    <div class="grid-2" style="margin-bottom:24px">
        <!-- Subject Marks -->
        <div class="content-card">
            <div class="card-header">
                <h3>Mid-Term Exam Marks</h3>
                <span class="badge badge-info">2026</span>
            </div>
            <div class="card-body" style="padding:0">
                ${marks ? `
                <div class="table-wrapper">
                    <table class="data-table">
                        <thead><tr><th>Subject</th><th>Marks</th><th>Grade</th></tr></thead>
                        <tbody>
                            <tr><td>Mathematics</td><td><strong>${marks.math}</strong>/100</td><td>${getGrade(marks.math)}</td></tr>
                            <tr><td>English</td><td><strong>${marks.english}</strong>/100</td><td>${getGrade(marks.english)}</td></tr>
                            <tr><td>Science</td><td><strong>${marks.science}</strong>/100</td><td>${getGrade(marks.science)}</td></tr>
                            <tr><td>Hindi</td><td><strong>${marks.hindi}</strong>/100</td><td>${getGrade(marks.hindi)}</td></tr>
                            <tr><td>Social Studies</td><td><strong>${marks.social}</strong>/100</td><td>${getGrade(marks.social)}</td></tr>
                            <tr><td>Computer Science</td><td><strong>${marks.cs}</strong>/100</td><td>${getGrade(marks.cs)}</td></tr>
                        </tbody>
                        <tfoot>
                            <tr style="background:var(--bg-hover)">
                                <td><strong>Total</strong></td>
                                <td><strong>${marks.total}</strong>/600</td>
                                <td><strong>${marks.percentage}%</strong></td>
                            </tr>
                        </tfoot>
                    </table>
                </div>` : '<p style="padding:16px;color:var(--text-muted)">No marks available</p>'}
            </div>
        </div>

        <!-- Subject Performance Chart -->
        <div class="content-card">
            <div class="card-header"><h3>Subject Performance</h3></div>
            <div class="card-body">
                <div class="chart-container">
                    <canvas id="studentPerformanceChart"></canvas>
                </div>
            </div>
        </div>
    </div>

    <div class="grid-2" style="margin-bottom:24px">
        <!-- Fee Details -->
        <div class="content-card">
            <div class="card-header">
                <h3>Fee Details</h3>
                ${fee && fee.status === 'paid' ? Components.badge('Fully Paid', 'success') : ''}
            </div>
            <div class="card-body">
                ${fee ? `
                <div class="receipt-card" style="border:none;padding:0;max-width:100%">
                    <div class="receipt-row">
                        <span class="label">Total Fee</span>
                        <span><strong>${formatCurrency(fee.totalFee)}</strong></span>
                    </div>
                    <div class="receipt-row">
                        <span class="label">Amount Paid</span>
                        <span style="color:var(--success)"><strong>${formatCurrency(fee.paid)}</strong></span>
                    </div>
                    <div class="receipt-row">
                        <span class="label">Due Amount</span>
                        <span style="color:${fee.due > 0 ? 'var(--danger)' : 'var(--success)'}"><strong>${formatCurrency(fee.due)}</strong></span>
                    </div>
                    <div class="receipt-row">
                        <span class="label">Last Payment</span>
                        <span>${fee.date}</span>
                    </div>
                    <div class="receipt-row">
                        <span class="label">Receipt No</span>
                        <span>${fee.receipt}</span>
                    </div>
                    <div class="receipt-total">
                        <div class="receipt-row">
                            <span>Status</span>
                            <span>${Components.statusBadge(fee.status)}</span>
                        </div>
                    </div>
                </div>
                ${fee.status === 'paid' ? `<button class="btn btn-outline" style="margin-top:16px;width:100%" onclick="showReceiptModal()"><i class="bi bi-download"></i> Download Receipt</button>` : ''}
                
                <h4 style="margin-top: 24px; margin-bottom: 12px; font-size: 14px; color: var(--text-muted); text-transform: uppercase;">Payment History</h4>
                ${feeHistory.length > 0 ? `
                    <div style="max-height: 200px; overflow-y: auto;">
                        <table class="data-table" style="font-size: 13px;">
                            <thead><tr><th>Date</th><th>Amount</th><th>Method</th></tr></thead>
                            <tbody>
                                ${feeHistory.map(p => `<tr><td>${p.date ? p.date.split(' ')[0] : '-'}</td><td><strong style="color:var(--success)">${formatCurrency(p.amount)}</strong></td><td>${p.paymentMethod || 'Cash'}</td></tr>`).join('')}
                            </tbody>
                        </table>
                    </div>
                ` : '<p style="color:var(--text-muted); font-size:13px">No past payments recorded.</p>'}

                ` : '<p style="color:var(--text-muted)">No fee information available</p>'}
            </div>
        </div>

        <!-- Announcements -->
        <div class="content-card">
            <div class="card-header"><h3>Announcements</h3></div>
            <div class="card-body">
                ${MockData.announcements.slice(0, 4).map(a => Components.announcement(a)).join('')}
            </div>
        </div>
    </div>

    <div class="grid-2" style="margin-bottom:24px">
        <!-- Attendance Chart -->
        <div class="content-card">
            <div class="card-header"><h3>Attendance Trend</h3></div>
            <div class="card-body">
                <div class="chart-container" style="height:200px">
                    <canvas id="studentAttendanceChart"></canvas>
                </div>
            </div>
        </div>
        
        <!-- Attendance History -->
        <div class="content-card">
            <div class="card-header"><h3>Recent Attendance</h3></div>
            <div class="card-body">
                <table class="data-table">
                    <thead><tr><th>Date</th><th>Status</th></tr></thead>
                    <tbody>
                        ${attendanceHistory.map(h => `<tr><td>${h.date}</td><td>${Components.statusBadge(h.present ? 'present' : 'absent')}</td></tr>`).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    </div>`;

    setTimeout(() => {
        if (marks) {
            Components.createChart('studentPerformanceChart', {
                type: 'radar',
                data: {
                    labels: ['Math', 'English', 'Science', 'Hindi', 'Social', 'CS'],
                    datasets: [{
                        label: 'Marks',
                        data: [marks.math, marks.english, marks.science, marks.hindi, marks.social, marks.cs],
                        backgroundColor: 'rgba(99, 102, 241, 0.15)',
                        borderColor: '#6366F1',
                        borderWidth: 2,
                        pointBackgroundColor: '#6366F1'
                    }]
                },
                options: {
                    responsive: true, maintainAspectRatio: false,
                    scales: { r: { beginAtZero: true, max: 100 } },
                    plugins: { legend: { display: false } }
                }
            });
        }

        Components.createChart('studentAttendanceChart', {
            type: 'line',
            data: {
                labels: Array.from({ length: 30 }, (_, i) => i + 1),
                datasets: [{
                    label: 'Attendance',
                    data: MockData.attendanceTrend,
                    borderColor: '#10B981',
                    backgroundColor: 'rgba(16, 185, 129, 0.08)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 0
                }]
            },
            options: {
                responsive: true, maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { y: { min: 70, max: 100 }, x: {} }
            }
        });
    }, 100);

    return html;
}

function renderStudentAnnouncements() {
    return `
    <div class="content-card">
        <div class="card-header"><h3>All Announcements</h3></div>
        <div class="card-body">
            ${MockData.announcements.map(a => Components.announcement(a)).join('')}
        </div>
    </div>`;
}

function getGrade(marks) {
    if (marks >= 90) return Components.badge('A+', 'success');
    if (marks >= 80) return Components.badge('A', 'primary');
    if (marks >= 70) return Components.badge('B+', 'info');
    if (marks >= 60) return Components.badge('B', 'warning');
    if (marks >= 50) return Components.badge('C', 'warning');
    return Components.badge('F', 'danger');
}

function showReceiptModal() {
    const fee = MockData.fees.find(f => f.studentId === 1);
    const student = MockData.students[0];
    const school = Components.getCurrentSchool();
    Components.showModal('Fee Receipt', `
        <div class="receipt-card" style="margin:0 auto">
            <div class="receipt-header">
                ${school.logo ? `<img src="${school.logo}" style="height:40px;margin-bottom:8px">` : ''}
                <h3 style="font-size:18px;font-weight:700;margin-bottom:4px">${school.name}</h3>
                <p style="font-size:13px;color:var(--text-muted)">Fee Payment Receipt</p>
                <p style="font-size:12px;color:var(--text-muted);margin-top:8px">Receipt No: ${fee.receipt}</p>
            </div>
            <div class="receipt-row"><span class="label">Student Name</span><span><strong>${student.name}</strong></span></div>
            <div class="receipt-row"><span class="label">Class</span><span>${student.class}</span></div>
            <div class="receipt-row"><span class="label">Roll No</span><span>${student.roll}</span></div>
            <div class="receipt-row"><span class="label">Payment Date</span><span>${fee.date}</span></div>
            <div class="receipt-row"><span class="label">Total Fee</span><span>${formatCurrency(fee.totalFee)}</span></div>
            <div class="receipt-row"><span class="label">Amount Paid</span><span style="color:var(--success)">${formatCurrency(fee.paid)}</span></div>
            <div class="receipt-total">
                <div class="receipt-row"><span><strong>Balance Due</strong></span><span><strong>${formatCurrency(fee.due)}</strong></span></div>
            </div>
            <p style="text-align:center;font-size:11px;color:var(--text-muted);margin-top:16px">This is a computer generated receipt.</p>
        </div>
    `, `
        <button class="btn btn-outline" onclick="closeModal()">Close</button>
        <button class="btn btn-primary" onclick="window.print()"><i class="bi bi-printer"></i> Print</button>
    `);
}
