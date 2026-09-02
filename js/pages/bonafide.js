/**
 * ============================================
 * BONAFIDE.JS - Bonafide Certificate Generator
 * ============================================
 */

registerPage('bonafide', function () {
    return renderBonafidePage();
});

function renderBonafidePage() {
    return `
    <div class="content-card">
        <div class="card-header">
            <h3>Generate Bonafide Certificate</h3>
            <p class="text-muted">Select a student and customize the details to generate an official bonafide certificate.</p>
        </div>
        <div class="card-body">
            <div class="grid-2" style="max-width: 800px; margin: 0 auto; gap: 24px; padding: 20px 0;">
                <div class="form-group">
                    <label class="form-label">Select Class</label>
                    <select class="form-control" id="bonafideClassSelect" onchange="updateBonafideStudentList(this.value)">
                        <option value="">-- Choose Class --</option>
                        ${getMyClasses().map(c => `<option value="${c}">${c}</option>`).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label">Select Student</label>
                    <select class="form-control" id="bonafideStudentSelect" onchange="populateBonafideForm(this.value)">
                        <option value="">-- Select Class First --</option>
                    </select>
                </div>
            </div>

            <!-- Customization Form — hidden until student selected -->
            <div id="bonafideCustomizationForm" style="display: none; max-width: 800px; margin: 20px auto; background: var(--bg-hover); padding: 20px; border-radius: 12px; border: 1px solid var(--border-light);">
                <h4 style="margin-bottom: 15px; color: var(--text-primary);"><i class="bi bi-pencil-square"></i> Customize Details</h4>
                <div class="grid-2" style="gap: 16px;">
                    <div class="form-group">
                        <label class="form-label">Student Name</label>
                        <input type="text" class="form-control" id="certStudentName">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Guardian/Father's Name</label>
                        <input type="text" class="form-control" id="certGuardianName">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Studying From Class (Optional)</label>
                        <input type="text" class="form-control" id="certFromClass" placeholder="e.g. 1st or LKG">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Current / To Class</label>
                        <input type="text" class="form-control" id="certClass">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Date of Birth</label>
                        <input type="date" class="form-control" id="certDob">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Academic Year</label>
                        <input type="text" class="form-control" id="certAcademicYear" value="2024-2025">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Purpose (Optional)</label>
                        <input type="text" class="form-control" id="certPurpose" placeholder="e.g., Passport application">
                    </div>
                </div>
                <!-- Generate button lives INSIDE the form — only shown when a student is selected -->
                <div style="text-align: center; margin-top: 20px;">
                    <button class="btn btn-primary" onclick="generateBonafide()">
                        <i class="bi bi-file-earmark-pdf"></i> Generate &amp; Preview
                    </button>
                </div>
            </div>
        </div>
    </div>
    
    <div id="bonafidePreviewContainer" style="margin-top: 30px;"></div>
    `;
}

async function updateBonafideStudentList(className) {
    const studentSelect = document.getElementById('bonafideStudentSelect');
    document.getElementById('bonafideCustomizationForm').style.display = 'none';
    document.getElementById('bonafidePreviewContainer').innerHTML = '';

    if (!className) {
        studentSelect.innerHTML = '<option value="">-- Select Class First --</option>';
        return;
    }

    studentSelect.innerHTML = '<option value="">Loading students…</option>';
    try {
        // Always fetch from API — avoids stale getMyStudents() cache
        const res = await API.students.getAll({ class: className });
        const students = Array.isArray(res) ? res : (res && res.data ? res.data : []);
        studentSelect.innerHTML = `
            <option value="">-- Choose Student --</option>
            ${students.map(s => `<option value="${s.id}">${s.name}${s.admissionNo ? ' (' + s.admissionNo + ')' : ''}</option>`).join('')}
        `;
    } catch(e) {
        studentSelect.innerHTML = '<option value="">Failed to load — retry</option>';
    }
}

async function populateBonafideForm(studentId) {
    const form = document.getElementById('bonafideCustomizationForm');
    document.getElementById('bonafidePreviewContainer').innerHTML = '';

    if (!studentId) {
        form.style.display = 'none';
        return;
    }

    // Try cache first, then fetch from API if not found
    let student = getMyStudents().find(s => String(s.id) === String(studentId));
    if (!student) {
        try {
            const res = await API.students.getById(studentId);
            student = res && res.data ? res.data : (res && !res.error ? res : null);
        } catch(e) {}
    }

    if (student) {
        document.getElementById('certStudentName').value = student.name || '';
        document.getElementById('certGuardianName').value = student.guardian || '';
        document.getElementById('certFromClass').value = '';
        document.getElementById('certClass').value = student.class || '';
        document.getElementById('certDob').value = student.dob || '';
        document.getElementById('certPurpose').value = '';
        form.style.display = 'block';
    }
}

function generateBonafide() {
    const studentId = document.getElementById('bonafideStudentSelect').value;
    if (!studentId) {
        alert('Please select a student first.');
        return;
    }

    const school = Components.getCurrentSchool();
    const today = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    const sName = document.getElementById('certStudentName').value || '__________';
    const gName = document.getElementById('certGuardianName').value || '__________';
    const sFromClass = document.getElementById('certFromClass').value.trim();
    const sCurrentClass = document.getElementById('certClass').value.trim() || '__________';
    
    // Construct class string
    let classStringHtml = '';
    if (sFromClass) {
        classStringHtml = `has been studying from <strong>Class ${sFromClass}</strong> to <strong>Class ${sCurrentClass}</strong>`;
    } else {
        classStringHtml = `is currently studying in <strong>Class ${sCurrentClass}</strong>`;
    }
    
    // Format DOB for display
    const dobRaw = document.getElementById('certDob').value;
    const sDob = dobRaw ? new Date(dobRaw).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '__________';
    
    const academicYear = document.getElementById('certAcademicYear').value || '__________';
    const purpose = document.getElementById('certPurpose').value;

    const purposeHtml = purpose ? `<p style="margin-top: 15px;">This certificate is issued for the purpose of <strong>${purpose}</strong>.</p>` : '';

    const certificateHtml = `
    <div class="bonafide-certificate-print" id="bonafideCert">
        <style>
            @media screen {
                .bonafide-certificate-print {
                    background: white;
                    padding: 40px;
                    border: 15px solid #1e293b;
                    max-width: 1000px;
                    margin: 0 auto;
                    box-shadow: var(--shadow-lg);
                    position: relative;
                    color: #1e293b;
                }
            }
            @media print {
                @page { size: landscape; margin: 0; }
                body * { visibility: hidden; }
                #bonafideCert, #bonafideCert * { visibility: visible; }
                #bonafideCert {
                    position: fixed;
                    left: 0; top: 0;
                    width: 100%; height: 100%;
                    padding: 50px;
                    border: 20px solid #1e293b;
                    box-sizing: border-box;
                    background: white !important;
                    -webkit-print-color-adjust: exact;
                }
                .no-print { display: none !important; }
            }
            .cert-header { text-align: center; border-bottom: 2px solid #1e293b; padding-bottom: 20px; margin-bottom: 30px; }
            .cert-school-name { font-size: 32px; font-weight: 800; text-transform: uppercase; margin: 10px 0; color: #1e293b; }
            .cert-school-info { font-size: 14px; color: #64748b; }
            .cert-body { text-align: center; line-height: 2; font-size: 18px; margin: 40px 0; color: #1e293b; }
            .cert-title { font-size: 28px; font-weight: 700; text-decoration: underline; margin-bottom: 30px; }
            .cert-footer { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 60px; color: #1e293b; }
            .signature-box { text-align: center; width: 200px; }
            .signature-line { border-top: 1px solid #1e293b; margin-top: 10px; padding-top: 5px; font-weight: 600; }
        </style>

        <div class="cert-header">
            ${school.logo ? `<img src="${school.logo}" style="height:60px;margin-bottom:10px">` : ''}
            <div class="cert-school-name">${school.name}</div>
            <div class="cert-school-info">${school.city} &middot; Recognition No: SCH-2024-8821</div>
        </div>

        <div class="cert-body">
            <div class="cert-title">BONAFIDE CERTIFICATE</div>
            <p>
                This is to certify that Master/Miss <strong>${sName}</strong>, 
                son/daughter of Shri <strong>${gName}</strong>,
                is a bonafide student of our institution. 
                He/She ${classStringHtml} 
                for the academic year <strong>${academicYear}</strong>.
            </p>
            <p>
                As per the school records, his/her date of birth is 
                <strong>${sDob}</strong>.
            </p>
            <p style="margin-top: 20px;">
                His/Her conduct and character during the period of study have been found to be good.
            </p>
            ${purposeHtml}
        </div>

        <div class="cert-footer">
            <div class="date-box">
                <p>Date: ${today}</p>
                <p>Place: ${school.city}</p>
            </div>
            <div class="signature-box">
                <div class="signature-line">Principal's Signature</div>
                <p style="font-size:12px">(School Seal)</p>
            </div>
        </div>

        <div class="no-print" style="text-align: center; margin-top: 30px;">
            <button class="btn btn-primary" onclick="window.print()">
                <i class="bi bi-printer"></i> Print Certificate
            </button>
            <button class="btn btn-outline" onclick="document.getElementById('bonafidePreviewContainer').innerHTML=''">
                Close Preview
            </button>
        </div>
    </div>
    `;

    document.getElementById('bonafidePreviewContainer').innerHTML = certificateHtml;
    // Scroll to preview
    document.getElementById('bonafidePreviewContainer').scrollIntoView({ behavior: 'smooth' });
}
