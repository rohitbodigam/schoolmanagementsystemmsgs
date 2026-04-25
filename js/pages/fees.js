/**
 * ============================================
 * FEES.JS - Fee Management Page
 * Multi-step Payment: Class -> Student
 * Supports Extra Fees (Bus, Books, etc.) and Remarks
 * Professional HALF-PAGE Printable Receipts
 * ============================================
 */

registerPage('fees', function () {
    return renderFeesPage();
});

function renderFeesPage() {
    const myFees = getMyFees();
    const totalFees = myFees.reduce((sum, f) => sum + f.totalFee, 0);
    const paidFees = myFees.reduce((sum, f) => sum + f.paid, 0);
    const dueFees = totalFees - paidFees;
    const overdue = myFees.filter(f => f.status === 'unpaid').length;
    const partial = myFees.filter(f => f.status === 'partial').length;

    const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
    const isStudent = user.role === 'student';
    const feeList = isStudent ? myFees.filter(f => f.studentId === user.id) : myFees;

    const html = `
    <!-- Fee Stats -->
    <div class="stats-grid">
        ${Components.statCard({ title: 'Total Academic Fees', value: formatCurrency(totalFees), icon: 'cash-stack', iconBg: 'var(--primary-light)', iconColor: 'var(--primary)' })}
        ${Components.statCard({ title: 'Collected', value: formatCurrency(paidFees), icon: 'check-circle', iconBg: 'var(--success-light)', iconColor: 'var(--success)' })}
        ${Components.statCard({ title: 'Pending academic', value: formatCurrency(dueFees), icon: 'exclamation-circle', iconBg: 'var(--danger-light)', iconColor: 'var(--danger)' })}
    </div>

    <!-- Fee Table -->
    <div class="content-card" style="margin-bottom:24px">
        <div class="card-header">
            <div class="table-toolbar" style="width:100%">
                <h3>Fee Records & Remarks</h3>
                <div style="display:flex;gap:8px">
                    <select class="filter-select" id="feeClassFilter" onchange="filterFees()">
                        <option value="">All Classes</option>
                        ${getMyClasses().map(c => `<option value="${c}">${c}</option>`).join('')}
                    </select>
                    ${!isStudent ? `<button class="btn btn-primary btn-sm" onclick="showPayFeeModal()"><i class="bi bi-cash-coin"></i> Pay Fee</button>` : ''}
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
                        ${feeList.map(f => `
                        <tr data-class="${f.class}">
                            <td>${Components.userCell(f.studentName, `ID: ${f.studentId}`, f.studentAvatar)}</td>
                            <td><span class="badge badge-primary">${f.class}</span></td>
                            <td style="color:${f.due > 0 ? 'var(--danger)' : 'var(--success)'}"><strong>${formatCurrency(f.due)}</strong></td>
                            <td>${Components.badge(f.status.toUpperCase(), f.status === 'paid' ? 'success' : f.status === 'partial' ? 'warning' : 'danger')}</td>
                            <td><span style="font-size:12px;color:var(--text-muted)">${f.remarks || '-'}</span></td>
                            <td><small>${f.date || '-'}</small></td>
                            <td>
                                ${Components.actionButtons([
                                    { icon: 'receipt', onclick: `showDetailedReceipt(${f.id})`, title: 'Print Receipt' },
                                    { icon: 'clock-history', onclick: `showFeePaymentHistory(${f.studentId})`, title: 'Payment History' },
                                    ...(!isStudent ? [{ icon: 'pencil-square', onclick: `showPayFeeModal(${f.id})`, title: 'Add Payment' }] : []),
                                ])}
                            </td>
                        </tr>`).join('')}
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

function showPayFeeModal(preselectedId = null) {
    const preselectedFee = preselectedId ? MockData.fees.find(f => f.id === preselectedId) : null;
    
    const body = `
        <div id="feePaymentSteps">
            <!-- Step 1: Select Class -->
            ${preselectedFee ? `
                <div style="background:var(--bg-hover);padding:12px;border-radius:10px;margin-bottom:16px">
                    <strong>${preselectedFee.studentName}</strong> - Class ${preselectedFee.class}
                </div>
                <input type="hidden" id="paymentStudentSelect" value="${preselectedFee.id}">
            ` : `
                ${Components.formField('Select Class', `
                    <select class="form-input-custom" id="paymentClassSelect" onchange="updateStudentListForPayment()">
                        <option value="">-- Choose Class --</option>
                        ${getMyClasses().map(c => `<option value="${c}">${c}</option>`).join('')}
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
                        <strong id="displayDueAmount">${preselectedFee ? (preselectedFee.due === 0 ? '<span style="color:var(--success)">Fully Paid</span>' : formatCurrency(preselectedFee.due)) : '₹0'}</strong>
                    </div>
                </div>
                
                ${Components.formField('Payment Amount', `<input class="form-input-custom" type="number" id="paymentAmountInput" placeholder="Enter amount">`)}
                
                ${Components.formField('Fee Head / Remarks', `
                    <input class="form-input-custom" id="paymentRemarksInput" placeholder="e.g. Bus Fee, Books, Monthly Academic" list="feeHeads">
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

    if (preselectedFee) {
        document.getElementById('paymentAmountInput').value = preselectedFee.due || '';
        document.getElementById('paymentRemarksInput').value = preselectedFee.due > 0 ? 'Academic Fee' : '';
    }
}

function updateStudentListForPayment() {
    const cls = document.getElementById('paymentClassSelect').value;
    const wrapper = document.getElementById('studentSelectWrapper');
    const select = document.getElementById('paymentStudentSelect');
    
    if (!cls) {
        wrapper.style.display = 'none';
        document.getElementById('paymentDetailsWrapper').style.display = 'none';
        return;
    }

    const studentsInClass = getMyFees().filter(f => f.class === cls);
    select.innerHTML = '<option value="">-- Choose Student --</option>' + 
        studentsInClass.map(s => `<option value="${s.id}">${s.studentName} ${s.due === 0 ? '(Paid)' : `(Balance: ${formatCurrency(s.due)})`}</option>`).join('');
    
    wrapper.style.display = 'block';
}

function updateDueAmountForPayment() {
    const feeId = document.getElementById('paymentStudentSelect').value;
    const wrapper = document.getElementById('paymentDetailsWrapper');
    const dueBox = document.getElementById('displayDueAmount');
    
    if (!feeId) {
        wrapper.style.display = 'none';
        return;
    }

    const fee = getMyFees().find(f => f.id === Number(feeId));
    dueBox.innerHTML = fee.due === 0 ? '<span style="color:var(--success)">Fully Paid</span>' : formatCurrency(fee.due);
    document.getElementById('paymentAmountInput').value = fee.due || '';
    document.getElementById('paymentRemarksInput').value = fee.due > 0 ? 'Academic Fee' : '';
    wrapper.style.display = 'block';
}

async function processFeePayment() {
    const feeId = document.getElementById('paymentStudentSelect').value;
    const amount = parseFloat(document.getElementById('paymentAmountInput').value) || 0;
    const remarks = document.getElementById('paymentRemarksInput').value;
    
    if (!feeId) {
        alert("Please select a student.");
        return;
    }
    if (amount <= 0) {
        alert("Please enter a valid payment amount.");
        return;
    }

    // Find fee in MockData directly (not filtered copy) so we mutate the real object
    const fee = MockData.fees.find(f => f.id === Number(feeId));
    if (!fee) { alert('Fee record not found.'); return; }
    
    // Update fee data
    if (fee.due > 0 && remarks.toLowerCase().includes('academic')) {
        const toAcademic = Math.min(amount, fee.due);
        fee.paid += toAcademic;
    } else {
        fee.paid += amount;
    }
    
    fee.due = Math.max(0, fee.totalFee - fee.paid);
    fee.status = fee.due <= 0 ? 'paid' : (fee.paid > 0 ? 'partial' : 'unpaid');
    fee.remarks = remarks || (amount > 0 ? 'Fee Payment' : fee.remarks);
    
    const now = new Date();
    fee.date = now.toLocaleDateString() + ' ' + now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    fee.receipt = fee.receipt || ('RCP-' + Math.floor(Math.random() * 900000 + 100000));

    // Persist changes to localStorage (Mock fallback)
    if (typeof persistMockData === 'function') persistMockData();

    // Persist changes to live Database (Supabase)
    if (typeof DB !== 'undefined' && DB.fees) {
        const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
        
        const ok = await DB.fees.upsert(fee);
        
        // Record payment history entry
        if (amount > 0 && DB.feePayments) {
            const paymentMethod = document.getElementById('paymentMethodSelect') ? document.getElementById('paymentMethodSelect').value : 'Cash';
            await DB.feePayments.create(schoolId, {
                studentId: fee.studentId,
                feeId: fee.id,
                amount: amount,
                paymentMethod: paymentMethod,
                date: fee.date,
                receipt: fee.receipt,
                remarks: remarks
            });
        }

        if (ok) {
            // Re-pull all fees from Supabase so MockData is always fresh
            const freshFees = await DB.fees.getAll();
            if (freshFees && freshFees.length > 0) MockData.fees = freshFees;
        } else {
            console.error('[SchoolSync] Fee update failed — check browser console for Supabase error details.');
        }
    }

    closeModal();

    // Show Success Modal
    Components.showModal('Payment Recorded', `
        <div style="text-align:center;padding:10px">
            <div style="width:60px;height:60px;background:var(--success-light);color:var(--success);border-radius:50%;display:flex;align-items:center;justify-content:center;margin:0 auto 16px;font-size:30px">
                <i class="bi bi-check-circle-fill"></i>
            </div>
            <h3 style="margin-bottom:8px">Transaction Successful!</h3>
            <p style="color:var(--text-muted);font-size:14px;margin-bottom:20px">Recorded <strong>${remarks || 'Payment'}</strong> of <strong>${formatCurrency(amount)}</strong> for ${fee.studentName}.</p>
            <p style="font-size:13px">Balance remaining: <strong style="color:${fee.due > 0 ? 'var(--danger)' : 'var(--success)'}">${fee.due > 0 ? formatCurrency(fee.due) : 'Fully Paid ✓'}</strong></p>
        </div>
    `, `
        <button class="btn btn-outline" onclick="closeModal(); navigateTo('fees')">Done</button>
        <button class="btn btn-primary" onclick="showDetailedReceipt(${fee.id}, ${amount}, '${remarks}')"><i class="bi bi-printer"></i> Print Receipt</button>
    `);

    // ─── Immediately refresh the fee table in the background ──────────
    // This updates the table while the success modal is showing
    setTimeout(() => {
        const contentArea = document.getElementById('contentArea');
        if (contentArea && !document.querySelector('.modal-overlay')) {
            navigateTo('fees');
        }
    }, 100);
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
    const content = document.getElementById('printableReceipt').outerHTML;
    const win = window.open('', '', 'height=500,width=800');
    win.document.write('<html><head><title>Receipt</title>');
    win.document.write('<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">');
    win.document.write('<style>');
    win.document.write('body { font-family: "Inter", sans-serif; margin: 0; padding: 10px; background: white; }');
    win.document.write('@page { size: A5 landscape; margin: 0; }');
    win.document.write('</style></head><body>');
    win.document.write(content);
    win.document.write('</body></html>');
    win.document.close();
    setTimeout(() => {
        win.print();
        win.close();
    }, 500);
}

async function showFeePaymentHistory(studentId) {
    const student = getMyStudents().find(s => s.id === studentId);
    if (!student) return;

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
