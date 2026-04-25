/**
 * ============================================
 * SETTINGS.JS - Settings & Profile Page
 * School profile, account, notification prefs
 * ============================================
 */

registerPage('settings', function () {
    return renderSettingsPage();
});

function renderSettingsPage() {
    return `
    <!-- Settings Tabs -->
    <div class="tabs">
        <div class="tab-item active" onclick="switchSettingsTab(this, 'profile')">Profile</div>
        <div class="tab-item" onclick="switchSettingsTab(this, 'account')">Account</div>
        <div class="tab-item" onclick="switchSettingsTab(this, 'notifications')">Notifications</div>
        ${currentRole === 'superadmin' || currentRole === 'schooladmin' ? `<div class="tab-item" onclick="switchSettingsTab(this, 'school')">School</div>` : ''}
        ${currentRole === 'superadmin' ? `<div class="tab-item" onclick="switchSettingsTab(this, 'system')">System</div>` : ''}
    </div>

    <div id="settingsContent">
        ${renderProfileSettings()}
    </div>`;
}

function switchSettingsTab(el, tab) {
    document.querySelectorAll('.tab-item').forEach(t => t.classList.remove('active'));
    el.classList.add('active');

    const content = document.getElementById('settingsContent');
    content.classList.remove('fade-in');
    void content.offsetWidth;
    content.classList.add('fade-in');

    switch (tab) {
        case 'profile':       content.innerHTML = renderProfileSettings(); break;
        case 'account':       content.innerHTML = renderAccountSettings(); break;
        case 'notifications': content.innerHTML = renderNotificationSettings(); break;
        case 'school':        content.innerHTML = renderSchoolSettings(); break;
        case 'system':        content.innerHTML = renderSystemSettings(); break;
    }
}

function renderProfileSettings() {
    const user = currentUser;
    const roleLabels = { superadmin: 'Super Admin', schooladmin: 'School Admin', teacher: 'Teacher', student: 'Student' };

    return `
    <div class="content-card" style="margin-bottom:24px">
        <div class="card-body" style="padding:24px">
            <div style="display:flex;align-items:center;gap:20px;margin-bottom:24px">
                <div class="profile-avatar" style="width:80px;height:80px;font-size:32px">${user.avatar || user.name?.charAt(0) || '?'}</div>
                <div>
                    <h2 style="font-size:20px;font-weight:700">${user.name}</h2>
                    <span class="role-badge">${roleLabels[currentRole]}</span>
                    <p style="font-size:13px;color:var(--text-muted);margin-top:4px">${user.email || ''}</p>
                </div>
            </div>

            <div class="settings-section">
                <h3>Personal Information</h3>
                <p class="section-desc">Update your personal details</p>

                <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
                    ${Components.formField('Full Name', `<input class="form-input-custom" id="profName" value="${user.name || ''}">`)}
                    ${Components.formField('Email', `<input class="form-input-custom" id="profEmail" type="email" value="${user.email || ''}">`)}
                    ${Components.formField('Phone', `<input class="form-input-custom" id="profPhone" value="${user.phone || ''}">`)}
                    ${Components.formField('City', `<input class="form-input-custom" id="profCity" value="${user.city || ''}">`)}
                </div>

                <div style="margin-top:20px;display:flex;gap:8px;justify-content:flex-end">
                    <button class="btn btn-outline" onclick="navigateTo('settings')">Cancel</button>
                    <button class="btn btn-primary" onclick="saveProfileSettings()"><i class="bi bi-check"></i> Save Changes</button>
                </div>
            </div>
        </div>
    </div>`;
}

async function saveProfileSettings() {
    const name  = document.getElementById('profName')?.value.trim();
    const email = document.getElementById('profEmail')?.value.trim();

    if (!name) {
        document.getElementById('profName').style.borderColor = 'var(--danger)';
        return;
    }

    const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');

    // Update Supabase users table if connected
    if (typeof DB !== 'undefined' && DB_READY && supabase) {
        const { error } = await supabase
            .from('users')
            .update({ name, email: email || null })
            .eq('user_id', user.userId);
        if (error) console.error('[Settings] Profile update error:', error);
    }

    // Update local session
    user.name  = name;
    user.email = email;
    localStorage.setItem('schoolsync_user', JSON.stringify(user));

    if (typeof updateUserInfo === 'function') updateUserInfo();
    Components.showNotification('Profile updated successfully!', 'success');
}

function renderAccountSettings() {
    return `
    <div class="content-card" style="margin-bottom:24px">
        <div class="card-body" style="padding:24px">
            <div class="settings-section">
                <h3>Change Password</h3>
                <p class="section-desc">Update your password to keep your account secure</p>

                <div style="max-width:400px">
                    ${Components.formField('Current Password', '<input class="form-input-custom" id="currentPassword" type="password" placeholder="Enter current password">')}
                    ${Components.formField('New Password', '<input class="form-input-custom" id="newPassword" type="password" placeholder="Min 6 characters">')}
                    ${Components.formField('Confirm Password', '<input class="form-input-custom" id="confirmPassword" type="password" placeholder="Repeat new password">')}
                </div>

                <button class="btn btn-primary" onclick="changeMyPassword()" style="margin-top:12px">
                    <i class="bi bi-lock"></i> Update Password
                </button>
            </div>
        </div>
    </div>

    <div class="content-card">
        <div class="card-body" style="padding:24px">
            <div class="settings-section" style="margin-bottom:0">
                <h3 style="color:var(--danger)">Danger Zone</h3>
                <p class="section-desc">Irreversible actions</p>
                <div style="display:flex;gap:12px">
                    <button class="btn btn-outline" style="border-color:var(--danger);color:var(--danger)" onclick="handleLogout()">
                        <i class="bi bi-box-arrow-right"></i> Logout
                    </button>
                </div>
            </div>
        </div>
    </div>`;
}

async function changeMyPassword() {
    const current = document.getElementById('currentPassword')?.value;
    const newPass  = document.getElementById('newPassword')?.value;
    const confirm  = document.getElementById('confirmPassword')?.value;

    // Reset borders
    ['currentPassword','newPassword','confirmPassword'].forEach(id => {
        document.getElementById(id).style.borderColor = '';
    });

    if (!current) { document.getElementById('currentPassword').style.borderColor = 'var(--danger)'; return; }
    if (!newPass || newPass.length < 6) { document.getElementById('newPassword').style.borderColor = 'var(--danger)'; return; }
    if (newPass !== confirm) { document.getElementById('confirmPassword').style.borderColor = 'var(--danger)'; return; }

    const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');

    // Verify current password
    const verified = await AuthStore.loginAsync(user.userId, current, user.role);
    if (!verified || verified.blocked) {
        document.getElementById('currentPassword').style.borderColor = 'var(--danger)';
        Components.showNotification('Current password is incorrect.', 'error');
        return;
    }

    // Update password
    const ok = await AuthStore.resetPassword(user.role, user.userId, newPass);
    if (ok) {
        document.getElementById('currentPassword').value = '';
        document.getElementById('newPassword').value     = '';
        document.getElementById('confirmPassword').value = '';
        Components.showNotification('Password changed successfully!', 'success');
    } else {
        Components.showNotification('Failed to update password. Please try again.', 'error');
    }
}

function renderNotificationSettings() {
    const savedPrefs = JSON.parse(localStorage.getItem('schoolsync_notif_prefs') || 'null');
    const defaults = [
        { key: 'email',        title: 'Email Notifications',    desc: 'Receive email for important updates',          active: true  },
        { key: 'sms',          title: 'SMS Notifications',       desc: 'Get SMS alerts for urgent matters',            active: false },
        { key: 'push',         title: 'Push Notifications',      desc: 'Browser push notifications',                  active: true  },
        { key: 'feeReminder',  title: 'Fee Reminders',           desc: 'Automatic fee payment reminders',             active: true  },
        { key: 'attendance',   title: 'Attendance Alerts',       desc: 'Alerts when attendance drops below 75%',       active: true  },
        { key: 'exam',         title: 'Exam Notifications',      desc: 'Exam schedule and result notifications',       active: true  },
        { key: 'announcement', title: 'Announcement Alerts',     desc: 'New announcements and circular notifications', active: true  },
        { key: 'marketing',    title: 'Marketing Emails',        desc: 'Updates about new features and offers',        active: false },
    ];

    // Merge saved state into defaults
    const prefs = defaults.map(d => {
        const saved = savedPrefs?.find(p => p.key === d.key);
        return saved ? { ...d, active: saved.active } : d;
    });

    return `
    <div class="content-card">
        <div class="card-body" style="padding:24px">
            <div class="settings-section" style="margin-bottom:0">
                <h3>Notification Preferences</h3>
                <p class="section-desc">Control how you receive notifications</p>

                ${prefs.map(p => `
                <div class="settings-row">
                    <div class="settings-label">
                        <h4>${p.title}</h4>
                        <p>${p.desc}</p>
                    </div>
                    <div class="settings-control">
                        <button class="toggle-switch ${p.active ? 'active' : ''}"
                                data-notif-key="${p.key}"
                                onclick="this.classList.toggle('active')"></button>
                    </div>
                </div>`).join('')}

                <div style="margin-top:20px;display:flex;gap:8px;justify-content:flex-end">
                    <button class="btn btn-primary" onclick="saveNotificationPrefs()"><i class="bi bi-check"></i> Save Preferences</button>
                </div>
            </div>
        </div>
    </div>`;
}

function saveNotificationPrefs() {
    const toggles = document.querySelectorAll('[data-notif-key]');
    const prefs = [];
    toggles.forEach(btn => {
        prefs.push({ key: btn.dataset.notifKey, active: btn.classList.contains('active') });
    });
    localStorage.setItem('schoolsync_notif_prefs', JSON.stringify(prefs));
    Components.showNotification('Notification preferences saved!', 'success');
}

function renderSchoolSettings() {
    const school = Components.getCurrentSchool();
    if (!school) return '<div style="padding:40px;text-align:center;color:var(--text-muted)">School information not available for this account.</div>';

    return `
    <div class="content-card" style="margin-bottom:24px">
        <div class="card-body" style="padding:24px">
            <div class="settings-section">
                <h3>School Profile</h3>
                <p class="section-desc">Manage your school\'s official information and branding</p>

                <div style="margin-bottom:24px">
                    ${Components.imageUploadField('School Logo', 'schoolProfileLogo', school.logo)}
                </div>

                <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
                    ${Components.formField('School Name', `<input class="form-input-custom" id="schoolProfName" value="${school.name}">`)}
                    ${Components.formField('School Code', `<input class="form-input-custom" id="schoolProfCode" value="${school.code}" readonly style="background:var(--bg-hover)">`)}
                    ${Components.formField('City', `<input class="form-input-custom" id="schoolProfCity" value="${school.city}">`)}
                    ${Components.formField('Plan', `<input class="form-input-custom" value="${school.plan}" readonly style="background:var(--bg-hover)">`)}
                </div>

                <div style="margin-top:20px;display:flex;gap:8px;justify-content:flex-end">
                    <button class="btn btn-outline" onclick="navigateTo('settings')">Cancel</button>
                    <button class="btn btn-primary" onclick="saveSchoolProfile()"><i class="bi bi-check"></i> Save Changes</button>
                </div>
            </div>
        </div>
    </div>`;
}

async function saveSchoolProfile() {
    const school = Components.getCurrentSchool();
    if (!school) return;

    const name = document.getElementById('schoolProfName').value.trim();
    const city = document.getElementById('schoolProfCity').value.trim();
    const logo = document.getElementById('schoolProfileLogoData')?.value || '';

    if (!name || !city) { alert('Please fill in all required fields.'); return; }

    await DB.schools.update(school.id, { name, city, logo });

    if (typeof updateUserInfo === 'function') updateUserInfo();
    if (typeof buildSidebar === 'function') buildSidebar();

    Components.showNotification('School profile updated successfully!', 'success');

    const content = document.getElementById('settingsContent');
    if (content) content.innerHTML = renderSchoolSettings();
}

function renderSystemSettings() {
    return `
    <div class="content-card" style="margin-bottom:24px">
        <div class="card-body" style="padding:24px">
            <div class="settings-section">
                <h3>System Configuration</h3>
                <p class="section-desc">Platform-wide settings (Super Admin only)</p>

                <div class="settings-row">
                    <div class="settings-label"><h4>Maintenance Mode</h4><p>Temporarily disable access for all users</p></div>
                    <div class="settings-control"><button class="toggle-switch" onclick="this.classList.toggle('active')"></button></div>
                </div>
                <div class="settings-row">
                    <div class="settings-label"><h4>Allow New Registrations</h4><p>Enable or disable new school registrations</p></div>
                    <div class="settings-control"><button class="toggle-switch active" onclick="this.classList.toggle('active')"></button></div>
                </div>
                <div class="settings-row">
                    <div class="settings-label"><h4>Auto Backup</h4><p>Enable automatic daily database backups</p></div>
                    <div class="settings-control"><button class="toggle-switch active" onclick="this.classList.toggle('active')"></button></div>
                </div>

                <div style="margin-top:20px;display:flex;gap:8px;justify-content:flex-end">
                    <button class="btn btn-primary" onclick="Components.showNotification('System settings saved!','success')">
                        <i class="bi bi-check"></i> Save Settings
                    </button>
                </div>
            </div>
        </div>
    </div>

    <div class="content-card">
        <div class="card-body" style="padding:24px">
            <div class="settings-section" style="margin-bottom:0">
                <h3>Data Management</h3>
                <p class="section-desc">Export and manage platform data</p>
                <div style="display:flex;gap:12px;flex-wrap:wrap">
                    <button class="btn btn-outline" onclick="exportAllData()"><i class="bi bi-download"></i> Export All Data</button>
                    <button class="btn btn-danger" onclick="clearLocalCache()"><i class="bi bi-trash"></i> Clear Local Cache</button>
                </div>
            </div>
        </div>
    </div>`;
}

function exportAllData() {
    const data = {
        schools:  MockData.schools,
        students: MockData.students,
        teachers: MockData.teachers,
        fees:     MockData.fees,
        marks:    MockData.marks,
        exported: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `schoolsync_export_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    Components.showNotification('Data exported successfully!', 'success');
}

function clearLocalCache() {
    if (!confirm('This will clear all locally cached data. You will be logged out. Continue?')) return;
    localStorage.removeItem('schoolsync_mock_data');
    localStorage.removeItem('schoolsync_notif_prefs');
    Components.showNotification('Cache cleared. Logging out...', 'info');
    setTimeout(() => { if (typeof handleLogout === 'function') handleLogout(); }, 1500);
}
