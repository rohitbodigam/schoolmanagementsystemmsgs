/**
 * ============================================
 * FEES.JS - Fee Management Page
 * Multi-step Payment: Class -> Student
 * Supports Extra Fees (Bus, Books, etc.) and Remarks
 * Professional HALF-PAGE Printable Receipts
 * ============================================
 */

registerPage('fees', async function () {
    return await renderFeesPage();
});

// Session-level cache for fees (cleared on page reload/logout)
let _cachedFees = null;

async function renderFeesPage() {
    const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
    const isStudent = user.role === 'student';
    const schoolId = user.schoolId;

    // Fetch fees from backend API
    try {
        const res = isStudent
            ? await API.fees.getByStudent(user.userId)
            : await API.fees.getBySchool(schoolId);
        _cachedFees = (res && res.data) ? res.data : [];
    } catch(e) {
        console.error('[Fees] Load error:', e);
        _cachedFees = [];
    }

    const myFees = _cachedFees;
    const feeList = isStudent ? myFees.filter(f => f.student_id === user.userId || f.studentId === user.userId) : myFees;
    const totalFees = feeList.reduce((sum, f) => sum + (Number(f.total_fee) || Number(f.totalFee) || 0), 0);
    const paidFees  = feeList.reduce((sum, f) => sum + (Number(f.paid) || 0), 0);
    const dueFees   = totalFees - paidFees;

    // Derive classes from fees for the filter (include no_record students, exclude placeholder '-')
    const feeClasses = [...new Set(feeList.map(f => f.class).filter(c => c && c !== '-'))].sort();

    const html = `
    <!-- Fee Stats -->
    <div class="stats-grid">
        ${Components.statCard({ title: 'Total Academic Fees', value: formatCurrency(totalFees), icon: 'cash-stack', iconBg: 'var(--primary-light)', iconColor: 'var(--primary)' })}
        ${Components.statCard({ title: 'Collected', value: formatCurrency(paidFees), icon: 'check-circle', iconBg: 'var(--success-light)', iconColor: 'var(--success)' })}
        ${Components.statCard({ title: 'Pending', value: formatCurrency(dueFees), icon: 'exclamation-circle', iconBg: 'var(--danger-light)', iconColor: 'var(--danger)' })}
    </div>

    <!-- Fee Table -->
    <div class="content-card" style="margin-bottom:24px">
        <div class="card-header">
            <div class="table-toolbar" style="width:100%">
                <h3>Fee Records &amp; Remarks</h3>
                <div style="display:flex;gap:8px">
                    <select class="filter-select" id="feeClassFilter" onchange="filterFees()">
                        <option value="">All Classes</option>
                        ${feeClasses.map(c => `<option value="${c}">${c}</option>`).join('')}
                    </select>
                    ${!isStudent ? `<button class="btn btn-outline btn-sm" onclick="showTermConfigModal()"><i class="bi bi-sliders"></i> Configure Terms</button>
                    <button class="btn btn-info btn-sm" onclick="showTermPaymentsModal()" style="background:var(--info);color:white;border:none"><i class="bi bi-calendar2-week"></i> Term Payments</button>
                    <button class="btn btn-warning btn-sm" onclick="showDefaultersModal()"><i class="bi bi-exclamation-triangle"></i> Defaulters</button>
                    <button class="btn btn-primary btn-sm" onclick="showPayFeeModal()"><i class="bi bi-cash-coin"></i> Pay Fee</button>` : ''}
                </div>
            </div>
        </div>
        <div class="card-body" style="padding:0">
            <div class="table-wrapper">
                <table class="data-table" id="feesTable">
                    <thead>
                        <tr><th>Student</th><th>Class</th><th>Balance</th><th>Status</th><th>Remarks</th><th>Last Date</th><th>Actions</th></tr>
                    </thead>
                    <tbody>
                        ${feeList.length === 0 ? `<tr><td colspan="7" style="text-align:center;padding:32px;color:var(--text-muted)">No fee records found. Add students first.</td></tr>` :
                        feeList.map(f => {
                            const total = Number(f.totalFee || f.total_fee) || 0;
                            const paid  = Number(f.paid) || 0;
                            const due   = Math.max(0, total - paid);
                            const hasNoRecord = f.status === 'no_record' || !f.id;
                            const status = hasNoRecord ? 'no_record' : (total > 0 && paid >= total ? 'paid' : (paid > 0 ? 'partial' : 'unpaid'));
                            const studentName = f.name || f.student_name || f.studentName || ('Unlinked Student (ID: ' + (f.student_id || f.studentId || '-') + ')');
                            const studentId = f.student_id || f.studentId || f.id;
                            return `
                        <tr data-class="${f.class || ''}">
                            <td>${Components.userCell(studentName, `ID: ${studentId || '-'}`, f.studentAvatar)}</td>
                            <td><span class="badge badge-primary">${f.class || '-'}</span></td>
                            <td style="color:${hasNoRecord ? 'var(--text-muted)' : (due > 0 ? 'var(--danger)' : 'var(--success)')}">
                                <strong>${hasNoRecord ? '₹0' : formatCurrency(due)}</strong>
                            </td>
                            <td>
                                ${hasNoRecord
                                    ? `<span class="badge" style="background:rgba(245,158,11,0.15);color:#d97706;border:1px solid rgba(245,158,11,0.3)">NO FEE RECORD</span>`
                                    : Components.badge(status.toUpperCase(), status === 'paid' ? 'success' : status === 'partial' ? 'warning' : 'danger')
                                }
                            </td>
                            <td><span style="font-size:12px;color:var(--text-muted)">${f.remarks || (hasNoRecord ? 'No Fee Record' : '-')}</span></td>
                            <td><small>${f.date || f.last_payment_date || '-'}</small></td>
                            <td>
                                ${Components.actionButtons([
                                    ...(f.id ? [{ icon: 'receipt', onclick: `showDetailedReceipt('${f.id}')`, title: 'Print Receipt' }] : []),
                                    { icon: 'clock-history', onclick: `showFeePaymentHistory('${studentId}')`, title: 'Payment History' },
                                    ...(!isStudent ? [{ icon: 'cash-coin', onclick: `showPayFeeModal(${f.id ? `'${f.id}'` : 'null'}, '${studentId}')`, title: 'Pay Fee' }] : []),
                                ])}
                            </td>
                        </tr>`;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    </div>`;

    return html;
}

function filterFees() {
    const cls = document.getElementById('feeClassFilter').value;
    const rows = document.querySelectorAll('#feesTable tbody tr');
    rows.forEach(row => {
        row.style.display = (!cls || row.dataset.class === cls) ? '' : 'none';
    });
}

function showPayFeeModal(preselectedId = null, preselectedStudentId = null) {
    const fees = _cachedFees || [];
    let preselectedFee = null;
    if (preselectedId) {
        preselectedFee = fees.find(f => String(f.id) === String(preselectedId));
    } else if (preselectedStudentId) {
        preselectedFee = fees.find(f => String(f.studentId || f.student_id) === String(preselectedStudentId));
    }
    
    const isNoRecord = preselectedFee && (preselectedFee.status === 'no_record' || !preselectedFee.id);
    const selectVal = preselectedFee ? (isNoRecord ? `student:${preselectedFee.studentId || preselectedFee.student_id}` : preselectedFee.id) : '';

    const body = `
        <div id="feePaymentSteps">
            <!-- Step 1: Select Class -->
            ${preselectedFee ? `
                <div style="background:var(--bg-hover);padding:12px;border-radius:10px;margin-bottom:16px">
                    <strong>${preselectedFee.name || preselectedFee.studentName}</strong> - Class ${preselectedFee.class}
                </div>
                <input type="hidden" id="paymentStudentSelect" value="${selectVal}">
            ` : `
                ${Components.formField('Select Class', `
                    <select class="form-input-custom" id="paymentClassSelect" onchange="updateStudentListForPayment()">
                        <option value="">-- Choose Class --</option>
                        ${[...new Set((_cachedFees || []).map(f => f.class).filter(c => c && c !== '-'))].sort().map(c => `<option value="${c}">${c}</option>`).join('')}
                    </select>
                `)}

                <!-- Step 2: Select Student -->
                <div id="studentSelectWrapper" style="display:none">
                    ${Components.formField('Select Student', `
                        <select class="form-input-custom" id="paymentStudentSelect" onchange="updateDueAmountForPayment()">
                            <option value="">-- Choose Student --</option>
                        </select>
                    `)}
                </div>
            `}

            <!-- Step 3: Payment Details -->
            <div id="paymentDetailsWrapper" style="${preselectedFee ? 'display:block' : 'display:none'}">
                <div id="statusInfoBox" style="background:var(--bg-hover);padding:12px;border-radius:10px;margin-bottom:16px">
                    <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px">
                        <span style="color:var(--text-muted)">Academic Balance:</span>
                        <strong id="displayDueAmount">${
                            preselectedFee
                                ? (isNoRecord
                                    ? '<span style="color:var(--warning)">No Fee Record</span>'
                                    : (preselectedFee.due === 0 ? '<span style="color:var(--success)">Fully Paid</span>' : formatCurrency(preselectedFee.due)))
                                : '₹0'
                        }</strong>
                    </div>
                </div>
                
                ${Components.formField('Payment Amount', `<input class="form-input-custom" type="number" id="paymentAmountInput" placeholder="Enter amount">`)}
                
                ${Components.formField('Fee Head / Remarks', `
                    <input class="form-input-custom" id="paymentRemarksInput" placeholder="e.g. Bus Fee, Books, Monthly Academic" list="feeHeads" value="Academic Fee">
                    <datalist id="feeHeads">
                        <option value="Academic Fee">
                        <option value="Bus Fee">
                        <option value="Books & Stationery">
                        <option value="Uniform">
                        <option value="Sports Fee">
                    </datalist>
                `)}

                ${Components.formField('Payment Method', `
                    <select class="form-input-custom" id="paymentMethodSelect">
                        <option>Cash</option><option>Online Transfer</option><option>UPI</option><option>Cheque</option>
                    </select>
                `)}
            </div>
        </div>
    `;

    Components.showModal('Fee Payment & Remarks', body, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-success" id="recordPaymentBtn" onclick="processFeePayment()">Confirm & Record</button>
    `);

    if (preselectedFee && !isNoRecord) {
        document.getElementById('paymentAmountInput').value = preselectedFee.due || '';
        document.getElementById('paymentRemarksInput').value = preselectedFee.due > 0 ? 'Academic Fee' : '';
    }
}

async function updateStudentListForPayment() {
    const cls = document.getElementById('paymentClassSelect').value;
    const wrapper = document.getElementById('studentSelectWrapper');
    const select = document.getElementById('paymentStudentSelect');
    
    if (!cls) {
        wrapper.style.display = 'none';
        document.getElementById('paymentDetailsWrapper').style.display = 'none';
        return;
    }

    const fees = _cachedFees || [];
    const studentsInClass = fees.filter(f => f.class === cls || f.studentClass === cls);

    select.innerHTML = '<option value="">-- Choose Student --</option>' + 
        studentsInClass.map(s => {
            const name = s.name || s.studentName || s.student_name || ('Student ID: ' + (s.studentId || s.student_id || s.id));
            if (s.id && s.status !== 'no_record') {
                const total = Number(s.totalFee || s.total_fee) || 0;
                const paid  = Number(s.paid) || 0;
                const due   = Math.max(0, total - paid);
                return `<option value="${s.id}">${name} ${due === 0 ? '(Paid)' : `(Balance: ${formatCurrency(due)})`}</option>`;
            } else {
                return `<option value="student:${s.studentId || s.student_id}">${name} (No Fee Record — Pay Fee)</option>`;
            }
        }).join('');
    
    wrapper.style.display = 'block';
}

function updateDueAmountForPayment() {
    const val = document.getElementById('paymentStudentSelect').value;
    const wrapper = document.getElementById('paymentDetailsWrapper');
    const dueBox = document.getElementById('displayDueAmount');
    
    if (!val) { wrapper.style.display = 'none'; return; }

    const fees = _cachedFees || [];

    if (val.startsWith('student:') || val.startsWith('new:')) {
        dueBox.innerHTML = '<span style="color:var(--warning);font-weight:600">No Fee Record</span>';
        document.getElementById('paymentAmountInput').value = '';
        document.getElementById('paymentRemarksInput').value = 'Academic Fee';
        wrapper.style.display = 'block';
        return;
    }

    const fee = fees.find(f => String(f.id) === String(val));
    if (!fee || fee.status === 'no_record') {
        dueBox.innerHTML = '<span style="color:var(--warning);font-weight:600">No Fee Record</span>';
        document.getElementById('paymentAmountInput').value = '';
        document.getElementById('paymentRemarksInput').value = 'Academic Fee';
    } else {
        const due = Number(fee.due) || 0;
        dueBox.innerHTML = due === 0 ? '<span style="color:var(--success)">Fully Paid</span>' : formatCurrency(due);
        document.getElementById('paymentAmountInput').value = due || '';
        document.getElementById('paymentRemarksInput').value = due > 0 ? 'Academic Fee' : '';
    }
    wrapper.style.display = 'block';
}

async function processFeePayment() {
    const val = document.getElementById('paymentStudentSelect').value;
    const amount = parseFloat(document.getElementById('paymentAmountInput').value) || 0;
    const remarks = document.getElementById('paymentRemarksInput').value;
    
    if (!val) {
        alert("Please select a student.");
        return;
    }
    if (amount <= 0) {
        alert("Please enter a valid payment amount.");
        return;
    }

    const fees = _cachedFees || [];
    let feeId = null;
    let studentId = null;

    if (val.startsWith('student:') || val.startsWith('new:')) {
        studentId = val.replace('student:', '').replace('new:', '');
    } else {
        const fee = fees.find(f => String(f.id) === String(val));
        if (fee && fee.id && fee.status !== 'no_record') {
            feeId = fee.id;
            studentId = fee.studentId || fee.student_id;
        } else {
            studentId = val;
        }
    }

    const paymentMethod = document.getElementById('paymentMethodSelect') ? document.getElementById('paymentMethodSelect').value : 'Cash';
    const now = new Date();
    const dateStr = now.toISOString().split('T')[0];
    const receipt = 'RCP-' + Math.floor(Math.random() * 900000 + 100000);

    const btn = document.getElementById('recordPaymentBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'Processing...'; }

    try {
        let res;
        if (feeId) {
            res = await API.fees.recordPayment(feeId, {
                amount,
                remarks: remarks || 'Fee Payment',
                paymentMethod,
                date: dateStr,
                receipt
            });
        } else {
            res = await API.post('/fees/payments', {
                studentId: studentId,
                amount,
                remarks: remarks || 'Fee Payment',
                paymentMethod,
                date: dateStr,
                receipt
            });
        }

        if (res && res.error) {
            alert('Payment failed: ' + res.error);
            if (btn) { btn.disabled = false; btn.textContent = 'Confirm & Record'; }
            return;
        }

        // Refresh cached fees
        const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
        const freshRes = user.role === 'student'
            ? await API.fees.getByStudent(user.userId)
            : await API.fees.getBySchool(user.schoolId);
        _cachedFees = (freshRes && freshRes.data) ? freshRes.data : fees;

        closeModal();

        Components.showModal('Payment Recorded', `
            <div style="text-align:center;padding:10px">
                <div style="width:60px;height:60px;background:var(--success-light);color:var(--success);border-radius:50%;display:flex;align-items:center;justify-content:center;margin:0 auto 16px;font-size:30px">
                    <i class="bi bi-check-circle-fill"></i>
                </div>
                <h3 style="margin-bottom:8px">Transaction Successful!</h3>
                <p style="color:var(--text-muted);font-size:14px;margin-bottom:20px">Recorded <strong>${remarks || 'Payment'}</strong> of <strong>${formatCurrency(amount)}</strong>.</p>
            </div>
        `, `
            <button class="btn btn-outline" onclick="closeModal(); navigateTo('fees')">Done</button>
        `);

        setTimeout(() => {
            navigateTo('fees');
        }, 100);
    } catch(e) {
        console.error('[processFeePayment] Error:', e);
        alert('An error occurred while recording the payment: ' + (e.message || ''));
        if (btn) { btn.disabled = false; btn.textContent = 'Confirm & Record'; }
    }
}

function showDetailedReceipt(feeId, lastAmount = 0, lastRemarks = '') {
    const fee = getMyFees().find(f => f.id === feeId);
    if (!fee) return;
    const student = getMyStudents().find(s => s.id === fee.studentId) || {};
    const school = Components.getCurrentSchool(); 

    const html = `
        <div id="printableReceipt" style="width: 148mm; margin: 0 auto; padding: 15px; background: white; border: 1px dashed #cbd5e1; border-radius: 8px;">
            <!-- School Header -->
            <div style="display: flex; align-items: center; gap: 15px; border-bottom: 2px solid #6366F1; padding-bottom: 10px; margin-bottom: 15px;">
                ${school.logo ? `<img src="${school.logo}" style="width: 50px; height: 50px; object-fit: contain;">` : ''}
                <div style="flex: 1;">
                    <h2 style="margin: 0; color: #1e293b; font-size: 18px; font-weight: 800;">${school.name}</h2>
                    <p style="margin: 2px 0; font-size: 12px; color: #64748B;">${school.city} · Email: contact@${school.code.toLowerCase()}.edu</p>
                </div>
                <div style="text-align: right;">
                    <div style="background: #6366F1; color: white; padding: 3px 8px; border-radius: 4px; font-size: 10px; font-weight: 700; text-transform: uppercase;">Fee Receipt</div>
                    <p style="margin: 4px 0 0; font-size: 11px; font-weight: 600;">#${fee.receipt || 'N/A'}</p>
                </div>
            </div>

            <!-- Student & Date Info -->
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 15px; font-size: 12px;">
                <div style="background: #f8fafc; padding: 10px; border-radius: 6px;">
                    <p style="margin: 0 0 4px; font-size: 10px; color: #64748B; text-transform: uppercase; letter-spacing: 0.5px;">Student Particulars</p>
                    <p style="margin: 0; font-weight: 700;">${fee.studentName}</p>
                    <p style="margin: 2px 0;">Class: ${fee.class} | Adm: ${student.admissionNo || '-'}</p>
                </div>
                <div style="background: #f8fafc; padding: 10px; border-radius: 6px; text-align: right;">
                    <p style="margin: 0 0 4px; font-size: 10px; color: #64748B; text-transform: uppercase; letter-spacing: 0.5px;">Transaction Details</p>
                    <p style="margin: 0; font-weight: 700;">${fee.date ? fee.date.split(' ')[0] : '-'}</p>
                    <p style="margin: 2px 0;">Time: ${fee.date ? fee.date.split(' ').slice(1).join(' ') : '-'}</p>
                </div>
            </div>

            <!-- Fee Breakdown Info (if available) -->
            ${fee.breakdown ? `
            <div style="background:#fefce8; border: 1px solid #fef08a; padding: 10px; border-radius: 6px; margin-bottom: 15px; font-size: 11px;">
                <p style="margin:0 0 6px; font-weight:700; color:#854d0e;">Fee Structure Breakdown (Enrollment)</p>
                <div style="display:flex; justify-content:space-between; margin-bottom:4px">
                    <span style="color:#713f12">Base Academic Fee:</span>
                    <span style="font-weight:600">${formatCurrency(fee.breakdown.baseAcademic)}</span>
                </div>
                ${fee.breakdown.discount > 0 ? `
                <div style="display:flex; justify-content:space-between; margin-bottom:4px">
                    <span style="color:#166534">Discount Applied:</span>
                    <span style="font-weight:600; color:#166534">- ${formatCurrency(fee.breakdown.discount)}</span>
                </div>` : ''}
                <div style="display:flex; justify-content:space-between; margin-bottom:4px">
                    <span style="color:#713f12">Final Academic Fee:</span>
                    <span style="font-weight:600">${formatCurrency(fee.breakdown.finalAcademic)}</span>
                </div>
                <div style="display:flex; justify-content:space-between;">
                    <span style="color:#713f12">Other Fees (Books/Uniform/Sports):</span>
                    <span style="font-weight:600">${formatCurrency(fee.breakdown.books + fee.breakdown.uniform + fee.breakdown.sports)}</span>
                </div>
            </div>` : ''}

            <!-- Payment Table -->
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 15px; font-size: 12px;">
                <thead style="background: #f1f5f9;">
                    <tr>
                        <th style="padding: 8px; text-align: left; border-bottom: 1px solid #e2e8f0;">Description</th>
                        <th style="padding: 8px; text-align: right; border-bottom: 1px solid #e2e8f0;">Amount</th>
                    </tr>
                </thead>
                <tbody>
                    ${lastAmount > 0 ? `
                    <tr>
                        <td style="padding: 10px 8px; border-bottom: 1px solid #f1f5f9;">
                            <strong style="color: #6366F1;">${lastRemarks || fee.remarks || 'Fee Payment'}</strong>
                            <div style="font-size: 10px; color: #64748B; margin-top: 2px;">Towards academic & developmental funds</div>
                        </td>
                        <td style="padding: 10px 8px; border-bottom: 1px solid #f1f5f9; text-align: right; font-weight: 700;">${formatCurrency(lastAmount)}</td>
                    </tr>` : `
                    <tr>
                        <td style="padding: 10px 8px; border-bottom: 1px solid #f1f5f9; text-align: center;" colspan="2">
                            <span style="color: #64748B;">No payment recorded in this transaction.</span>
                        </td>
                    </tr>`}
                </tbody>
            </table>

            <!-- Financial Summary -->
            <div style="display: flex; justify-content: flex-end; gap: 40px; border-top: 1px solid #e2e8f0; padding-top: 10px;">
                <div style="text-align: right;">
                    <p style="margin: 0; font-size: 11px; color: #64748B;">Total Academic Fee</p>
                    <p style="margin: 2px 0; font-size: 13px; font-weight: 600;">${formatCurrency(fee.totalFee)}</p>
                </div>
                <div style="text-align: right; background: #eef2ff; padding: 5px 12px; border-radius: 6px;">
                    <p style="margin: 0; font-size: 11px; color: #6366F1; font-weight: 700;">Remaining Balance</p>
                    <p style="margin: 2px 0; font-size: 14px; font-weight: 800; color: #6366F1;">${formatCurrency(fee.due)}</p>
                </div>
            </div>

            <!-- Simple Footer -->
            <div style="margin-top: 25px; pt: 10px; border-top: 1px solid #f1f5f9; text-align: center; font-size: 10px; color: #94a3b8;">
                <p>Digital Transaction ID: ${Math.random().toString(36).substring(7).toUpperCase()}</p>
                <p style="margin-top:2px;">Generated by School Management System | Professional Edition</p>
            </div>
        </div>
    `;

    Components.showModal('Student Receipt', html, `
        <button class="btn btn-outline" onclick="closeModal()">Close</button>
        <button class="btn btn-primary" onclick="printReceipt()"><i class="bi bi-printer"></i> Print (A5)</button>
    `, 'lg');
}

function printReceipt() {
    const originalContent = document.getElementById('printableReceipt').outerHTML;
    const parentCopy = originalContent.replace('Fee Receipt', 'Fee Receipt (Parent Copy)');
    const officeCopy = originalContent.replace('Fee Receipt', 'Fee Receipt (Office Copy)');
    
    const win = window.open('', '', 'height=800,width=800');
    win.document.write('<html><head><title>Receipts</title>');
    win.document.write('<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">');
    win.document.write('<style>');
    win.document.write('body { font-family: "Inter", sans-serif; margin: 0; padding: 20px; background: white; }');
    win.document.write('.receipt-container { margin-bottom: 40px; page-break-inside: avoid; }');
    win.document.write('.cut-line { border-top: 1px dashed #cbd5e1; margin: 20px 0; position: relative; text-align: center; }');
    win.document.write('.cut-line::after { content: "✂ cut here ✂"; position: absolute; top: -10px; background: white; padding: 0 10px; color: #cbd5e1; font-size: 12px; }');
    win.document.write('@media print { @page { size: A4 portrait; margin: 10mm; } }');
    win.document.write('</style></head><body>');
    win.document.write('<div class="receipt-container">' + parentCopy + '</div>');
    win.document.write('<div class="cut-line"></div>');
    win.document.write('<div class="receipt-container">' + officeCopy + '</div>');
    win.document.write('</body></html>');
    win.document.close();
    setTimeout(() => {
        win.print();
        win.close();
    }, 500);
}

async function showFeePaymentHistory(studentId) {
    const student = getMyStudents().find(s => String(s.id) === String(studentId)) || { name: 'Student', class: '-' };

    let history = [];
    if (typeof DB !== 'undefined' && DB.feePayments) {
        const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
        
        history = await DB.feePayments.getByStudent(studentId);
    }

    if (history.length === 0) {
        Components.showModal('Payment History', '<p style="padding: 20px; text-align: center; color: var(--text-muted);">No payment history found.</p>');
        return;
    }

    const html = `
        <div style="padding: 10px;">
            <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 20px;">
                ${student.avatar ? `<img src="${student.avatar}" style="width:40px;height:40px;border-radius:50%;object-fit:cover">` : `<div style="width:40px;height:40px;border-radius:50%;background:var(--primary-light);color:var(--primary);display:flex;align-items:center;justify-content:center;font-weight:bold">${student.name.charAt(0)}</div>`}
                <div>
                    <h3 style="margin: 0; font-size: 16px;">${student.name}</h3>
                    <div style="font-size: 13px; color: var(--text-muted);">Class ${student.class}</div>
                </div>
            </div>
            
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Date</th>
                        <th>Amount</th>
                        <th>Method</th>
                        <th>Receipt</th>
                        <th>Remarks</th>
                    </tr>
                </thead>
                <tbody>
                    ${history.map(p => `
                        <tr>
                            <td>${p.date ? p.date.split(' ')[0] : '-'}</td>
                            <td style="color:var(--success);font-weight:600">${formatCurrency(p.amount)}</td>
                            <td>${p.paymentMethod || 'Cash'}</td>
                            <td>${p.receipt || '-'}</td>
                            <td><small>${p.remarks || '-'}</small></td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;

    Components.showModal('Payment History', html, '<button class="btn btn-outline" onclick="closeModal()">Close</button>', 'lg');
}

async function showDefaultersModal() {
    const year = _getCurrentAcademicYear();
    Components.showModal('Term-Wise Defaulters', `
        <div style="margin-bottom:15px;display:flex;gap:10px;flex-wrap:wrap;align-items:center">
            <select class="form-input-custom" id="defaulterClassFilter" style="flex:1;min-width:120px">
                <option value="">All Classes</option>
                ${getMyClasses().map(c => `<option value="${c}">${c}</option>`).join('')}
            </select>
            <input class="form-input-custom" id="defaulterYearFilter" value="${year}" placeholder="e.g. 2025-26" style="width:120px">
            <button class="btn btn-primary btn-sm" onclick="loadDefaultersList()"><i class="bi bi-funnel"></i> Filter</button>
            <button class="btn btn-outline btn-sm" onclick="exportDefaultersCSV()"><i class="bi bi-download"></i> Export</button>
        </div>
        <div id="defaultersContent"><p style="text-align:center;padding:20px;color:var(--text-muted)">Loading defaulters…</p></div>
    `, '<button class="btn btn-outline" onclick="closeModal()">Close</button>', 'lg');
    loadDefaultersList();
}

async function loadDefaultersList() {
    const cls = document.getElementById('defaulterClassFilter')?.value || '';
    const year = document.getElementById('defaulterYearFilter')?.value || '';
    const content = document.getElementById('defaultersContent');
    if (!content) return;
    content.innerHTML = '<p style="text-align:center;padding:20px">⏳ Loading…</p>';

    try {
        const res = await API.feeTerms.getDefaulters(year, cls);
        const defaulters = res.data || [];

        if (defaulters.length === 0) {
            content.innerHTML = '<p style="text-align:center;color:var(--success);padding:30px"><i class="bi bi-check-circle" style="font-size:24px"></i><br>No defaulters found! 🎉</p>';
            return;
        }

        const totalDue = defaulters.reduce((s, d) => s + d.balance, 0);
        content.innerHTML = `
            <div style="background:var(--danger-light);padding:10px 16px;border-radius:8px;margin-bottom:12px;display:flex;justify-content:space-between;align-items:center">
                <span style="font-size:13px;color:var(--danger)"><i class="bi bi-exclamation-triangle"></i> <strong>${defaulters.length}</strong> overdue entries</span>
                <strong style="color:var(--danger)">${formatCurrency(totalDue)} pending</strong>
            </div>
            <div style="max-height:400px;overflow-y:auto">
            <table class="data-table">
                <thead><tr><th>Student</th><th>Class</th><th>Term</th><th>Due Date</th><th>Balance</th><th>Overdue</th><th>Action</th></tr></thead>
                <tbody>
                    ${defaulters.map(d => `<tr>
                        <td>${d.studentName}<br><small style="color:var(--text-muted)">${d.guardian ? 'G: '+d.guardian : ''} ${d.guardianPhone ? '📞 '+d.guardianPhone : ''}</small></td>
                        <td><span class="badge badge-primary">${d.class}</span></td>
                        <td><strong>${d.termName}</strong></td>
                        <td>${d.dueDate}</td>
                        <td style="color:var(--danger);font-weight:700">${formatCurrency(d.balance)}</td>
                        <td><span class="badge badge-danger">${d.overdueDays}d</span></td>
                        <td><button class="btn btn-sm btn-success" onclick="collectTermPayment(${d.id}, ${d.balance}, '${d.studentName}', '${d.termName}')">Collect</button></td>
                    </tr>`).join('')}
                </tbody>
            </table>
            </div>`;
    } catch (err) {
        content.innerHTML = `<p style="color:var(--danger);padding:16px">${err.message || 'Failed to load defaulters'}</p>`;
    }
}

function exportDefaultersCSV() {
    const rows = document.querySelectorAll('#defaultersContent table tbody tr');
    if (!rows.length) { alert('No data to export'); return; }
    let csv = 'Student,Class,Term,Due Date,Balance,Overdue Days\n';
    rows.forEach(row => {
        const cells = row.querySelectorAll('td');
        csv += `"${cells[0]?.textContent.trim()}",${cells[1]?.textContent.trim()},${cells[2]?.textContent.trim()},${cells[3]?.textContent.trim()},${cells[4]?.textContent.trim()},${cells[5]?.textContent.trim()}\n`;
    });
    const blob = new Blob([csv], {type:'text/csv'});
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `defaulters_${new Date().toISOString().split('T')[0]}.csv`; a.click();
}

/* ══════════════════════════════════════════════════════════════
   TERM FEE CONFIGURATION MODAL
══════════════════════════════════════════════════════════════ */
function _getCurrentAcademicYear() {
    const now = new Date();
    const y = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
    return `${y}-${String(y+1).slice(2)}`;
}

async function showTermConfigModal() {
    const year = _getCurrentAcademicYear();
    Components.showModal('Configure Fee Terms', `
        <div style="margin-bottom:12px">
            ${Components.formField('Academic Year', `<input class="form-input-custom" id="termConfigYear" value="${year}" style="width:140px">`)}
        </div>
        <div id="termRowsContainer"></div>
        <button class="btn btn-outline btn-sm" onclick="_addTermRow()" style="margin:12px 0"><i class="bi bi-plus-circle"></i> Add Term</button>
        <div id="termPctWarning" style="display:none;color:var(--danger);font-size:12px;margin-top:4px"></div>
    `, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveTermConfig()"><i class="bi bi-check-lg"></i> Save Terms</button>
    `, 'lg');

    // Load existing terms
    const container = document.getElementById('termRowsContainer');
    container.innerHTML = '<p style="text-align:center;padding:16px;color:var(--text-muted)">Loading…</p>';
    try {
        const res = await API.feeTerms.getAll(year);
        const terms = res.data || [];
        container.innerHTML = '';
        if (terms.length > 0) {
            terms.forEach(t => _addTermRow(t.name, t.percentage, t.due_date));
        } else {
            // Default: 3 terms
            _addTermRow('Term 1', 33.33, '');
            _addTermRow('Term 2', 33.33, '');
            _addTermRow('Term 3', 33.34, '');
        }
    } catch (e) {
        container.innerHTML = '';
        _addTermRow('Term 1', 33.33, '');
        _addTermRow('Term 2', 33.33, '');
        _addTermRow('Term 3', 33.34, '');
    }
}

function _addTermRow(name = '', pct = 0, dueDate = '') {
    const container = document.getElementById('termRowsContainer');
    if (!container) return;
    const idx = container.children.length + 1;
    const row = document.createElement('div');
    row.style.cssText = 'display:grid;grid-template-columns:1fr 100px 1fr 40px;gap:8px;align-items:center;margin-bottom:8px';
    row.innerHTML = `
        <input class="form-input-custom term-name" placeholder="Term Name" value="${name || 'Term '+idx}">
        <input class="form-input-custom term-pct" type="number" step="0.01" min="0" max="100" placeholder="%" value="${pct}" onchange="_checkTermPctTotal()">
        <input class="form-input-custom term-due" type="date" value="${dueDate}">
        <button class="btn btn-sm" style="color:var(--danger);background:none;border:none;font-size:18px" onclick="this.parentElement.remove();_checkTermPctTotal()">×</button>
    `;
    container.appendChild(row);
    _checkTermPctTotal();
}

function _checkTermPctTotal() {
    const pcts = document.querySelectorAll('.term-pct');
    const total = Array.from(pcts).reduce((s, el) => s + (parseFloat(el.value) || 0), 0);
    const warn = document.getElementById('termPctWarning');
    if (warn) {
        if (Math.abs(total - 100) > 0.5) {
            warn.style.display = 'block';
            warn.textContent = `⚠️ Total is ${total.toFixed(2)}% — must equal 100%`;
        } else {
            warn.style.display = 'none';
        }
    }
}

async function saveTermConfig() {
    const year = document.getElementById('termConfigYear')?.value.trim();
    if (!year) { alert('Enter academic year'); return; }

    const names = document.querySelectorAll('.term-name');
    const pcts = document.querySelectorAll('.term-pct');
    const dues = document.querySelectorAll('.term-due');

    const terms = [];
    for (let i = 0; i < names.length; i++) {
        const name = names[i].value.trim();
        const pct = parseFloat(pcts[i].value) || 0;
        const due = dues[i].value;
        if (!name) { alert(`Term ${i+1} name is required`); return; }
        if (pct <= 0) { alert(`Term "${name}" percentage must be > 0`); return; }
        if (!due) { alert(`Term "${name}" due date is required`); return; }
        terms.push({ name, termOrder: i+1, percentage: pct, dueDate: due });
    }

    const totalPct = terms.reduce((s, t) => s + t.percentage, 0);
    if (Math.abs(totalPct - 100) > 0.5) { alert(`Percentages total ${totalPct}% — must be 100%`); return; }

    try {
        const res = await API.feeTerms.save({ academicYear: year, terms });
        if (res.error) throw new Error(res.error);

        closeModal();
        Components.showModal('Terms Saved ✓', `
            <div style="text-align:center;padding:20px">
                <div style="font-size:48px;margin-bottom:12px">✅</div>
                <h3>${terms.length} terms configured for ${year}</h3>
                <p style="color:var(--text-muted);font-size:13px;margin-top:8px">Now click "Generate Term Payments" to create payment entries for all students.</p>
            </div>
        `, `<button class="btn btn-primary" onclick="closeModal(); generateTermPayments('${year}')">Generate Payments</button>
            <button class="btn btn-outline" onclick="closeModal()">Later</button>`);
    } catch (err) {
        alert('Failed: ' + (err.message || err));
    }
}

async function generateTermPayments(year) {
    if (!year) year = _getCurrentAcademicYear();
    try {
        const res = await API.feeTerms.generate({ academicYear: year });
        if (res.error) throw new Error(res.error);
        Components.showNotification(`Generated ${res.data?.generated || 0} term payment entries!`, 'success');
    } catch (err) {
        alert('Failed to generate: ' + (err.message || err));
    }
}

/* ══════════════════════════════════════════════════════════════
   TERM PAYMENTS VIEW
══════════════════════════════════════════════════════════════ */
async function showTermPaymentsModal() {
    const year = _getCurrentAcademicYear();
    Components.showModal('Term-Wise Payments', `
        <div style="margin-bottom:12px;display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <input class="form-input-custom" id="tpYearFilter" value="${year}" style="width:120px" placeholder="Year">
            <select class="form-input-custom" id="tpClassFilter" style="flex:1;min-width:120px">
                <option value="">All Classes</option>
                ${getMyClasses().map(c => `<option value="${c}">${c}</option>`).join('')}
            </select>
            <button class="btn btn-primary btn-sm" onclick="loadTermPayments()"><i class="bi bi-funnel"></i> Load</button>
        </div>
        <div id="termPaymentsContent"><p style="text-align:center;padding:20px;color:var(--text-muted)">Loading…</p></div>
    `, '<button class="btn btn-outline" onclick="closeModal()">Close</button>', 'lg');
    loadTermPayments();
}

async function loadTermPayments() {
    const year = document.getElementById('tpYearFilter')?.value || '';
    const cls = document.getElementById('tpClassFilter')?.value || '';
    const content = document.getElementById('termPaymentsContent');
    if (!content) return;
    content.innerHTML = '<p style="text-align:center;padding:20px">⏳ Loading…</p>';

    try {
        const res = await API.feeTerms.getPayments(year, cls);
        const payments = res.data || [];

        if (payments.length === 0) {
            content.innerHTML = '<p style="text-align:center;padding:20px;color:var(--text-muted)">No term payments found. Configure terms and generate payments first.</p>';
            return;
        }

        content.innerHTML = `
        <div style="max-height:450px;overflow-y:auto">
        <table class="data-table">
            <thead><tr><th>Student</th><th>Class</th><th>Term</th><th>Amount</th><th>Paid</th><th>Balance</th><th>Status</th><th>Due Date</th><th>Action</th></tr></thead>
            <tbody>
                ${payments.map(p => `<tr>
                    <td>${p.studentName}</td>
                    <td><span class="badge badge-primary">${p.class}</span></td>
                    <td><strong>${p.termName}</strong></td>
                    <td>${formatCurrency(p.termAmount)}</td>
                    <td style="color:var(--success)">${formatCurrency(p.paidAmount)}</td>
                    <td style="color:${p.balance > 0 ? 'var(--danger)' : 'var(--success)'};font-weight:600">${p.balance > 0 ? formatCurrency(p.balance) : '✓ Paid'}</td>
                    <td>${Components.badge(p.status.toUpperCase(), p.status === 'paid' ? 'success' : p.status === 'partial' ? 'warning' : 'danger')}</td>
                    <td>${p.dueDate}</td>
                    <td>${p.status !== 'paid' ? `<button class="btn btn-sm btn-success" onclick="collectTermPayment(${p.id}, ${p.balance}, '${p.studentName.replace(/'/g,"\\'")}', '${p.termName.replace(/'/g,"\\'")}')">Pay</button>` : '<span style="color:var(--success)">✓</span>'}</td>
                </tr>`).join('')}
            </tbody>
        </table>
        </div>`;
    } catch (err) {
        content.innerHTML = `<p style="color:var(--danger);padding:16px">${err.message || 'Failed to load'}</p>`;
    }
}

/* ── Collect a single term payment ──────────────────────────── */
async function collectTermPayment(termPaymentId, balance, studentName, termName) {
    Components.showModal(`Collect — ${studentName}`, `
        <div style="padding:8px">
            <div style="background:var(--bg-hover);padding:12px;border-radius:8px;margin-bottom:16px">
                <div style="display:flex;justify-content:space-between;font-size:13px">
                    <span style="color:var(--text-muted)">Term:</span><strong>${termName}</strong>
                </div>
                <div style="display:flex;justify-content:space-between;font-size:13px;margin-top:4px">
                    <span style="color:var(--text-muted)">Balance Due:</span><strong style="color:var(--danger)">${formatCurrency(balance)}</strong>
                </div>
            </div>
            ${Components.formField('Payment Amount', `<input class="form-input-custom" type="number" id="termPayAmount" value="${balance}" max="${balance}">`)}
            ${Components.formField('Payment Method', `<select class="form-input-custom" id="termPayMethod"><option>Cash</option><option>UPI</option><option>Online Transfer</option><option>Cheque</option></select>`)}
            ${Components.formField('Remarks', `<input class="form-input-custom" id="termPayRemarks" placeholder="Optional">`)}
        </div>
    `, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-success" id="termPayBtn" onclick="submitTermPayment(${termPaymentId})"><i class="bi bi-check-lg"></i> Confirm Payment</button>
    `);
}

async function submitTermPayment(id) {
    const amount = parseFloat(document.getElementById('termPayAmount')?.value) || 0;
    const method = document.getElementById('termPayMethod')?.value || 'Cash';
    const remarks = document.getElementById('termPayRemarks')?.value || '';
    const btn = document.getElementById('termPayBtn');

    if (amount <= 0) { alert('Enter a valid amount'); return; }
    if (btn) { btn.disabled = true; btn.innerHTML = '⏳ Processing…'; }

    try {
        const res = await API.feeTerms.recordPayment(id, { amount, paymentMethod: method, remarks });
        if (res.error) throw new Error(res.error);

        closeModal();
        Components.showNotification(`₹${amount.toLocaleString('en-IN')} recorded successfully!`, 'success');

        // Refresh whichever modal was open
        if (document.getElementById('termPaymentsContent')) loadTermPayments();
        if (document.getElementById('defaultersContent')) loadDefaultersList();
    } catch (err) {
        alert('Payment failed: ' + (err.message || err));
        if (btn) { btn.disabled = false; btn.innerHTML = '<i class="bi bi-check-lg"></i> Confirm Payment'; }
    }
}
