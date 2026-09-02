/**
 * ============================================
 * STUDENT.JS — Student Dashboard
 * 100% Student-Scoped & Real Backend Data Only
 * ============================================
 */

registerPage('student-dashboard', function (tab) {
    if (tab === 'announcements') return renderStudentAnnouncements();
    return renderStudentDashboard();
});

async function renderStudentDashboard() {
    let student = null;
    let marksList = [];
    let feeList = [];
    let attendanceList = [];
    let announcementsList = [];

    try {
        // Fetch ONLY the authenticated student's data via backend /me endpoints
        const [studRes, feeRes, attRes, markRes, annRes] = await Promise.all([
            API.students.getMe(),
            API.fees.getMe(),
            API.attendance.getMe(),
            API.marks.getMe(),
            API.announcements.getAll()
        ]);

        student = (studRes && studRes.data) ? studRes.data : (studRes && !studRes.error ? studRes : null);
        feeList = (feeRes && feeRes.data) ? feeRes.data : (Array.isArray(feeRes) ? feeRes : []);
        attendanceList = (attRes && attRes.data) ? attRes.data : (Array.isArray(attRes) ? attRes : []);
        marksList = (markRes && markRes.data) ? markRes.data : (Array.isArray(markRes) ? markRes : []);
        announcementsList = (annRes && annRes.data) ? annRes.data : (Array.isArray(annRes) ? annRes : []);
    } catch (e) {
        console.error('[StudentDashboard] Error loading student data:', e);
    }

    // Fallback if profile not found yet
    if (!student) {
        const sesn = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
        student = { name: sesn.name || 'Student', class: '-', roll: '-', email: sesn.email || '', phone: sesn.userId || '' };
    }

    // Calculate real attendance percentage
    const totalDays = attendanceList.length;
    const presentDays = attendanceList.filter(a => a.present).length;
    const attendancePct = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : (student.attendance || 0);

    // Fee record
    const fee = feeList.length > 0 ? feeList[0] : null;
    const feeTotal = fee ? (Number(fee.totalFee) || 0) : 0;
    const feePaid  = fee ? (Number(fee.paid) || 0) : 0;
    const feeDue   = fee ? (Number(fee.due) || Math.max(0, feeTotal - feePaid)) : 0;
    let feeStatusText = 'No Fee Record';
    let feeBadgeColor = 'secondary';

    if (fee) {
        if (feeTotal > 0 && feePaid >= feeTotal) {
            feeStatusText = 'Fully Paid';
            feeBadgeColor = 'success';
        } else if (feePaid > 0) {
            feeStatusText = `Partially Paid (${formatCurrency(feeDue)} Due)`;
            feeBadgeColor = 'warning';
        } else {
            feeStatusText = `Unpaid (${formatCurrency(feeTotal)} Due)`;
            feeBadgeColor = 'danger';
        }
    }

    // Latest Exam Marks
    const latestMarks = marksList.length > 0 ? marksList[0] : null;
    const avgMarksPct = latestMarks ? (latestMarks.percentage || 0) : (student.avgMarks || 0);

    const html = `
    <!-- Profile Banner -->
    <div class="content-card" style="margin-bottom:24px">
        <div class="card-body" style="padding:24px">
            <div class="profile-header" style="padding:0">
                <div class="profile-avatar" style="width:72px;height:72px;font-size:28px">${(student.name || 'S').charAt(0)}</div>
                <div class="profile-info">
                    <h2 style="font-size:22px">${student.name}</h2>
                    <span class="role-badge"><i class="bi bi-mortarboard"></i> Class ${student.class || '-'} · Roll No: ${student.roll || '-'}</span>
                    <p>${student.email || ''} ${student.phone ? '· ' + student.phone : ''}</p>
                </div>
            </div>
        </div>
    </div>

    <!-- Student Personal Statistics -->
    <div class="stats-grid">
        ${Components.statCard({
            title: 'My Attendance',
            value: totalDays > 0 ? attendancePct + '%' : 'N/A',
            change: totalDays > 0 ? `${presentDays}/${totalDays} days present` : 'No records yet',
            icon: 'calendar-check', iconBg: 'var(--success-light)', iconColor: 'var(--success)', accentColor: 'var(--success)'
        })}
        ${Components.statCard({
            title: 'My Marks Average',
            value: latestMarks ? avgMarksPct + '%' : 'N/A',
            change: latestMarks ? (latestMarks.examName || 'Latest Exam') : 'No exam results yet',
            icon: 'clipboard-data', iconBg: 'var(--primary-light)', iconColor: 'var(--primary)', accentColor: 'var(--primary)'
        })}
        ${Components.statCard({
            title: 'My Fee Status',
            value: fee ? (feeDue <= 0 ? 'Paid' : formatCurrency(feeDue) + ' Due') : 'No Fee Record',
            change: feeStatusText,
            icon: 'cash-coin',
            iconBg: fee && feeDue <= 0 ? 'var(--success-light)' : 'var(--warning-light)',
            iconColor: fee && feeDue <= 0 ? 'var(--success)' : 'var(--warning)',
            accentColor: fee && feeDue <= 0 ? 'var(--success)' : 'var(--warning)'
        })}
        ${Components.statCard({
            title: 'My Class & Section',
            value: student.class || 'N/A',
            change: 'Active Student',
            icon: 'journal-bookmark', iconBg: 'var(--info-light)', iconColor: 'var(--info)', accentColor: 'var(--info)'
        })}
    </div>

    <div class="grid-2" style="margin-bottom:24px">
        <!-- Marks Section -->
        <div class="content-card">
            <div class="card-header">
                <h3>My Exam Marks</h3>
                ${latestMarks ? `<span class="badge badge-info">${latestMarks.examName}</span>` : ''}
            </div>
            <div class="card-body" style="padding:0">
                ${latestMarks ? `
                <div class="table-wrapper">
                    <table class="data-table">
                        <thead><tr><th>Subject</th><th>Marks</th><th>Grade</th></tr></thead>
                        <tbody>
                            <tr><td>Mathematics</td><td><strong>${latestMarks.math}</strong>/100</td><td>${getGrade(latestMarks.math)}</td></tr>
                            <tr><td>English</td><td><strong>${latestMarks.english}</strong>/100</td><td>${getGrade(latestMarks.english)}</td></tr>
                            <tr><td>Science</td><td><strong>${latestMarks.science}</strong>/100</td><td>${getGrade(latestMarks.science)}</td></tr>
                            <tr><td>Hindi</td><td><strong>${latestMarks.hindi}</strong>/100</td><td>${getGrade(latestMarks.hindi)}</td></tr>
                            <tr><td>Social Studies</td><td><strong>${latestMarks.social}</strong>/100</td><td>${getGrade(latestMarks.social)}</td></tr>
                            <tr><td>Computer Science</td><td><strong>${latestMarks.cs}</strong>/100</td><td>${getGrade(latestMarks.cs)}</td></tr>
                        </tbody>
                        <tfoot>
                            <tr style="background:var(--bg-hover)">
                                <td><strong>Total</strong></td>
                                <td><strong>${latestMarks.total}</strong>/600</td>
                                <td><strong>${latestMarks.percentage}%</strong></td>
                            </tr>
                        </tfoot>
                    </table>
                </div>` : '<div style="padding:24px;text-align:center;color:var(--text-muted)"><i class="bi bi-journal-x" style="font-size:28px"></i><p style="margin-top:8px">No exam marks entered for your account yet.</p></div>'}
            </div>
        </div>

        <!-- Subject Radar Performance Chart -->
        <div class="content-card">
            <div class="card-header"><h3>Subject Performance</h3></div>
            <div class="card-body">
                ${latestMarks ? `<div class="chart-container"><canvas id="studentPerformanceChart"></canvas></div>` : '<p style="color:var(--text-muted);text-align:center;padding:32px">Marks radar will be displayed once results are published.</p>'}
            </div>
        </div>
    </div>

    <div class="grid-2" style="margin-bottom:24px">
        <!-- Fee Details -->
        <div class="content-card">
            <div class="card-header">
                <h3>My Fee Record</h3>
                ${fee ? Components.badge(feeStatusText, feeBadgeColor) : '<span class="badge badge-secondary">No Record</span>'}
            </div>
            <div class="card-body">
                ${fee ? `
                <div class="receipt-card" style="border:none;padding:0;max-width:100%">
                    <div class="receipt-row">
                        <span class="label">Total Applicable Fee</span>
                        <span><strong>${formatCurrency(feeTotal)}</strong></span>
                    </div>
                    <div class="receipt-row">
                        <span class="label">Amount Paid</span>
                        <span style="color:var(--success)"><strong>${formatCurrency(feePaid)}</strong></span>
                    </div>
                    <div class="receipt-row">
                        <span class="label">Balance Due</span>
                        <span style="color:${feeDue > 0 ? 'var(--danger)' : 'var(--success)'}"><strong>${formatCurrency(feeDue)}</strong></span>
                    </div>
                </div>` : '<p style="color:var(--text-muted);padding:16px 0">No fee structure assigned to your account.</p>'}
            </div>
        </div>

        <!-- School Announcements -->
        <div class="content-card">
            <div class="card-header"><h3>School Announcements (${announcementsList.length})</h3></div>
            <div class="card-body">
                ${announcementsList.length === 0 ? '<p style="color:var(--text-muted);padding:16px 0">No announcements for your school.</p>' :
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
    </div>

    <!-- Attendance History -->
    <div class="content-card" style="margin-bottom:24px">
        <div class="card-header"><h3>My Attendance Records (${attendanceList.length})</h3></div>
        <div class="card-body" style="padding:0">
            ${attendanceList.length === 0 ? '<p style="color:var(--text-muted);padding:24px;text-align:center">No daily attendance recorded for your account yet.</p>' :
            `<div class="table-wrapper">
                <table class="data-table">
                    <thead><tr><th>Date</th><th>Status</th></tr></thead>
                    <tbody>
                        ${attendanceList.slice(0, 20).map(h => `
                        <tr>
                            <td>${h.date}</td>
                            <td>${Components.statusBadge(h.present ? 'present' : 'absent')}</td>
                        </tr>`).join('')}
                    </tbody>
                </table>
            </div>`}
        </div>
    </div>`;

    setTimeout(() => {
        if (latestMarks) {
            Components.createChart('studentPerformanceChart', {
                type: 'radar',
                data: {
                    labels: ['Math', 'English', 'Science', 'Hindi', 'Social', 'CS'],
                    datasets: [{
                        label: 'Marks',
                        data: [latestMarks.math, latestMarks.english, latestMarks.science, latestMarks.hindi, latestMarks.social, latestMarks.cs],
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
    }, 100);

    return html;
}

function renderStudentAnnouncements() {
    return renderStudentDashboard();
}

function getGrade(m) {
    const marks = Number(m) || 0;
    if (marks >= 90) return Components.badge('A+', 'success');
    if (marks >= 80) return Components.badge('A', 'primary');
    if (marks >= 70) return Components.badge('B+', 'info');
    if (marks >= 60) return Components.badge('B', 'warning');
    if (marks >= 50) return Components.badge('C', 'warning');
    return Components.badge('F', 'danger');
}
