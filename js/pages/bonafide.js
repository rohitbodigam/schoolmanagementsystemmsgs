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
            <p class="text-muted">Select a student to generate an official bonafide certificate.</p>
        </div>
        <div class="card-body">
            <div class="grid-2" style="max-width: 800px; margin: 0 auto; gap: 24px; padding: 20px 0;">
                <div class="form-group">
                    <label class="form-label">Select Class</label>
                    <select class="form-control" id="bonafideClassSelect" onchange="updateBonafideStudentList(this.value)">
                        <option value="">-- Choose Class --</option>
                        ${MockData.classes.map(c => `<option value="${c}">${c}</option>`).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label">Select Student</label>
                    <select class="form-control" id="bonafideStudentSelect">
                        <option value="">-- Select Class First --</option>
                    </select>
                </div>
            </div>
            <div style="text-align: center; margin-top: 20px;">
                <button class="btn btn-primary" onclick="generateBonafide()">
                    <i class="bi bi-file-earmark-pdf"></i> Generate & Preview
                </button>
            </div>
        </div>
    </div>
    
    <div id="bonafidePreviewContainer" style="margin-top: 30px;"></div>
    `;
}

function updateBonafideStudentList(className) {
    const studentSelect = document.getElementById('bonafideStudentSelect');
    if (!className) {
        studentSelect.innerHTML = '<option value="">-- Select Class First --</option>';
        return;
    }

    const students = MockData.students.filter(s => s.class === className);
    studentSelect.innerHTML = `
        <option value="">-- Choose Student --</option>
        ${students.map(s => `<option value="${s.id}">${s.name} (${s.admissionNo})</option>`).join('')}
    `;
}

function generateBonafide() {
    const studentId = document.getElementById('bonafideStudentSelect').value;
    if (!studentId) {
        alert('Please select a student first.');
        return;
    }

    const student = MockData.students.find(s => s.id === Number(studentId));
    const school = Components.getCurrentSchool();
    const today = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });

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
            .cert-school-name { font-size: 32px; font-weight: 800; text-transform: uppercase; margin: 10px 0; }
            .cert-school-info { font-size: 14px; color: #64748b; }
            .cert-body { text-align: center; line-height: 2; font-size: 18px; margin: 40px 0; }
            .cert-title { font-size: 28px; font-weight: 700; text-decoration: underline; margin-bottom: 30px; }
            .cert-footer { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 60px; }
            .signature-box { text-align: center; width: 200px; }
            .signature-line { border-top: 1px solid #1e293b; margin-top: 10px; padding-top: 5px; font-weight: 600; }
        </style>

        <div class="cert-header">
            ${school.logo ? `<img src="${school.logo}" style="height:60px;margin-bottom:10px">` : ''}
            <div class="cert-school-name">${school.name}</div>
            <div class="cert-school-info">${school.city} · Recognition No: SCH-2024-8821</div>
        </div>

        <div class="cert-body">
            <div class="cert-title">BONAFIDE CERTIFICATE</div>
            <p>
                This is to certify that Master/Miss <strong>${student.name}</strong>, 
                son/daughter of Shri <strong>${student.guardian || 'N/A'}</strong>,
                is a bonafide student of our institution. 
                He/She is currently studying in <strong>Class ${student.class.split('-')[0]}</strong>, 
                <strong>Section ${student.class.split('-')[1] || 'A'}</strong> 
                for the academic year <strong>2024-2025</strong>.
            </p>
            <p>
                As per the school records, his/her date of birth is 
                <strong>${student.dob || '01-01-2010'}</strong>.
            </p>
            <p style="margin-top: 20px;">
                His/Her conduct and character during the period of study have been found to be good.
            </p>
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
