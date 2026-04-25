/**
 * ============================================
 * SUPPORT.JS - Help & Support Page
 * FAQ, contact form, ticket system
 * ============================================
 */

registerPage('support', function () {
    return renderSupportPage();
});

function renderSupportPage() {
    const faqs = [
        { q: 'How do I add a new student?', a: 'Navigate to Students from the sidebar menu, then click the "Add Student" button. Fill in all the required details and click Save.' },
        { q: 'How can I export attendance reports?', a: 'Go to the Reports page, select the "Attendance" tab, set your desired date range and class filters, then click the Export button to download as PDF or Excel.' },
        { q: 'How do I change my password?', a: 'Go to Settings → Account tab → Change Password section. Enter your current password and the new password, then click Update Password.' },
        { q: 'What happens when a school is blocked?', a: 'When a school is blocked by the Super Admin, all users of that school will be unable to access the system until the school is reactivated.' },
        { q: 'How to mark daily attendance?', a: 'Teachers can go to the Attendance page, select the class and date, then toggle each student as Present or Absent. Click Save Attendance when done.' },
        { q: 'How do I generate fee receipts?', a: 'Go to Fees page, find the student record, and click the Receipt icon. You can view, print, or download the receipt as PDF.' },
        { q: 'Can I access the system on mobile?', a: 'Yes! SchoolSync is fully responsive and works on all devices including smartphones and tablets.' },
        { q: 'How do I send announcements?', a: 'School Admins can go to the Announcements section, click "New Announcement", fill in the title, message, and priority, then click Publish.' },
    ];

    const tickets = [
        { id: 'TKT-001', subject: 'Unable to upload marks', status: 'open', date: '2026-02-20', priority: 'high' },
        { id: 'TKT-002', subject: 'Fee receipt download not working', status: 'in-progress', date: '2026-02-18', priority: 'medium' },
        { id: 'TKT-003', subject: 'Need additional class sections', status: 'resolved', date: '2026-02-15', priority: 'low' },
    ];

    return `
    <div class="grid-2" style="margin-bottom:24px">
        <!-- Contact & New Ticket -->
        <div class="content-card">
            <div class="card-header"><h3><i class="bi bi-headset"></i>&nbsp; Contact Support</h3></div>
            <div class="card-body">
                ${Components.formField('Subject', '<input class="form-input-custom" placeholder="Brief description of your issue">')}
                ${Components.formField('Category', `<select class="form-input-custom">
                    <option>General Inquiry</option>
                    <option>Technical Issue</option>
                    <option>Billing</option>
                    <option>Feature Request</option>
                    <option>Bug Report</option>
                </select>`)}
                ${Components.formField('Priority', `<select class="form-input-custom">
                    <option>Low</option>
                    <option selected>Medium</option>
                    <option>High</option>
                </select>`)}
                ${Components.formField('Description', '<textarea class="form-input-custom" rows="4" placeholder="Describe your issue in detail..."></textarea>')}
                ${Components.formField('Attachment', '<input class="form-input-custom" type="file">')}

                <button class="btn btn-primary" style="width:100%" onclick="submitTicket()">
                    <i class="bi bi-send"></i> Submit Ticket
                </button>
            </div>
        </div>

        <!-- Quick Help Cards -->
        <div style="display:flex;flex-direction:column;gap:20px">
            <div class="content-card">
                <div class="card-body" style="padding:24px;text-align:center">
                    <div style="width:56px;height:56px;border-radius:12px;background:var(--primary-light);display:inline-flex;align-items:center;justify-content:center;margin-bottom:12px">
                        <i class="bi bi-book" style="font-size:24px;color:var(--primary)"></i>
                    </div>
                    <h3 style="font-size:16px;font-weight:700;margin-bottom:4px">Documentation</h3>
                    <p style="font-size:13px;color:var(--text-muted);margin-bottom:16px">Browse our comprehensive guides and tutorials</p>
                    <button class="btn btn-outline" onclick="alert('Opening documentation...')"><i class="bi bi-arrow-right"></i> View Docs</button>
                </div>
            </div>

            <div class="content-card">
                <div class="card-body" style="padding:24px;text-align:center">
                    <div style="width:56px;height:56px;border-radius:12px;background:var(--success-light);display:inline-flex;align-items:center;justify-content:center;margin-bottom:12px">
                        <i class="bi bi-chat-dots" style="font-size:24px;color:var(--success)"></i>
                    </div>
                    <h3 style="font-size:16px;font-weight:700;margin-bottom:4px">Live Chat</h3>
                    <p style="font-size:13px;color:var(--text-muted);margin-bottom:16px">Chat with our support team in real-time</p>
                    <button class="btn btn-outline" onclick="alert('Starting live chat...')"><i class="bi bi-chat-dots"></i> Start Chat</button>
                </div>
            </div>

            <div class="content-card">
                <div class="card-body" style="padding:24px;text-align:center">
                    <div style="width:56px;height:56px;border-radius:12px;background:var(--warning-light);display:inline-flex;align-items:center;justify-content:center;margin-bottom:12px">
                        <i class="bi bi-telephone" style="font-size:24px;color:var(--warning)"></i>
                    </div>
                    <h3 style="font-size:16px;font-weight:700;margin-bottom:4px">Call Us</h3>
                    <p style="font-size:13px;color:var(--text-muted);margin-bottom:4px">+91 1800-xxx-xxxx</p>
                    <p style="font-size:12px;color:var(--text-muted)">Mon-Sat, 9AM - 6PM IST</p>
                </div>
            </div>
        </div>
    </div>

    <!-- Support Tickets -->
    <div class="content-card" style="margin-bottom:24px">
        <div class="card-header">
            <h3>My Support Tickets</h3>
            <span class="badge badge-primary">${tickets.length} tickets</span>
        </div>
        <div class="card-body" style="padding:0">
            <div class="table-wrapper">
                <table class="data-table">
                    <thead><tr><th>Ticket ID</th><th>Subject</th><th>Priority</th><th>Status</th><th>Date</th><th>Action</th></tr></thead>
                    <tbody>
                        ${tickets.map(t => `
                        <tr>
                            <td><strong>${t.id}</strong></td>
                            <td>${t.subject}</td>
                            <td>${Components.badge(t.priority.charAt(0).toUpperCase() + t.priority.slice(1), t.priority === 'high' ? 'danger' : t.priority === 'medium' ? 'warning' : 'info')}</td>
                            <td>${Components.badge(
        t.status === 'open' ? 'Open' : t.status === 'in-progress' ? 'In Progress' : 'Resolved',
        t.status === 'open' ? 'warning' : t.status === 'in-progress' ? 'primary' : 'success'
    )}</td>
                            <td>${t.date}</td>
                            <td><button class="btn btn-sm btn-outline" onclick="viewTicket('${t.id}')"><i class="bi bi-eye"></i> View</button></td>
                        </tr>`).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    </div>

    <!-- FAQ Section -->
    <div class="content-card">
        <div class="card-header"><h3><i class="bi bi-question-circle"></i>&nbsp; Frequently Asked Questions</h3></div>
        <div class="card-body">
            ${faqs.map((faq, i) => `
            <div class="faq-item" onclick="toggleFaq(this)">
                <div class="faq-question">
                    <span>${faq.q}</span>
                    <i class="bi bi-chevron-down"></i>
                </div>
                <div class="faq-answer">${faq.a}</div>
            </div>`).join('')}
        </div>
    </div>`;
}

function toggleFaq(item) {
    const wasOpen = item.classList.contains('open');
    // Close all
    document.querySelectorAll('.faq-item').forEach(f => f.classList.remove('open'));
    // Toggle current
    if (!wasOpen) item.classList.add('open');
}

function submitTicket() {
    Components.showModal('Ticket Submitted', `
        <div style="text-align:center;padding:20px 0">
            <div style="width:64px;height:64px;border-radius:50%;background:linear-gradient(135deg,#10B981,#34D399);display:inline-flex;align-items:center;justify-content:center;font-size:28px;color:white;margin-bottom:16px">
                <i class="bi bi-check-lg"></i>
            </div>
            <h3 style="font-size:18px;margin-bottom:4px">Ticket Submitted!</h3>
            <p style="color:var(--text-muted);font-size:14px">Your ticket has been submitted successfully. Our support team will respond within 24 hours.</p>
            <p style="font-size:13px;margin-top:12px">Ticket ID: <strong>TKT-004</strong></p>
        </div>
    `, '<button class="btn btn-primary" onclick="closeModal()">Done</button>');
}

function viewTicket(id) {
    Components.showModal(`Ticket ${id}`, `
        <div style="margin-bottom:16px">
            <div style="display:flex;justify-content:space-between;margin-bottom:12px">
                <strong>${id}</strong>
                ${Components.badge('In Progress', 'primary')}
            </div>
            <h4 style="font-size:15px;margin-bottom:8px">Unable to upload marks</h4>
            <p style="font-size:13px;color:var(--text-secondary);line-height:1.6">
                When trying to upload marks for Class 10-A Mathematics exam, the system shows an error message.
                The issue started on Feb 20 and persists across different browsers.
            </p>
        </div>

        <div style="border-top:1px solid var(--border-color);padding-top:16px">
            <h4 style="font-size:14px;margin-bottom:12px">Activity</h4>
            <div class="activity-list">
                <li class="activity-item" style="list-style:none">
                    <div class="activity-icon" style="background:var(--primary-light);color:var(--primary)"><i class="bi bi-send"></i></div>
                    <div class="activity-content"><h4>Ticket Created</h4><p>You submitted this ticket</p></div>
                    <span class="activity-time">Feb 20</span>
                </li>
                <li class="activity-item" style="list-style:none">
                    <div class="activity-icon" style="background:var(--info-light);color:var(--info)"><i class="bi bi-person"></i></div>
                    <div class="activity-content"><h4>Assigned to Support</h4><p>Ticket assigned to technical support team</p></div>
                    <span class="activity-time">Feb 20</span>
                </li>
                <li class="activity-item" style="list-style:none">
                    <div class="activity-icon" style="background:var(--warning-light);color:var(--warning)"><i class="bi bi-chat"></i></div>
                    <div class="activity-content"><h4>Support Response</h4><p>We're investigating the issue. Please clear your browser cache and try again.</p></div>
                    <span class="activity-time">Feb 21</span>
                </li>
            </div>
        </div>
    `, '<button class="btn btn-outline" onclick="closeModal()">Close</button><button class="btn btn-primary" onclick="closeModal()"><i class="bi bi-chat"></i> Reply</button>');
}
