/**
 * ============================================
 * TIMETABLE.JS - Class Schedule / Timetable Generator
 * Features auto-generation and manual customization
 * ============================================
 */

registerPage('timetable', function () {
    return renderTimetablePage();
});

function renderTimetablePage() {
    return `
    <div class="content-card">
        <div class="card-header" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 15px;">
            <div>
                <h3>Class Schedule / Timetable</h3>
                <p class="text-muted">Generate and customize class timetables without teacher collisions.</p>
            </div>
            <div>
                <button class="btn btn-outline" onclick="toggleTTSettings()">
                    <i class="bi bi-gear"></i> Settings
                </button>
            </div>
        </div>
        <div class="card-body">
            <!-- Global Settings Panel -->
            <div id="ttSettingsPanel" style="display: none; background: var(--bg-hover); padding: 20px; border-radius: 12px; border: 1px solid var(--border-light); margin-bottom: 25px;">
                <h4 style="margin-bottom: 15px;"><i class="bi bi-clock"></i> Timetable Structure Settings</h4>
                <div class="grid-4" style="gap: 15px;">
                    <div class="form-group">
                        <label class="form-label">Start Time</label>
                        <input type="time" class="form-control" id="ttsStartTime" value="08:30">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Period Duration (mins)</label>
                        <input type="number" class="form-control" id="ttsPeriodLen" value="45">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Total Periods</label>
                        <input type="number" class="form-control" id="ttsTotalPeriods" value="8">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Break 1 After Period</label>
                        <input type="number" class="form-control" id="ttsBreak1After" value="2" placeholder="e.g. 2">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Break 1 Duration</label>
                        <input type="number" class="form-control" id="ttsBreak1Len" value="15">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Lunch After Period</label>
                        <input type="number" class="form-control" id="ttsLunchAfter" value="5" placeholder="e.g. 5">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Lunch Duration</label>
                        <input type="number" class="form-control" id="ttsLunchLen" value="45">
                    </div>
                </div>
                <div style="margin-top: 15px;">
                    <button class="btn btn-primary" onclick="applyTTSettings()">Apply & Rebuild Grid</button>
                    <span style="font-size: 12px; color: var(--text-muted); margin-left: 10px;">Warning: This will clear the current grid.</span>
                </div>
            </div>

            <div class="grid-2" style="gap: 20px; align-items: end; max-width: 600px; margin-bottom: 20px;">
                <div class="form-group" style="margin-bottom: 0;">
                    <label class="form-label">Select Class</label>
                    <select class="form-control" id="ttClassSelect" onchange="loadTimetable(this.value)">
                        <option value="">-- Choose Class --</option>
                        ${getMyClasses().map(c => `<option value="${c}">${c}</option>`).join('')}
                    </select>
                </div>
                <div style="display: flex; gap: 10px;">
                    <button class="btn btn-primary" id="btnAutoGenerate" onclick="autoGenerateTimetable()">
                        <i class="bi bi-magic"></i> Auto Generate
                    </button>
                    <button class="btn btn-outline" onclick="addPeriodRow()">
                        <i class="bi bi-plus"></i> Add Row
                    </button>
                </div>
            </div>

            <div id="timetableEditorContainer" style="display: none;">
                <div class="table-wrapper">
                    <table class="data-table" id="timetableEditor">
                        <thead>
                            <tr>
                                <th>Period / Time</th>
                                <th>Monday</th>
                                <th>Tuesday</th>
                                <th>Wednesday</th>
                                <th>Thursday</th>
                                <th>Friday</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            <!-- Rows injected here -->
                        </tbody>
                    </table>
                </div>
                <div style="margin-top: 20px; text-align: right;">
                    <button class="btn btn-primary" onclick="saveTimetable()">
                        <i class="bi bi-save"></i> Save Timetable
                    </button>
                </div>
            </div>
            
            <div id="ttEmptyState">
                ${Components.emptyState('calendar3', 'No Class Selected', 'Please select a class to view or generate its timetable.')}
            </div>
        </div>
    </div>
    `;
}

// Temporary store for the current timetable being edited
let currentTimetable = [];
let currentTTClass = '';

function toggleTTSettings() {
    const p = document.getElementById('ttSettingsPanel');
    p.style.display = p.style.display === 'none' ? 'block' : 'none';
}

function applyTTSettings() {
    if (!currentTTClass) {
        alert("Please select a class first to apply this grid to.");
        return;
    }
    const startTimeStr = document.getElementById('ttsStartTime').value || '08:30';
    const periodLen = parseInt(document.getElementById('ttsPeriodLen').value) || 45;
    const totalPeriods = parseInt(document.getElementById('ttsTotalPeriods').value) || 8;
    const break1After = parseInt(document.getElementById('ttsBreak1After').value) || 2;
    const break1Len = parseInt(document.getElementById('ttsBreak1Len').value) || 15;
    const lunchAfter = parseInt(document.getElementById('ttsLunchAfter').value) || 5;
    const lunchLen = parseInt(document.getElementById('ttsLunchLen').value) || 45;

    let [hours, mins] = startTimeStr.split(':').map(Number);
    let currentTime = new Date();
    currentTime.setHours(hours, mins, 0, 0);

    const formatTime = (d) => {
        return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    };

    const newGrid = [];
    let pCount = 0;

    for (let i = 1; i <= totalPeriods; i++) {
        pCount++;
        let startStr = formatTime(currentTime);
        currentTime.setMinutes(currentTime.getMinutes() + periodLen);
        let endStr = formatTime(currentTime);
        
        newGrid.push({ time: `${startStr} - ${endStr}`, mon: '', tue: '', wed: '', thu: '', fri: '', isBreak: false });

        if (pCount === break1After) {
            let bStart = formatTime(currentTime);
            currentTime.setMinutes(currentTime.getMinutes() + break1Len);
            let bEnd = formatTime(currentTime);
            newGrid.push({ time: `${bStart} - ${bEnd}`, mon: 'SHORT BREAK', tue: 'SHORT BREAK', wed: 'SHORT BREAK', thu: 'SHORT BREAK', fri: 'SHORT BREAK', isBreak: true });
        } else if (pCount === lunchAfter) {
            let lStart = formatTime(currentTime);
            currentTime.setMinutes(currentTime.getMinutes() + lunchLen);
            let lEnd = formatTime(currentTime);
            newGrid.push({ time: `${lStart} - ${lEnd}`, mon: 'LUNCH BREAK', tue: 'LUNCH BREAK', wed: 'LUNCH BREAK', thu: 'LUNCH BREAK', fri: 'LUNCH BREAK', isBreak: true });
        }
    }

    currentTimetable = newGrid;
    renderTimetableEditor();
    toggleTTSettings();
}

function loadTimetable(className) {
    currentTTClass = className;
    if (!className) {
        document.getElementById('timetableEditorContainer').style.display = 'none';
        document.getElementById('ttEmptyState').style.display = 'block';
        return;
    }

    document.getElementById('ttEmptyState').style.display = 'none';
    document.getElementById('timetableEditorContainer').style.display = 'block';

    const existing = localStorage.getItem('tt_' + className);
    if (existing) {
        currentTimetable = JSON.parse(existing);
    } else {
        // Default empty structure
        currentTimetable = [
            { time: '08:30 AM - 09:15 AM', mon: '', tue: '', wed: '', thu: '', fri: '', isBreak: false },
            { time: '09:15 AM - 10:00 AM', mon: '', tue: '', wed: '', thu: '', fri: '', isBreak: false },
            { time: '10:00 AM - 10:15 AM', mon: 'BREAK', tue: 'BREAK', wed: 'BREAK', thu: 'BREAK', fri: 'BREAK', isBreak: true },
            { time: '10:15 AM - 11:00 AM', mon: '', tue: '', wed: '', thu: '', fri: '', isBreak: false },
            { time: '11:00 AM - 11:45 AM', mon: '', tue: '', wed: '', thu: '', fri: '', isBreak: false },
            { time: '11:45 AM - 12:30 PM', mon: 'LUNCH', tue: 'LUNCH', wed: 'LUNCH', thu: 'LUNCH', fri: 'LUNCH', isBreak: true },
            { time: '12:30 PM - 01:15 PM', mon: '', tue: '', wed: '', thu: '', fri: '', isBreak: false },
            { time: '01:15 PM - 02:00 PM', mon: '', tue: '', wed: '', thu: '', fri: '', isBreak: false }
        ];
    }

    renderTimetableEditor();
}

function renderTimetableEditor() {
    const tbody = document.querySelector('#timetableEditor tbody');
    if (!tbody) return;

    tbody.innerHTML = currentTimetable.map((row, index) => {
        if (row.isBreak) {
            return `
            <tr style="background: var(--bg-hover);">
                <td><input type="text" class="form-control" value="${row.time}" onchange="updateTT(${index}, 'time', this.value)" style="width: 140px;"></td>
                <td colspan="5" style="text-align: center; font-weight: bold; color: var(--text-muted); letter-spacing: 2px;">
                    <input type="text" class="form-control" value="${row.mon}" onchange="updateTTBreak(${index}, this.value)" style="text-align: center; background: transparent; border: none; font-weight: bold;">
                </td>
                <td>
                    <button class="btn btn-sm btn-outline" onclick="removePeriodRow(${index})" style="color: var(--danger); border-color: var(--danger);">
                        <i class="bi bi-trash"></i>
                    </button>
                </td>
            </tr>`;
        }

        return `
        <tr>
            <td><input type="text" class="form-control" value="${row.time}" onchange="updateTT(${index}, 'time', this.value)" style="width: 140px;" placeholder="e.g. 08:30 AM"></td>
            <td><input type="text" class="form-control" value="${row.mon}" onchange="updateTT(${index}, 'mon', this.value)" placeholder="Subject"></td>
            <td><input type="text" class="form-control" value="${row.tue}" onchange="updateTT(${index}, 'tue', this.value)" placeholder="Subject"></td>
            <td><input type="text" class="form-control" value="${row.wed}" onchange="updateTT(${index}, 'wed', this.value)" placeholder="Subject"></td>
            <td><input type="text" class="form-control" value="${row.thu}" onchange="updateTT(${index}, 'thu', this.value)" placeholder="Subject"></td>
            <td><input type="text" class="form-control" value="${row.fri}" onchange="updateTT(${index}, 'fri', this.value)" placeholder="Subject"></td>
            <td>
                <button class="btn btn-sm btn-outline" onclick="removePeriodRow(${index})" style="color: var(--danger); border-color: var(--danger);">
                    <i class="bi bi-trash"></i>
                </button>
            </td>
        </tr>`;
    }).join('');
}

function updateTT(index, field, value) {
    currentTimetable[index][field] = value;
}

function updateTTBreak(index, value) {
    currentTimetable[index].mon = value;
    currentTimetable[index].tue = value;
    currentTimetable[index].wed = value;
    currentTimetable[index].thu = value;
    currentTimetable[index].fri = value;
}

function addPeriodRow() {
    if (!currentTTClass) {
        alert("Please select a class first.");
        return;
    }
    currentTimetable.push({ time: '', mon: '', tue: '', wed: '', thu: '', fri: '', isBreak: false });
    renderTimetableEditor();
}

function removePeriodRow(index) {
    currentTimetable.splice(index, 1);
    renderTimetableEditor();
}

/**
 * Smart Auto Generate: Assigns subjects while avoiding teacher collisions.
 * It checks other classes saved in localStorage to ensure the same teacher isn't booked twice at the same time.
 */
async function autoGenerateTimetable() {
    if (!currentTTClass) {
        alert("Please select a class to generate a timetable for.");
        return;
    }

    const btn = document.getElementById('btnAutoGenerate');
    const originalText = btn.innerHTML;
    btn.innerHTML = '<i class="bi bi-hourglass-split"></i> Generating...';
    btn.disabled = true;

    try {
        // Gather constraints
        const allClasses = getMyClasses();
        const otherTimetables = {};
        allClasses.forEach(c => {
            if (c !== currentTTClass) {
                const saved = localStorage.getItem('tt_' + c);
                if (saved) otherTimetables[c] = JSON.parse(saved);
            }
        });

        const teachers = getMyTeachers();
        const subjectTeacherMap = {};
        const teacherAssignments = {};
        teachers.forEach(t => {
            if (t.classes && t.classes.length > 0) {
                t.classes.forEach(c => {
                    teacherAssignments[c + '_' + t.subject] = t.name;
                });
            } else {
                subjectTeacherMap[t.subject] = t.name; 
            }
        });

        const defaultSubs = ['Mathematics', 'Physics', 'Chemistry', 'English Literature', 'Computer Science & AI', 'Biology'];
        const subjectsToAssign = (MockData.classSubjects && MockData.classSubjects[currentTTClass]) || 
                                 (Array.isArray(MockData.subjects) && MockData.subjects.length ? MockData.subjects.map(s => s.name || s) : defaultSubs);

        const classData = {
            className: currentTTClass,
            emptyGrid: currentTimetable,
            subjects: subjectsToAssign,
            teacherMap: teacherAssignments,
            otherClasses: otherTimetables
        };

        const res = await API.ai.generateTimetable(classData);

        if ((res && res.success && res.grid) || (res && res.data && res.data.grid)) {
            currentTimetable = res.grid || res.data.grid;
            renderTimetableEditor();
            if (typeof Components !== 'undefined' && Components.showNotification) {
                Components.showNotification("Timetable successfully generated by AI! ✨", "success");
            } else {
                alert("Timetable successfully generated by AI!");
            }
        } else {
            alert("Failed to generate timetable: " + (res && res.error ? res.error : 'Unknown error'));
        }
    } catch (err) {
        console.error("AI Generation Error", err);
        alert("An error occurred while generating the timetable.");
    } finally {
        btn.innerHTML = originalText;
        btn.disabled = false;
    }
}

function saveTimetable() {
    if (!currentTTClass) return;
    
    // Save to localStorage for persistence
    localStorage.setItem('tt_' + currentTTClass, JSON.stringify(currentTimetable));
    
    alert(`Timetable for ${currentTTClass} saved successfully!`);
}
