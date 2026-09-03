/**
 * ============================================================
 * MESSAGING.JS — Communication & Messaging Dashboard
 * ============================================================
 * Allows authorized School Admins and Staff to compose and dispatch
 * WhatsApp & SMS messages, preview interpolated templates, view
 * delivery history, manage templates, configure opt-outs, and
 * connect WASender WhatsApp Gateway accounts via Personal Access Tokens.
 * ============================================================
 */

registerPage('messaging', async function (tab) {
    return await renderMessagingDashboard(tab);
});

// Cache for messaging page state
let _msgTemplates = [];
let _msgHistory = [];
let _msgPreferences = [];

async function _loadMessagingData() {
    try {
        const [tempRes, histRes, prefRes] = await Promise.all([
            API.messages.getTemplates(),
            API.messages.getHistory(),
            API.messages.getPreferences()
        ]);
        _msgTemplates   = (tempRes && tempRes.data) ? tempRes.data : [];
        _msgHistory     = (histRes && histRes.data) ? histRes.data : [];
        _msgPreferences = (prefRes && prefRes.data) ? prefRes.data : [];
    } catch(e) {
        console.error('[Messaging] Data load error:', e);
    }
}

async function renderMessagingDashboard(activeTab = 'compose') {
    await _loadMessagingData();

    const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
    const schoolName = user.schoolName || user.school || 'School';

    const sentCount = _msgHistory.filter(m => m.status === 'sent' || m.status === 'delivered').length;
    const failedCount = _msgHistory.filter(m => m.status === 'failed').length;
    const waCount = _msgHistory.filter(m => m.channel === 'whatsapp').length;
    const smsCount = _msgHistory.filter(m => m.channel === 'sms').length;

    const html = `
    <!-- Top Mode Alert -->
    <div style="background:var(--primary-light);border-left:4px solid var(--primary);padding:12px 16px;border-radius:8px;margin-bottom:20px;display:flex;align-items:center;justify-content:space-between">
        <div style="display:flex;align-items:center;gap:10px">
            <i class="bi bi-shield-check" style="font-size:20px;color:var(--primary)"></i>
            <div>
                <strong style="color:var(--primary);font-size:14px">Messaging Gateway Active</strong>
                <p style="font-size:12px;color:var(--text-muted);margin:2px 0 0">SchoolSync Messaging Service • Server-Side API Security</p>
            </div>
        </div>
        <span class="badge badge-outline" style="font-size:12px"><i class="bi bi-lock-fill"></i> Server Isolated</span>
    </div>

    <!-- Quick Stats -->
    <div class="stats-grid">
        ${Components.statCard({ title: 'Total Messages Sent', value: sentCount, icon: 'send-check', iconBg: 'var(--primary-light)', iconColor: 'var(--primary)', accentColor: 'var(--primary)' })}
        ${Components.statCard({ title: 'WhatsApp Dispatches', value: waCount, icon: 'whatsapp', iconBg: 'var(--success-light)', iconColor: 'var(--success)', accentColor: 'var(--success)' })}
        ${Components.statCard({ title: 'SMS Dispatches', value: smsCount, icon: 'chat-left-text', iconBg: 'var(--info-light)', iconColor: 'var(--info)', accentColor: 'var(--info)' })}
        ${Components.statCard({ title: 'Failed / Opted Out', value: failedCount, icon: 'exclamation-triangle', iconBg: 'var(--danger-light)', iconColor: 'var(--danger)', accentColor: 'var(--danger)' })}
    </div>

    <!-- Sub Navigation Tabs -->
    <div class="tabs" style="margin-bottom:0">
        <div class="tab-item ${activeTab === 'compose' ? 'active' : ''}" onclick="switchMessagingTab('compose')">
            <i class="bi bi-pen-fill"></i>&nbsp; Compose & Send
        </div>
        <div class="tab-item ${activeTab === 'whatsapp' ? 'active' : ''}" onclick="switchMessagingTab('whatsapp')">
            <i class="bi bi-whatsapp"></i>&nbsp; WhatsApp Connection
        </div>
        <div class="tab-item ${activeTab === 'history' ? 'active' : ''}" onclick="switchMessagingTab('history')">
            <i class="bi bi-clock-history"></i>&nbsp; Message History (${_msgHistory.length})
        </div>
        <div class="tab-item ${activeTab === 'templates' ? 'active' : ''}" onclick="switchMessagingTab('templates')">
            <i class="bi bi-file-earmark-text"></i>&nbsp; Templates (${_msgTemplates.length})
        </div>
        <div class="tab-item ${activeTab === 'preferences' ? 'active' : ''}" onclick="switchMessagingTab('preferences')">
            <i class="bi bi-sliders"></i>&nbsp; Opt-Out Preferences (${_msgPreferences.length})
        </div>
    </div>

    <!-- Tab Container -->
    <div id="messagingTabContainer" style="background:var(--card-bg);border:1px solid var(--border-color);border-top:none;border-radius:0 0 var(--radius) var(--radius);padding:24px">
        ${activeTab === 'compose' ? renderComposeTab() :
          activeTab === 'whatsapp' ? await renderWhatsAppTab() :
          activeTab === 'history' ? renderHistoryTab() :
          activeTab === 'templates' ? renderTemplatesTab() :
          renderPreferencesTab()}
    </div>
    `;

    return html;
}

async function switchMessagingTab(tabName, el = null) {
    const container = document.getElementById('messagingTabContainer');
    if (!container) return;

    document.querySelectorAll('.tab-item').forEach(t => t.classList.remove('active'));
    if (el) {
        el.classList.add('active');
    } else if (window.event && window.event.currentTarget && window.event.currentTarget.classList) {
        window.event.currentTarget.classList.add('active');
    } else {
        const targetTab = document.querySelector(`.tab-item[onclick*="${tabName}"]`);
        if (targetTab) targetTab.classList.add('active');
    }

    await _loadMessagingData();

    if (tabName === 'compose') container.innerHTML = renderComposeTab();
    else if (tabName === 'whatsapp') container.innerHTML = await renderWhatsAppTab();
    else if (tabName === 'history') container.innerHTML = renderHistoryTab();
    else if (tabName === 'templates') container.innerHTML = renderTemplatesTab();
    else if (tabName === 'preferences') container.innerHTML = renderPreferencesTab();
}

/**
 * Tab 1: Compose & Send
 */
function renderComposeTab() {
    const classes = getMyClasses();
    return `
    <div style="display:grid;grid-template-columns:1.2fr 0.8fr;gap:24px">
        <!-- Compose Form -->
        <div>
            <h3 style="font-size:16px;font-weight:700;margin-bottom:16px"><i class="bi bi-send-fill" style="color:var(--primary)"></i> Compose Message</h3>
            
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px">
                <!-- Channel Choice -->
                <div>
                    <label style="display:block;font-size:12px;font-weight:600;margin-bottom:6px">Channel</label>
                    <select class="form-input-custom" id="msgChannel" onchange="updateMessagePreview()">
                        <option value="whatsapp">💬 WhatsApp Message</option>
                        <option value="sms">📱 SMS Text Message</option>
                    </select>
                </div>

                <!-- Recipient Type -->
                <div>
                    <label style="display:block;font-size:12px;font-weight:600;margin-bottom:6px">Recipient Type</label>
                    <select class="form-input-custom" id="msgRecipientType" onchange="updateMessagePreview()">
                        <option value="parent">Parents / Guardians</option>
                        <option value="student">Students</option>
                        <option value="teacher">Teachers / Staff</option>
                    </select>
                </div>
            </div>

            <!-- Target Scope -->
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px">
                <div>
                    <label style="display:block;font-size:12px;font-weight:600;margin-bottom:6px">Target Scope</label>
                    <select class="form-input-custom" id="msgScope" onchange="toggleScopeInputs(); updateMessagePreview()">
                        <option value="individual">Single Recipient</option>
                        <option value="absent">Only Absent Students Today</option>
                        <option value="class">Specific Class</option>
                        <option value="school">Entire School (All)</option>
                    </select>
                </div>

                <div id="scopeClassWrapper" style="display:none">
                    <label style="display:block;font-size:12px;font-weight:600;margin-bottom:6px">Select Class</label>
                    <select class="form-input-custom" id="msgClassFilter" onchange="updateMessagePreview()">
                        <option value="all">All Classes</option>
                        ${classes.map(c => `<option value="${c}">${c}</option>`).join('')}
                    </select>
                </div>

                <div id="scopeSingleWrapper">
                    <label style="display:block;font-size:12px;font-weight:600;margin-bottom:6px">Select Student / Parent or Type Mobile</label>
                    <select class="form-input-custom" id="msgSingleStudentSelect" style="margin-bottom:8px" onchange="onSelectSingleRecipient(this.value)">
                        <option value="">-- Choose from Registered Students --</option>
                        ${getMyStudents().map(s => `<option value="${s.guardianPhone || s.phone}" data-name="${s.name}" data-parent="${s.guardian || s.parentName || 'Parent'}">${s.name} (${s.class}) — ${s.guardianPhone || s.phone}</option>`).join('')}
                    </select>
                    <input class="form-input-custom" id="msgSinglePhone" placeholder="Or enter phone number: +91 9876543210" onkeyup="updateMessagePreview()">
                </div>
            </div>

            <!-- Template Picker -->
            <div style="margin-bottom:16px">
                <label style="display:block;font-size:12px;font-weight:600;margin-bottom:6px">Load Message Template (Optional)</label>
                <select class="form-input-custom" id="msgTemplateSelect" onchange="applyTemplateSelection(this.value)">
                    <option value="">-- Custom Message (No Template) --</option>
                    ${_msgTemplates.map(t => `<option value="${t.id}">${t.name} (${t.category})</option>`).join('')}
                </select>
            </div>

            <!-- Message Content -->
            <div style="margin-bottom:16px">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
                    <label style="font-size:12px;font-weight:600">Message Content</label>
                    <span style="font-size:11px;color:var(--text-muted)">Supports variables: <code>{{student_name}}</code>, <code>{{parent_name}}</code>, <code>{{school_name}}</code>, <code>{{date}}</code></span>
                </div>
                <textarea class="form-input-custom" id="msgBodyText" rows="5" placeholder="Type your message here..." onkeyup="updateMessagePreview()"></textarea>
            </div>

            <div style="display:flex;gap:12px">
                <button class="btn btn-primary" id="btnSendMessage" onclick="submitMessageDispatch()">
                    <i class="bi bi-send-fill"></i> Send Message Now
                </button>
            </div>
        </div>

        <!-- Live Preview Panel -->
        <div>
            <h3 style="font-size:16px;font-weight:700;margin-bottom:16px"><i class="bi bi-eye-fill" style="color:var(--info)"></i> Live Preview</h3>
            
            <div style="background:var(--bg-hover);border:1px solid var(--border-color);border-radius:12px;padding:16px">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;padding-bottom:8px;border-bottom:1px solid var(--border-light)">
                    <span id="previewChannelBadge" class="badge badge-success"><i class="bi bi-whatsapp"></i> WhatsApp Preview</span>
                    <span id="previewRecipientBadge" style="font-size:11px;color:var(--text-muted)">Sample Recipient: Alex Rivera</span>
                </div>

                <div style="background:var(--card-bg);border:1px solid var(--border-color);border-radius:10px;padding:14px;min-height:120px;font-size:13.5px;line-height:1.5;white-space:pre-wrap" id="previewTextContent">
                    Select a template or start typing message content...
                </div>

                <div style="margin-top:12px;font-size:11px;color:var(--text-muted);display:flex;gap:12px">
                    <span><i class="bi bi-shield-lock"></i> Backend E.164 Checked</span>
                    <span><i class="bi bi-check-all"></i> WASender Live Gateway</span>
                </div>
            </div>
        </div>
    </div>
    `;
}

function onSelectSingleRecipient(phone) {
    if (!phone) return;
    const phoneInput = document.getElementById('msgSinglePhone');
    if (phoneInput) phoneInput.value = phone;
    updateMessagePreview();
}

function toggleScopeInputs() {
    const scope = document.getElementById('msgScope').value;
    const classWrap = document.getElementById('scopeClassWrapper');
    const singleWrap = document.getElementById('scopeSingleWrapper');

    if (scope === 'class') {
        classWrap.style.display = 'block';
        singleWrap.style.display = 'none';
    } else if (scope === 'individual') {
        classWrap.style.display = 'none';
        singleWrap.style.display = 'block';
    } else {
        classWrap.style.display = 'none';
        singleWrap.style.display = 'none';
    }
}

function applyTemplateSelection(templateId) {
    if (!templateId) return;
    const t = _msgTemplates.find(item => item.id == templateId);
    if (t) {
        document.getElementById('msgBodyText').value = t.content;
        updateMessagePreview();
    }
}

function updateMessagePreview() {
    const channel = document.getElementById('msgChannel')?.value || 'whatsapp';
    const text = document.getElementById('msgBodyText')?.value || '';
    const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');

    const previewBadge = document.getElementById('previewChannelBadge');
    if (previewBadge) {
        previewBadge.className = channel === 'whatsapp' ? 'badge badge-success' : 'badge badge-primary';
        previewBadge.innerHTML = channel === 'whatsapp' ? '<i class="bi bi-whatsapp"></i> WhatsApp Preview' : '<i class="bi bi-chat-left-text"></i> SMS Preview';
    }

    const selectEl = document.getElementById('msgSingleStudentSelect');
    const selectedOpt = selectEl && selectEl.selectedIndex > 0 ? selectEl.options[selectEl.selectedIndex] : null;
    const sampleStudent = selectedOpt ? selectedOpt.getAttribute('data-name') : 'Alex Rivera';
    const sampleParent  = selectedOpt ? selectedOpt.getAttribute('data-parent') : 'Marcus Rivera';

    const recipBadge = document.getElementById('previewRecipientBadge');
    if (recipBadge) {
        recipBadge.textContent = `Target: ${sampleStudent}`;
    }

    let sample = text
        .replace(/{{\s*student_name\s*}}/g, sampleStudent)
        .replace(/{{\s*parent_name\s*}}/g, sampleParent)
        .replace(/{{\s*school_name\s*}}/g, user.schoolName || user.school || 'St. Ignatius Academy')
        .replace(/{{\s*amount_due\s*}}/g, '45,000')
        .replace(/{{\s*date\s*}}/g, new Date().toLocaleDateString())
        .replace(/{{\s*attendance_status\s*}}/g, 'Absent')
        .replace(/{{\s*percentage\s*}}/g, '96.0%')
        .replace(/{{\s*grade\s*}}/g, 'A+');

    const previewBox = document.getElementById('previewTextContent');
    if (previewBox) {
        previewBox.textContent = sample || 'Select a template or start typing message content...';
    }
}

async function submitMessageDispatch() {
    const channel       = document.getElementById('msgChannel').value;
    const recipientType = document.getElementById('msgRecipientType').value;
    const scope         = document.getElementById('msgScope').value;
    const classFilter   = document.getElementById('msgClassFilter')?.value;
    const singlePhone   = document.getElementById('msgSinglePhone')?.value.trim();
    const message       = document.getElementById('msgBodyText').value.trim();
    const btn           = document.getElementById('btnSendMessage');

    if (!message) {
        alert('Please enter message content before sending.');
        return;
    }

    if (scope === 'individual' && !singlePhone) {
        alert('Please select or enter a recipient phone number for single message dispatch.');
        return;
    }

    btn.disabled = true;
    btn.innerHTML = '<i class="bi bi-arrow-repeat" style="animation:spin 1s linear infinite"></i> Dispatching...';

    try {
        if (scope === 'individual') {
            const selectEl = document.getElementById('msgSingleStudentSelect');
            const selectedOpt = selectEl && selectEl.selectedIndex > 0 ? selectEl.options[selectEl.selectedIndex] : null;
            const studentName = selectedOpt ? selectedOpt.getAttribute('data-name') : 'Student';
            const parentName  = selectedOpt ? selectedOpt.getAttribute('data-parent') : 'Parent';
            const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
            const schoolName = user.schoolName || user.school || 'St. Ignatius Academy';
            const dateStr = new Date().toLocaleDateString();

            const personalizedMsg = message
                .replace(/{{\s*student_name\s*}}/g, studentName)
                .replace(/{{\s*parent_name\s*}}/g, parentName)
                .replace(/{{\s*school_name\s*}}/g, schoolName)
                .replace(/{{\s*amount_due\s*}}/g, '45,000')
                .replace(/{{\s*date\s*}}/g, dateStr)
                .replace(/{{\s*attendance_status\s*}}/g, 'Absent');

            const recipientLabel = recipientType === 'parent' ? `${parentName} (${studentName})` : studentName;

            const res = await API.messages.send({
                recipientType,
                recipientName: recipientLabel,
                phone: singlePhone,
                channel,
                message: personalizedMsg
            });

            if (res && res.error) {
                alert('Dispatch error: ' + res.error);
            } else {
                const cleanPhone = String(singlePhone).replace(/\D/g, '');
                if (channel === 'whatsapp') {
                    // Open WhatsApp Web/Mobile chat directly
                    window.open(`https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(personalizedMsg)}`, '_blank');
                }
                Components.showNotification(`Message dispatched via ${channel.toUpperCase()} to ${singlePhone}!`, 'success');
                document.getElementById('msgBodyText').value = '';
                await switchMessagingTab('history');
            }
        } else {
            const res = await API.messages.sendBulk({
                recipientGroup: scope === 'absent' ? 'absent' : (recipientType === 'teacher' ? 'teachers' : 'students'),
                classFilter: scope === 'class' ? classFilter : (scope === 'absent' ? 'absent' : 'all'),
                onlyAbsent: scope === 'absent',
                recipientType,
                channel,
                message
            });

            if (res && res.error) {
                alert('Bulk dispatch error: ' + res.error);
            } else {
                const total = res.data?.totalRecipients || (res.data?.data ? res.data.data.length : 1);
                const firstLog = res.data?.data && res.data.data[0] ? res.data.data[0] : null;
                if (channel === 'whatsapp' && firstLog) {
                    const cleanPhone = String(firstLog.recipient_phone).replace(/\D/g, '');
                    window.open(`https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(firstLog.message)}`, '_blank');
                }
                Components.showNotification(`Dispatched messages for ${total} recipient(s) via ${channel.toUpperCase()}!`, 'success');
                document.getElementById('msgBodyText').value = '';
                await switchMessagingTab('history');
            }
        }
    } catch(e) {
        alert('Communication error: ' + e.message);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = '<i class="bi bi-send-fill"></i> Send Message Now';
        }
    }
}

/**
 * Tab 2: Delivery History
 */
function renderHistoryTab() {
    return `
    <div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
            <h3 style="font-size:16px;font-weight:700"><i class="bi bi-clock-history"></i> Delivery Logs</h3>
            <span style="font-size:12px;color:var(--text-muted)">Showing latest ${_msgHistory.length} message dispatches</span>
        </div>

        <div class="table-wrapper">
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Channel</th>
                        <th>Recipient</th>
                        <th>Phone Number</th>
                        <th>Message Content</th>
                        <th>Status</th>
                        <th>Provider Msg ID</th>
                        <th>Timestamp</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>
                    ${_msgHistory.length === 0 ? `<tr><td colspan="8" style="text-align:center;padding:32px;color:var(--text-muted)">No message logs found yet. Send a message to get started.</td></tr>` :
                    _msgHistory.map(m => `
                    <tr>
                        <td>
                            ${m.channel === 'whatsapp' ? '<span class="badge badge-success"><i class="bi bi-whatsapp"></i> WhatsApp</span>' : '<span class="badge badge-primary"><i class="bi bi-chat-left-text"></i> SMS</span>'}
                        </td>
                        <td><strong>${m.recipient_name || m.recipient_type}</strong></td>
                        <td><code style="font-size:12px">${m.recipient_phone}</code></td>
                        <td style="max-width:260px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${m.message}">${m.message}</td>
                        <td>
                            ${m.status === 'delivered' ? '<span class="badge badge-success"><i class="bi bi-check-all"></i> Delivered</span>' :
                              m.status === 'sent' ? '<span class="badge badge-info"><i class="bi bi-check"></i> Sent</span>' :
                              m.status === 'failed' ? `<span class="badge badge-danger" title="${m.error_message || ''}"><i class="bi bi-x-circle"></i> Failed</span>` :
                              '<span class="badge badge-warning">Queued</span>'}
                        </td>
                        <td><small style="font-family:monospace;color:var(--text-muted)">${m.provider_message_id || '-'}</small></td>
                        <td style="font-size:12px">${new Date(m.created_at).toLocaleString()}</td>
                        <td>
                            ${m.channel === 'whatsapp' ? `
                            <a href="https://api.whatsapp.com/send?phone=${String(m.recipient_phone).replace(/\D/g, '')}&text=${encodeURIComponent(m.message)}" target="_blank" class="btn btn-sm btn-outline-success" style="font-size:11px;padding:3px 8px;text-decoration:none;display:inline-flex;align-items:center;gap:4px;white-space:nowrap">
                                <i class="bi bi-whatsapp"></i> Chat / Open
                            </a>` : `
                            <a href="sms:${String(m.recipient_phone).replace(/\D/g, '')}?body=${encodeURIComponent(m.message)}" class="btn btn-sm btn-outline-primary" style="font-size:11px;padding:3px 8px;text-decoration:none;white-space:nowrap">
                                <i class="bi bi-chat-left-text"></i> SMS
                            </a>`}
                        </td>
                    </tr>`).join('')}
                </tbody>
            </table>
        </div>
    </div>
    `;
}

/**
 * Tab 3: Templates
 */
function renderTemplatesTab() {
    return `
    <div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
            <h3 style="font-size:16px;font-weight:700"><i class="bi bi-file-earmark-text"></i> Message Templates</h3>
            <button class="btn btn-primary btn-sm" onclick="showCreateTemplateModal()">
                <i class="bi bi-plus-lg"></i> Create Template
            </button>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(280px, 1fr));gap:16px">
            ${_msgTemplates.map(t => `
            <div style="background:var(--bg-hover);border:1px solid var(--border-color);border-radius:10px;padding:16px">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
                    <strong style="font-size:14px;color:var(--primary)">${t.name}</strong>
                    <span class="badge badge-outline" style="font-size:10px">${t.category}</span>
                </div>
                <p style="font-size:12.5px;color:var(--text-secondary);line-height:1.4;margin-bottom:12px">${t.content}</p>
                <div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--border-light);padding-top:8px">
                    <span style="font-size:11px;color:var(--text-muted)">Variables: ${(t.variables || []).join(', ') || 'None'}</span>
                    <button class="btn btn-outline btn-sm" style="font-size:11px;padding:2px 8px" onclick="applyTemplateAndCompose(${t.id})">Use Template</button>
                </div>
            </div>`).join('')}
        </div>
    </div>
    `;
}

function applyTemplateAndCompose(id) {
    switchMessagingTab('compose');
    setTimeout(() => applyTemplateSelection(id), 50);
}

function showCreateTemplateModal() {
    const body = `
        ${Components.formField('Template Name', '<input class="form-input-custom" id="newTempName" placeholder="e.g. Attendance Warning">')}
        ${Components.formField('Category', '<select class="form-input-custom" id="newTempCat"><option value="attendance">Attendance</option><option value="fee">Fee Reminder</option><option value="exam">Exam Result</option><option value="announcement">Announcement</option><option value="general">General</option></select>')}
        ${Components.formField('Channel', '<select class="form-input-custom" id="newTempChan"><option value="both">WhatsApp & SMS</option><option value="whatsapp">WhatsApp Only</option><option value="sms">SMS Only</option></select>')}
        ${Components.formField('Template Text', '<textarea class="form-input-custom" id="newTempText" rows="4" placeholder="Dear {{parent_name}}, your child {{student_name}}..."></textarea>')}
    `;
    Components.showModal('Create Custom Template', body, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveNewTemplate()">Save Template</button>
    `);
}

async function saveNewTemplate() {
    const name    = document.getElementById('newTempName').value.trim();
    const category= document.getElementById('newTempCat').value;
    const channel = document.getElementById('newTempChan').value;
    const content = document.getElementById('newTempText').value.trim();

    if (!name || !content) return;

    try {
        const res = await API.messages.createTemplate({ name, category, channel, content });
        if (res && res.data) {
            _msgTemplates.push(res.data);
            closeModal();
            Components.showNotification('Template created successfully!', 'success');
            switchMessagingTab('templates');
        }
    } catch(e) {
        alert('Failed to save template: ' + e.message);
    }
}

/**
 * Tab 4: Opt-Out Preferences
 */
function renderPreferencesTab() {
    return `
    <div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
            <h3 style="font-size:16px;font-weight:700"><i class="bi bi-sliders"></i> Communication Preferences</h3>
            <button class="btn btn-primary btn-sm" onclick="showAddOptOutModal()">
                <i class="bi bi-plus-lg"></i> Manage Opt-Out
            </button>
        </div>

        <div class="table-wrapper">
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Phone Number</th>
                        <th>WhatsApp Status</th>
                        <th>SMS Status</th>
                        <th>Last Updated</th>
                    </tr>
                </thead>
                <tbody>
                    ${_msgPreferences.length === 0 ? `<tr><td colspan="4" style="text-align:center;padding:32px;color:var(--text-muted)">No specific opt-out entries found. All registered numbers have communication enabled by default.</td></tr>` :
                    _msgPreferences.map(p => `
                    <tr>
                        <td><code>${p.phone}</code></td>
                        <td>${p.whatsapp_enabled ? '<span class="badge badge-success">Enabled</span>' : '<span class="badge badge-danger">Opted Out</span>'}</td>
                        <td>${p.sms_enabled ? '<span class="badge badge-success">Enabled</span>' : '<span class="badge badge-danger">Opted Out</span>'}</td>
                        <td style="font-size:12px">${new Date(p.updated_at).toLocaleString()}</td>
                    </tr>`).join('')}
                </tbody>
            </table>
        </div>
    </div>
    `;
}

function showAddOptOutModal() {
    const body = `
        ${Components.formField('Phone Number', '<input class="form-input-custom" id="optPhone" placeholder="+919876543210">')}
        ${Components.formField('WhatsApp Enabled', '<select class="form-input-custom" id="optWA"><option value="true">Enabled</option><option value="false">Opted Out (Disabled)</option></select>')}
        ${Components.formField('SMS Enabled', '<select class="form-input-custom" id="optSMS"><option value="true">Enabled</option><option value="false">Opted Out (Disabled)</option></select>')}
    `;
    Components.showModal('Manage Communication Preferences', body, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveOptOutPreference()">Save Preferences</button>
    `);
}

async function saveOptOutPreference() {
    const phone = document.getElementById('optPhone').value.trim();
    const whatsappEnabled = document.getElementById('optWA').value === 'true';
    const smsEnabled = document.getElementById('optSMS').value === 'true';

    if (!phone) return;

    try {
        const res = await API.messages.updatePreferences({ phone, whatsappEnabled, smsEnabled });
        if (res && res.data) {
            closeModal();
            Components.showNotification('Preference updated successfully!', 'success');
            await renderMessagingDashboard('preferences');
        }
    } catch(e) {
        alert('Failed to update preference: ' + e.message);
    }
}

// ══════════════════════════════════════════════════════════
//  WASender GATEWAY INTEGRATION (PRODUCTION + API KEY CONFIG)
// ══════════════════════════════════════════════════════════
let _waPollTimer = null;

function _startWhatsAppStatusPolling() {
    if (_waPollTimer) return;
    _waPollTimer = setInterval(async () => {
        const container = document.getElementById('waConnectionContent');
        if (!container) { _stopWhatsAppStatusPolling(); return; }
        try {
            const status = await API.whatsapp.getStatus();
            if (!status) return;
            if (status.connected) {
                _stopWhatsAppStatusPolling();
                const tabContainer = document.getElementById('messagingTabContainer');
                if (tabContainer) tabContainer.innerHTML = await renderWhatsAppTab();
            }
        } catch (_) {}
    }, 3000);
}

function _stopWhatsAppStatusPolling() {
    if (_waPollTimer) { clearInterval(_waPollTimer); _waPollTimer = null; }
}

async function renderWhatsAppTab() {
    let statusData = { status: 'disconnected', connected: false, hasToken: false };
    try {
        const res = await API.whatsapp.getStatus();
        if (res && !res.error) statusData = res;
    } catch (e) {
        console.error('[WhatsApp Page] Failed to load status:', e);
    }

    if (statusData.status === 'qr_required' || statusData.status === 'connecting') {
        _startWhatsAppStatusPolling();
    } else {
        _stopWhatsAppStatusPolling();
    }

    return `
    <div style="max-width:850px;margin:0 auto">
        <!-- Header & Status Badge -->
        <div style="background:var(--card-bg);border:1px solid var(--border-color);border-radius:12px;padding:20px;margin-bottom:20px;display:flex;align-items:center;justify-content:space-between;box-shadow:0 2px 8px rgba(0,0,0,0.04)">
            <div style="display:flex;align-items:center;gap:12px">
                <div style="width:48px;height:48px;background:var(--success-light,#e6f4ea);border-radius:12px;display:flex;align-items:center;justify-content:center;color:#25D366;font-size:28px">
                    <i class="bi bi-whatsapp"></i>
                </div>
                <div>
                    <h3 style="margin:0;font-size:18px;font-weight:700">WASender WhatsApp Gateway</h3>
                    <p style="margin:2px 0 0;font-size:13px;color:var(--text-muted)">Connect WhatsApp to enable real parent &amp; student notifications.</p>
                </div>
            </div>
            <div>
                ${statusData.connected
                    ? `<span class="badge badge-success" style="font-size:13px;padding:6px 12px"><i class="bi bi-check-circle-fill"></i> Connected (${statusData.phoneNumber || 'Linked'})</span>`
                    : statusData.status === 'qr_required'
                    ? `<span class="badge badge-warning" style="font-size:13px;padding:6px 12px"><i class="bi bi-qr-code-scan"></i> QR Scan Required</span>`
                    : `<span class="badge badge-outline" style="font-size:13px;padding:6px 12px"><i class="bi bi-circle"></i> Not Connected</span>`}
            </div>
        </div>

        ${statusData.connected ? `
        <!-- Connected View -->
        <div style="background:var(--card-bg);border:1px solid var(--border-color);border-radius:12px;padding:24px;box-shadow:0 4px 12px rgba(0,0,0,0.05)">
            <div id="waConnectionContent">
                ${renderWAConnectedView(statusData)}
            </div>
        </div>
        ` : `
        <!-- Token Setup Card -->
        <div style="background:var(--card-bg);border:1px solid var(--border-color);border-radius:12px;padding:22px;margin-bottom:20px;box-shadow:0 2px 8px rgba(0,0,0,0.04)">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
                <div style="font-weight:700;font-size:15px;display:flex;align-items:center;gap:8px">
                    <i class="bi bi-key-fill" style="color:var(--primary)"></i> WASender API Access Token
                </div>
                <div>
                    ${statusData.hasToken
                        ? `<span class="badge badge-success" style="font-size:12px;padding:4px 10px"><i class="bi bi-check-circle-fill"></i> Saved (${statusData.tokenPreview || 'Active'})</span>`
                        : `<span class="badge badge-warning" style="font-size:12px;padding:4px 10px"><i class="bi bi-exclamation-triangle-fill"></i> Token Required</span>`}
                </div>
            </div>
            <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 14px;line-height:1.4">
                Enter your <strong>WASender API Access Token</strong> from your <a href="https://www.wasenderapi.com" target="_blank" style="color:var(--primary);text-decoration:underline">WASender Account</a> settings. Token remains encrypted on the server.
            </p>
            <div style="display:flex;gap:10px;margin-bottom:6px">
                <div style="position:relative;flex:1">
                    <input type="password" class="form-input-custom" id="wasenderPatInput" placeholder="Paste your WASender API Access Token here..." value="" style="padding-right:40px;font-family:monospace;font-size:13px">
                    <button type="button" onclick="togglePatVisibility()" style="position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:none;color:var(--text-muted);cursor:pointer">
                        <i class="bi bi-eye" id="patEyeIcon"></i>
                    </button>
                </div>
                <button class="btn btn-primary" onclick="triggerWAConnect()" style="font-weight:700;white-space:nowrap">
                    <i class="bi bi-link-45deg"></i> Connect &amp; Link WhatsApp
                </button>
            </div>
        </div>

        <!-- Connection Content & QR Display Container -->
        <div id="waConnectionContent" style="background:var(--card-bg);border:1px solid var(--border-color);border-radius:12px;padding:24px;box-shadow:0 4px 12px rgba(0,0,0,0.05);display:${statusData.status === 'qr_required' ? 'block' : 'none'}">
            ${statusData.status === 'qr_required' ? renderWAQRWaitingView(statusData.sessionId) : ''}
        </div>
        `}
    </div>`;
}

function togglePatVisibility() {
    const input = document.getElementById('wasenderPatInput');
    const icon  = document.getElementById('patEyeIcon');
    if (!input || !icon) return;
    if (input.type === 'password') {
        input.type = 'text';
        icon.className = 'bi bi-eye-slash';
    } else {
        input.type = 'password';
        icon.className = 'bi bi-eye';
    }
}

function renderWAConnectedView(data) {
    const phone = data.phoneNumber || data.phone_number || 'Linked WhatsApp Account';

    return `
    <div>
        <div style="background:var(--bg-hover,#f8fafc);padding:20px;border-radius:10px;margin-bottom:20px;display:flex;align-items:center;justify-content:space-between;border:1px solid var(--border-color)">
            <div>
                <div style="font-size:12px;color:var(--text-muted);margin-bottom:4px">Connected WhatsApp Number</div>
                <div style="font-size:22px;font-weight:800;color:var(--text-color)">+${phone.replace(/\D/g, '')}</div>
                <div style="font-size:12px;color:var(--text-muted);margin-top:6px">
                    <i class="bi bi-shield-check" style="color:var(--success,#10b981)"></i> WASender session active &amp; bound to your school.
                </div>
            </div>
            <div style="text-align:right">
                <span class="badge badge-success" style="font-size:13px;padding:6px 12px">🟢 WhatsApp Connected</span>
            </div>
        </div>
        <div style="display:flex;gap:12px">
            <button class="btn btn-primary" onclick="showSendWATestModal()"><i class="bi bi-send-fill"></i> Send Test Message</button>
            <button class="btn btn-outline" onclick="triggerWADisconnect()" style="color:var(--danger);border-color:var(--danger)"><i class="bi bi-power"></i> Disconnect WhatsApp</button>
        </div>
    </div>`;
}

function renderWAQRWaitingView(sessionId) {
    return `
    <div id="waQrArea" style="text-align:center;padding:12px 0">
        <div style="margin-bottom:16px">
            <strong style="font-size:16px;color:var(--text-color)">Scan this QR Code using WhatsApp</strong>
            <ol style="text-align:left;display:inline-block;margin:12px 0;font-size:13px;color:var(--text-muted);line-height:1.7">
                <li>Open <strong>WhatsApp</strong> on your mobile phone</li>
                <li>Tap <strong>Settings</strong> or <strong>Menu (⋮)</strong> → <strong>Linked Devices</strong></li>
                <li>Tap <strong>Link a Device</strong></li>
                <li>Point your phone camera at this screen to scan the QR code</li>
            </ol>
        </div>

        <div id="waQrImageWrap" style="background:#fff;padding:16px;display:inline-block;border-radius:16px;box-shadow:0 8px 24px rgba(0,0,0,0.12);margin-bottom:16px;border:1px solid var(--border-color);min-width:272px;min-height:272px">
            <div id="waQrSpinner" style="display:flex;align-items:center;justify-content:center;width:240px;height:240px;margin:0 auto">
                <div class="spinner-border text-success" role="status" style="width:40px;height:40px;border-width:3px"></div>
            </div>
        </div>

        <div style="display:flex;align-items:center;justify-content:center;gap:8px;color:var(--primary);font-size:13px;font-weight:600;margin-bottom:12px">
            <div class="spinner-border spinner-border-sm" role="status" style="width:16px;height:16px;border-width:2px"></div>
            Waiting for scan… (Auto-authenticating)
        </div>
        <button class="btn btn-outline btn-sm" onclick="triggerWARefreshQR('${sessionId}')" style="font-size:12px">
            <i class="bi bi-arrow-clockwise"></i> Refresh QR Code
        </button>
    </div>`;
}

function renderWADiagnosticErrorView(title, errObj, sessionId = null) {
    const httpStatus = errObj.diagnostics ? errObj.diagnostics.wasenderHttpStatus : (errObj.statusCode || 400);
    const respBody   = errObj.diagnostics ? errObj.diagnostics.wasenderResponseBody : (errObj.responseBody || null);
    const errMsg     = errObj.error || errObj.message || 'An error occurred during WASender operation.';

    return `
    <div style="background:#fff5f5;border:1px solid #fecaca;border-radius:10px;padding:20px;margin:10px 0">
        <div style="color:#b91c1c;font-size:16px;font-weight:700;margin-bottom:10px;display:flex;align-items:center;gap:8px">
            <i class="bi bi-exclamation-triangle-fill"></i> ${title}
        </div>
        <p style="color:#991b1b;font-size:13px;margin:0 0 14px;line-height:1.5">${errMsg}</p>
        
        <div style="background:#2d3748;color:#e2e8f0;padding:12px;border-radius:8px;font-family:monospace;font-size:12px;text-align:left;line-height:1.6">
            <div><strong>WASENDER HTTP STATUS:</strong> ${httpStatus}</div>
            <div><strong>WASENDER RESPONSE:</strong> ${respBody ? JSON.stringify(respBody) : errMsg}</div>
            <div><strong>SESSION ID:</strong> ${sessionId || 'N/A'}</div>
        </div>

        <div style="margin-top:16px;display:flex;gap:10px;justify-content:center">
            <button class="btn btn-primary btn-sm" onclick="switchMessagingTab('whatsapp')">
                <i class="bi bi-arrow-clockwise"></i> Try Again
            </button>
        </div>
    </div>`;
}

async function triggerWAConnect() {
    const input = document.getElementById('wasenderPatInput');
    const token = input ? input.value.trim() : '';

    const container = document.getElementById('waConnectionContent');
    if (container) {
        container.style.display = 'block';
        container.innerHTML = `
        <div style="text-align:center;padding:32px">
            <div class="spinner-border text-success" role="status" style="width:40px;height:40px;border-width:3px"></div>
            <p id="waConnectStatusText" style="margin-top:16px;font-size:14.5px;font-weight:600;color:var(--text-color)">Authenticating WASender API Access Token...</p>
        </div>`;
    }

    const statusEl = document.getElementById('waConnectStatusText');

    try {
        if (statusEl) statusEl.textContent = 'Authenticating WASender API Access Token...';
        const res = await API.whatsapp.connect(token ? { token } : {});

        if (res && res.error) {
            if (container) container.innerHTML = renderWADiagnosticErrorView('WASender Authentication Error', res, res.sessionId);
            return;
        }

        if (res && res.connected) {
            Components.showNotification('🟢 WASender WhatsApp Connected!', 'success');
            const tabContainer = document.getElementById('messagingTabContainer');
            if (tabContainer) tabContainer.innerHTML = await renderWhatsAppTab();
            return;
        }

        if (res && res.qr) {
            if (container) container.innerHTML = renderWAQRWaitingView(res.sessionId);
            const imgWrap = document.getElementById('waQrImageWrap');
            if (imgWrap) {
                imgWrap.innerHTML = `<img src="${res.qr}" alt="WhatsApp QR Code" style="width:240px;height:240px;display:block;margin:0 auto">`;
            }
            _startWhatsAppStatusPolling();
            return;
        }

        if (statusEl) statusEl.textContent = 'Fetching QR code...';
        await _fetchAndShowQR(res.sessionId, container);
    } catch (e) {
        if (container) container.innerHTML = renderWADiagnosticErrorView('WASender Connection Error', e);
    }
}

async function _fetchAndShowQR(sessionId, container) {
    if (!sessionId || String(sessionId) === 'null' || String(sessionId) === 'undefined' || String(sessionId) === 'N/A') {
        try {
            const connRes = await API.whatsapp.connect({});
            if (connRes && (connRes.connected || connRes.status === 'connected')) {
                const tabContainer = document.getElementById('messagingTabContainer');
                if (tabContainer) tabContainer.innerHTML = await renderWhatsAppTab();
                return;
            } else if (connRes && connRes.qr) {
                if (container) container.innerHTML = renderWAQRWaitingView(connRes.sessionId);
                _renderQRImage(connRes.qr);
                _startWhatsAppStatusPolling();
                return;
            } else if (connRes && connRes.sessionId) {
                sessionId = connRes.sessionId;
            }
        } catch (_) {}
    }

    if (!sessionId || String(sessionId) === 'N/A') {
        if (container) container.style.display = 'none';
        return;
    }

    if (container) container.innerHTML = renderWAQRWaitingView(sessionId);

    await new Promise(r => setTimeout(r, 600));

    try {
        const qrRes = await API.whatsapp.getQR();

        if (qrRes && qrRes.qr) {
            _renderQRImage(qrRes.qr);
            _startWhatsAppStatusPolling();
        } else {
            const wrap = document.getElementById('waQrImageWrap');
            if (wrap) wrap.innerHTML = renderWADiagnosticErrorView('QR Code Generation Error', qrRes, sessionId);
        }
    } catch (e) {
        const wrap = document.getElementById('waQrImageWrap');
        if (wrap) wrap.innerHTML = renderWADiagnosticErrorView('QR Code Generation Error', e, sessionId);
    }
}

function _renderQRImage(qrDataUrl) {
    const wrap = document.getElementById('waQrImageWrap');
    if (!wrap) return;
    wrap.innerHTML = `<img src="${qrDataUrl}" alt="WASender WhatsApp QR Code — Scan with WhatsApp" style="width:240px;height:240px;display:block;margin:0 auto;border-radius:8px">`;
}

async function triggerWARefreshQR(sessionId) {
    const wrap = document.getElementById('waQrImageWrap');
    if (wrap) wrap.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;width:240px;height:240px;margin:0 auto"><div class="spinner-border text-success" role="status" style="width:32px;height:32px;border-width:3px"></div></div>`;
    try {
        const qrRes = await API.whatsapp.getQR();
        if (qrRes && qrRes.qr) {
            _renderQRImage(qrRes.qr);
        } else {
            if (wrap) wrap.innerHTML = renderWADiagnosticErrorView('QR Refresh Error', qrRes, sessionId);
        }
    } catch (e) {
        if (wrap) wrap.innerHTML = renderWADiagnosticErrorView('QR Refresh Error', e, sessionId);
    }
}

async function triggerWADisconnect() {
    if (!confirm('Are you sure you want to disconnect your WhatsApp account from SchoolSync?')) return;
    try {
        await API.whatsapp.disconnect();
        _stopWhatsAppStatusPolling();
        Components.showNotification('WhatsApp disconnected successfully.', 'info');
        const tabContainer = document.getElementById('messagingTabContainer');
        if (tabContainer) tabContainer.innerHTML = await renderWhatsAppTab();
    } catch (e) {
        Components.showNotification('Failed to disconnect: ' + e.message, 'danger');
    }
}

function formatStatusLabel(status) {
    const s = String(status || '').toLowerCase();
    if (s === '1' || s === 'sent') return { label: 'Sent', badgeClass: 'badge-info', icon: 'bi-check' };
    if (s === '2' || s === 'delivered') return { label: 'Delivered', badgeClass: 'badge-success', icon: 'bi-check-all' };
    if (s === '3' || s === 'read') return { label: 'Read', badgeClass: 'badge-success', icon: 'bi-check-all' };
    if (s === 'in_progress' || s === '0' || s === 'pending') return { label: 'Sending...', badgeClass: 'badge-warning', icon: 'bi-hourglass-split' };
    return { label: 'Failed', badgeClass: 'badge-danger', icon: 'bi-x-circle-fill' };
}

function showSendWATestModal() {
    const body = `
        <p style="font-size:13px;color:var(--text-muted);margin-bottom:16px">
            Enter your mobile number (with country code) to send a real test message and track provider delivery status.
        </p>
        ${Components.formField('Recipient Mobile Number', '<input class="form-input-custom" id="waTestPhone" placeholder="e.g. +91 9876543210" value="+91 ">')}
        <div id="waTestResultContainer" style="margin-top:16px;display:none"></div>
    `;

    Components.showModal('Send WASender Test Message', body, [
        { label: 'Cancel', class: 'btn-outline', onClick: () => Components.hideModal() },
        {
            label: 'Send Test Message',
            class: 'btn-primary',
            id: 'waTestSubmitBtn',
            onClick: async () => {
                const phoneInput = document.getElementById('waTestPhone');
                const resultWrap = document.getElementById('waTestResultContainer');
                const submitBtn  = document.getElementById('waTestSubmitBtn');
                const phone      = phoneInput ? phoneInput.value.trim() : '';

                if (!phone || phone.length < 5) {
                    Components.showNotification('Please enter a valid phone number.', 'danger');
                    return;
                }

                if (submitBtn) submitBtn.disabled = true;
                if (resultWrap) {
                    resultWrap.style.display = 'block';
                    resultWrap.innerHTML = `
                    <div style="background:var(--bg-hover,#f8fafc);border:1px solid var(--border-color);border-radius:10px;padding:16px;text-align:center">
                        <div class="spinner-border text-success" role="status" style="width:28px;height:28px;border-width:3px"></div>
                        <div style="margin-top:10px;font-size:13.5px;font-weight:600">Dispatching &amp; Tracking Delivery Status…</div>
                        <div style="font-size:12px;color:var(--text-muted);margin-top:4px">Polling GET /api/messages/{msgId}/info</div>
                    </div>`;
                }

                try {
                    const res = await API.whatsapp.sendTest({ recipientPhone: phone });
                    if (submitBtn) submitBtn.disabled = false;

                    if (res && res.success) {
                        const statusMeta = formatStatusLabel(res.status);
                        const isConfirmed = res.deliveryConfirmed || ['sent', 'delivered', 'read'].includes(res.status);

                        if (resultWrap) {
                            resultWrap.innerHTML = `
                            <div style="background:${isConfirmed ? '#f0fdf4' : '#fff1f2'};border:1px solid ${isConfirmed ? '#bbf7d0' : '#fecdd3'};border-radius:10px;padding:16px">
                                <div style="font-weight:700;font-size:15px;color:${isConfirmed ? '#15803d' : '#be123c'};margin-bottom:8px;display:flex;align-items:center;gap:8px">
                                    <i class="bi ${isConfirmed ? 'bi-check-circle-fill' : 'bi-x-circle-fill'}"></i>
                                    ${isConfirmed ? 'REAL MESSAGE DELIVERY: CONFIRMED' : 'Delivery In Progress / Failed'}
                                </div>
                                <div style="font-size:12.5px;color:var(--text-color);line-height:1.6">
                                    <div><strong>Provider Message ID:</strong> <code style="font-family:monospace">${res.messageId || 'N/A'}</code></div>
                                    <div><strong>Recipient JID:</strong> ${res.diagnostics ? res.diagnostics.recipientJid : phone}</div>
                                    <div><strong>Status:</strong> <span class="badge ${statusMeta.badgeClass}">${statusMeta.label}</span></div>
                                </div>
                            </div>`;
                        }

                        if (isConfirmed) {
                            Components.showNotification(`🟢 REAL MESSAGE DELIVERY: CONFIRMED (Status: ${statusMeta.label}, Msg ID: ${res.messageId})`, 'success');
                        } else {
                            Components.showNotification(`🟡 Status: ${statusMeta.label} (Msg ID: ${res.messageId})`, 'warning');
                        }
                    } else {
                        if (resultWrap) {
                            resultWrap.innerHTML = `
                            <div style="background:#fff1f2;border:1px solid #fecdd3;border-radius:10px;padding:16px;color:#be123c;font-size:13px">
                                <strong>WASender Error:</strong> ${res ? (res.error || 'Dispatch failed') : 'Unknown error'}
                            </div>`;
                        }
                        Components.showNotification('WASender Error: ' + (res ? res.error : 'Dispatch failed'), 'danger');
                    }
                } catch (e) {
                    if (submitBtn) submitBtn.disabled = false;
                    if (resultWrap) {
                        resultWrap.innerHTML = `
                        <div style="background:#fff1f2;border:1px solid #fecdd3;border-radius:10px;padding:16px;color:#be123c;font-size:13px">
                            <strong>Error:</strong> ${e.error || e.message}
                        </div>`;
                    }
                    Components.showNotification('Error: ' + (e.error || e.message), 'danger');
                }
            }
        }
    ]);
}
