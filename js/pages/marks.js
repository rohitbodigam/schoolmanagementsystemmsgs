/**
 * ============================================
 * MARKS.JS - Marks & Exam Management Page
 * Create Exam -> Define Subjects -> Enter Marks
 * Auto-calculation of Rank, Percentage, Grade
 * ============================================
 */

// Session-level exam cache
let _cachedExams = [];
let selectedExamId = null;

registerPage('marks', async function () {
    return await renderMarksPage();
});

async function renderMarksPage() {
    const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
    const isStudent = user.role === 'student';

    // Fetch exams from API
    if (_cachedExams.length === 0) {
        try {
            const res = await API.exams.getBySchool(user.schoolId);
            _cachedExams = (res && res.data) ? res.data : [];
        } catch(e) {
            console.error('[Marks] Exams load error:', e);
            _cachedExams = [];
        }
    }

    const exam = _cachedExams.find(e => e.id === selectedExamId) || _cachedExams[0] || null;
    
    if (!exam) {
        return `<div class="content-card" style="padding:40px;text-align:center">
            <i class="bi bi-clipboard-x" style="font-size:48px;color:var(--text-muted)"></i>
            <h3 style="margin-top:16px">No Exams Created Yet</h3>
            ${!isStudent ? `<button class="btn btn-primary" style="margin-top:12px" onclick="showCreateExamModal()">Create First Exam</button>` : ''}
        </div>`;
    }

    // Sort results for ranking display
    const results = (exam.results || []).sort((a, b) => b.percentage - a.percentage);
    const passCount = results.filter(r => r.percentage >= 40).length;
    const avgPct = results.length ? Math.round(results.reduce((s, r) => s + r.percentage, 0) / results.length) : 0;

    const html = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px">
        <div style="display:flex;align-items:center;gap:12px">
            <h2 style="font-size:20px;font-weight:700">${exam.name} <span class="badge badge-outline" style="font-size:12px;font-weight:400">Class ${exam.class}</span></h2>
            <select class="filter-select" onchange="selectedExamId=this.value; navigateTo('marks')">
                ${_cachedExams.map(e => `<option value="${e.id}" ${e.id === exam.id ? 'selected' : ''}>${e.name} (${e.class})</option>`).join('')}
            </select>
        </div>
        ${!isStudent ? `
        <div style="display:flex;gap:8px">
            <button class="btn btn-primary btn-sm" onclick="showCreateExamModal()"><i class="bi bi-plus-lg"></i> Create Exam</button>
            <button class="btn btn-outline btn-sm" onclick="showConfigureSubjectsModal(${exam.id})"><i class="bi bi-gear"></i> Configure Subjects</button>
            <button class="btn btn-warning btn-sm" onclick="showEnterMarksModal(${exam.id})"><i class="bi bi-pencil-square"></i> Enter Marks</button>
        </div>` : ''}
    </div>

    <!-- Stats -->
    <div class="stats-grid">
        ${Components.statCard({ title: 'Class Average', value: avgPct + '%', icon: 'graph-up', iconBg: 'var(--primary-light)', iconColor: 'var(--primary)' })}
        ${Components.statCard({ title: 'Pass Rate', value: (results.length ? Math.round(passCount/results.length*100) : 0) + '%', icon: 'check-circle', iconBg: 'var(--success-light)', iconColor: 'var(--success)' })}
        ${Components.statCard({ title: 'Subjects', value: (exam.subjects || []).length, icon: 'book', iconBg: 'var(--info-light)', iconColor: 'var(--info)' })}
        ${Components.statCard({ title: 'Students', value: results.length, icon: 'people', iconBg: 'var(--warning-light)', iconColor: 'var(--warning)' })}
    </div>

    ${results.length > 0 ? `
    <div class="content-card">
        <div class="card-header">
            <h3>Exam Results & Ranking</h3>
            <button class="btn btn-outline btn-sm" onclick="exportResults(${exam.id})"><i class="bi bi-download"></i> Export</button>
        </div>
        <div class="card-body" style="padding:0">
            <div class="table-wrapper">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Rank</th>
                            <th>Student</th>
                            ${(exam.subjects || []).map(s => `<th>${s.name} <br><small style="font-weight:400;color:var(--text-muted)">/${s.maxMarks}</small></th>`).join('')}
                            <th>Total</th>
                            <th>%</th>
                            <th>Grade</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${results.map((r, i) => `
                        <tr style="${i < 3 ? 'background:rgba(99, 102, 241, 0.05)' : ''}">
                            <td>
                                <div class="rank-badge ${i === 0 ? 'gold' : i === 1 ? 'silver' : i === 2 ? 'bronze' : 'default'}">${i + 1}</div>
                            </td>
                            <td>${Components.userCell(r.studentName, '')}</td>
                            ${(exam.subjects || []).map(s => `<td>${r.marks[s.name] ?? '-'}</td>`).join('')}
                            <td><strong>${r.total}</strong> / ${r.maxTotal}</td>
                            <td><strong style="color:${r.percentage >= 80 ? 'var(--success)' : r.percentage >= 60 ? 'var(--warning)' : 'var(--danger)'}">${r.percentage}%</strong></td>
                            <td>${Components.badge(r.grade || '-', (r.percentage >= 80 ? 'success' : r.percentage >= 60 ? 'primary' : 'danger'))}</td>
                        </tr>`).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    </div>` : `
    <div class="content-card" style="padding:40px;text-align:center">
        <i class="bi bi-clipboard-plus" style="font-size:32px;color:var(--text-muted)"></i>
        <p style="margin-top:12px;color:var(--text-muted)">No marks entered for this exam yet.</p>
        ${!isStudent ? `<button class="btn btn-primary btn-sm" style="margin-top:8px" onclick="showEnterMarksModal(${exam.id})">Enter Marks Now</button>` : ''}
    </div>`}
    `;

    return html;
}

// --- Modals & Handlers ---

function showCreateExamModal() {
    const body = `
        ${Components.formField('Exam Name', '<input class="form-input-custom" id="examName" placeholder="e.g. Final Term Oct 2026">')}
        ${Components.formField('Exam Type', '<select class="form-input-custom" id="examType"><option>Mid-Term</option><option>Final-Term</option><option>Unit Test</option><option>Quarterly</option></select>')}
        ${Components.formField('Class', `<select class="form-input-custom" id="examClass">${getMyClasses().map(c => `<option>${c}</option>`).join('')}</select>`)}
        ${Components.formField('Date', '<input class="form-input-custom" type="date" id="examDate">')}
    `;
    Components.showModal('Create New Exam', body, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveNewExam()">Next: Add Subjects</button>
    `);
}

async function saveNewExam() {
    const name = document.getElementById('examName').value.trim();
    const type = document.getElementById('examType').value;
    const cls = document.getElementById('examClass').value;
    const date = document.getElementById('examDate').value;

    if (!name || !date) return;

    const newId = Math.max(..._cachedExams.map(e => e.id), 0) + 1;
    const newExam = { id: newId, name, type, class: cls, date, status: 'scheduled', subjects: [], results: [] };
    try {
        const res = await API.exams.create({ ...newExam, schoolId: JSON.parse(localStorage.getItem('schoolsync_user') || '{}').schoolId });
        if (res && res.data) { _cachedExams.push(res.data); selectedExamId = res.data.id; }
        else { _cachedExams.push(newExam); selectedExamId = newId; }
    } catch(e) { _cachedExams.push(newExam); selectedExamId = newId; }
    
    closeModal();
    showConfigureSubjectsModal(newId);
}

function showConfigureSubjectsModal(id) {
    const exam = _cachedExams.find(e => String(e.id) === String(id));
    if (!exam) return;

    const classSubjects = (exam && exam.subjects) ? exam.subjects : [];
    
    const body = `
        <p style="font-size:13px;color:var(--text-muted);margin-bottom:12px">Select subjects for <strong>${exam.name}</strong> and set total marks.</p>
        <div id="subjectConfigList">
            ${classSubjects.map(s => `
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:10px;padding:8px;background:var(--bg-hover);border-radius:8px">
                <input type="checkbox" class="exam-subject-check" value="${s.name || s}" style="width:18px;height:18px" checked>
                <span style="flex:1;font-size:14px;font-weight:600">${s.name || s}</span>
                <div style="display:flex;align-items:center;gap:8px">
                    <span style="font-size:12px;color:var(--text-muted)">Max Marks:</span>
                    <input type="number" class="exam-subject-max" data-subject="${s.name || s}" value="${s.maxMarks || 100}" style="width:60px;padding:4px;border:1px solid var(--border-color);border-radius:4px;text-align:center">
                </div>
            </div>`).join('')}
        </div>
    `;
    Components.showModal('Configure Subjects', body, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveExamSubjects('${id}')">Save Configuration</button>
    `);
}

function saveExamSubjects(id) {
    const exam = _cachedExams.find(e => String(e.id) === String(id));
    if (!exam) return;

    const subjects = [];
    document.querySelectorAll('.exam-subject-check:checked').forEach(cb => {
        const name = cb.value;
        const maxInput = document.querySelector(`.exam-subject-max[data-subject="${name}"]`);
        subjects.push({ name, maxMarks: Number(maxInput ? maxInput.value : 100) || 100 });
    });

    exam.subjects = subjects;
    closeModal();
    selectedExamId = id;
    navigateTo('marks');
}

async function showEnterMarksModal(id) {
    const exam = _cachedExams.find(e => String(e.id) === String(id));
    if (!exam || !exam.subjects.length) {
        alert("Please configure subjects first!");
        return;
    }

    // Always fetch from API — students table is the single source of truth.
    // getMyStudents() relies on window._saStudents which may not be populated.
    let allStudents = [];
    try {
        const res = await API.students.getAll({ status: 'active' });
        const raw = Array.isArray(res) ? res : (res && res.data ? res.data : []);
        allStudents = raw.filter(s => s.status !== 'archived');
    } catch(e) {
        console.error('[Marks] Failed to load students:', e);
        allStudents = getMyStudents(); // graceful fallback
    }

    const students = allStudents.filter(s => s.class === exam.class);
    
    let html = `
        <div style="height:400px;overflow-y:auto;padding-right:8px" id="marksEntryForm">
            ${students.map(s => {
                const result = (exam.results || []).find(r => String(r.studentId) === String(s.id));
                return `
                <div class="student-mark-row" style="margin-bottom:16px;padding-bottom:16px;border-bottom:1px solid var(--border-light)">
                    <div style="font-weight:700;margin-bottom:8px;font-size:14px">${s.name} <small style="font-weight:400">#${s.roll || ''}</small></div>
                    <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(120px, 1fr));gap:12px">
                        ${exam.subjects.map(sub => `
                        <div>
                            <label style="display:block;font-size:11px;color:var(--text-muted);margin-bottom:2px">${sub.name} (/${sub.maxMarks})</label>
                            <input type="number" class="student-subj-mark" data-student="${s.id}" data-subject="${sub.name}" 
                                value="${result && result.marks ? (result.marks[sub.name] ?? '') : ''}" 
                                style="width:100%;padding:6px;border:1px solid var(--border-color);border-radius:6px;font-size:13px">
                        </div>
                        `).join('')}
                    </div>
                </div>`;
            }).join('') || '<p>No students found in this class. Add students first.</p>'}
        </div>
    `;

    Components.showModal(`Enter Marks: ${exam.name}`, html, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveMarks('${id}')">Calculate & Save</button>
    `, 'lg');
}

async function saveMarks(examId) {
    const exam = _cachedExams.find(e => String(e.id) === String(examId));
    if (!exam) return;

    const results = [];
    const maxTotal = exam.subjects.reduce((sum, s) => sum + s.maxMarks, 0);

    const studentInputs = document.querySelectorAll('.student-subj-mark');
    const studentIds = [...new Set([...studentInputs].map(i => i.dataset.student))];

    const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');

    studentIds.forEach(sid => {
        const student = getMyStudents().find(s => String(s.id) === String(sid));
        const marks = {};
        let total = 0;

        exam.subjects.forEach(sub => {
            const input = document.querySelector(`.student-subj-mark[data-student="${sid}"][data-subject="${sub.name}"]`);
            const val = Number(input.value) || 0;
            marks[sub.name] = val;
            total += val;
        });

        const pct = maxTotal > 0 ? Number((total / maxTotal * 100).toFixed(2)) : 0;
        let grade = 'F';
        if (pct >= 90) grade = 'A+';
        else if (pct >= 80) grade = 'A';
        else if (pct >= 70) grade = 'B+';
        else if (pct >= 60) grade = 'B';
        else if (pct >= 50) grade = 'C';
        else if (pct >= 40) grade = 'D';

        results.push({
            studentId: student.id,
            studentName: student.name,
            marks,
            total,
            maxTotal,
            percentage: pct,
            grade
        });
    });

    // Assign Class Rank
    results.sort((a, b) => b.percentage - a.percentage);
    results.forEach((r, i) => r.classRank = i + 1);

    exam.results = results;
    exam.status = 'completed';

    // Save each student's marks to Supabase
    let savedToCloud = false;
    if (typeof DB !== 'undefined' && DB.marks) {
        let allOk = true;
        for (const r of results) {
            // Build flat marks object for Supabase columns
            const marksObj = {
                math:    r.marks['Mathematics'] || r.marks['Math'] || 0,
                english: r.marks['English'] || 0,
                science: r.marks['Science'] || 0,
                hindi:   r.marks['Hindi'] || 0,
                social:  r.marks['Social Studies'] || r.marks['Social'] || 0,
                cs:      r.marks['Computer Science'] || r.marks['CS'] || 0,
                class:   exam.class
            };
            const ok = await DB.marks.upsert(r.studentId, exam.name, marksObj);
            if (!ok) { allOk = false; console.error('[SchoolSync] Failed to save marks for', r.studentName); }
        }
        savedToCloud = allOk;
    }

    // Persist to localStorage too
    // Persist via API
    try { await API.exams.update(examId, { results: exam.results }); } catch(e) { console.error('[Marks] Save error:', e); }

    closeModal();
    Components.showModal('Marks Saved!', `
        <div style="text-align:center;padding:16px">
            <div style="width:56px;height:56px;border-radius:50%;background:var(--success-light);display:inline-flex;align-items:center;justify-content:center;font-size:24px;color:var(--success);margin-bottom:12px">
                <i class="bi bi-check-lg"></i>
            </div>
            <h3 style="margin-bottom:4px">Marks Saved!</h3>
            <p style="color:var(--text-muted);font-size:13px">${results.length} student results calculated for <strong>${exam.name}</strong>.</p>
            <p style="font-size:12px;margin-top:8px;color:${savedToCloud ? 'var(--success)' : 'var(--warning)'}">
                <i class="bi bi-${savedToCloud ? 'cloud-check' : 'cloud-slash'}"></i>
                ${savedToCloud ? 'Synced to cloud database ✓' : 'Saved locally only (check connection)'}
            </p>
        </div>
    `, `<button class="btn btn-primary" onclick="closeModal(); navigateTo('marks')">View Results</button>`);
}


function exportResults(examId) {
    const exam = _cachedExams.find(e => e.id === examId);
    if (!exam || !exam.results || !exam.results.length) {
        Components.showNotification('No results to export.', 'info');
        return;
    }

    // Build CSV header
    const subjectHeaders = (exam.subjects || []).map(s => s.name).join(',');
    const headerRow = `Rank,Name,${subjectHeaders},Total,Max Total,Percentage,Grade`;

    // Build CSV rows
    const rows = exam.results.map((r, i) => {
        const subjectValues = (exam.subjects || []).map(s => r.marks[s.name] ?? 0).join(',');
        return `${i + 1},"${r.studentName}",${subjectValues},${r.total},${r.maxTotal},${r.percentage},${r.grade}`;
    });

    const csvContent = [
        `# Exam: ${exam.name}  |  Class: ${exam.class}  |  Exported: ${new Date().toLocaleDateString()}`,
        headerRow,
        ...rows
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `${exam.name.replace(/\s+/g, '_')}_Results.csv`;
    a.click();
    URL.revokeObjectURL(url);
    Components.showNotification(`Exported ${exam.results.length} results as CSV!`, 'success');
}

