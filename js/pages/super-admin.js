/**
 * ============================================
 * SUPER-ADMIN.JS - Super Admin Dashboard
 * Platform overview, school management, plans
 * ============================================
 */

registerPage('superadmin-dashboard', function (tab) {
    if (tab === 'schools') return renderSchoolManagement();
    if (tab === 'plans') return renderSubscriptionPlans();
    if (tab === 'analytics') return renderGlobalAnalytics();
    if (tab === 'accounts') return renderUserAccountsPage();
    return renderSuperAdminDashboard();
});

let _cachedSchools = [];

async function renderSuperAdminDashboard() {
    // Fetch schools from API
    try {
        const res = await API.schools.getAll();
        _cachedSchools = (res && res.data) ? res.data : [];
    } catch(e) {
        console.error('[SuperAdmin] Schools load error:', e);
        _cachedSchools = [];
    }
    const schools = _cachedSchools;
    const totalStudents = schools.reduce((sum, s) => sum + (Number(s.students) || 0), 0);
    const totalTeachers = schools.reduce((sum, s) => sum + (Number(s.teachers) || 0), 0);
    const totalRevenue  = schools.reduce((sum, s) => sum + (Number(s.revenue)  || 0), 0);
    const activeSchools = schools.filter(s => s.status === 'active').length;

    const html = `
    <!-- Stats -->
    <div class="stats-grid">
        ${Components.statCard({ title: 'Total Schools', value: schools.length, change: '+2 this month', changeDir: 'up', icon: 'building', iconBg: 'var(--primary-light)', iconColor: 'var(--primary)', accentColor: 'var(--primary)' })}
        ${Components.statCard({ title: 'Total Students', value: formatNumber(totalStudents), change: '+12%', changeDir: 'up', icon: 'people-fill', iconBg: 'var(--success-light)', iconColor: 'var(--success)', accentColor: 'var(--success)' })}
        ${Components.statCard({ title: 'Total Teachers', value: formatNumber(totalTeachers), change: '+5%', changeDir: 'up', icon: 'person-workspace', iconBg: 'var(--info-light)', iconColor: 'var(--info)', accentColor: 'var(--info)' })}
        ${Components.statCard({ title: 'Total Revenue', value: formatCurrency(totalRevenue), change: '+18%', changeDir: 'up', icon: 'currency-rupee', iconBg: 'var(--warning-light)', iconColor: 'var(--warning)', accentColor: 'var(--warning)' })}
    </div>

    <!-- Charts Row -->
    <div class="grid-2" style="margin-bottom:24px">
        <!-- Revenue Chart -->
        <div class="content-card">
            <div class="card-header">
                <h3>Revenue Trend</h3>
                <span class="badge badge-success"><span class="badge-dot"></span> +18% Growth</span>
            </div>
            <div class="card-body">
                <div class="chart-container">
                    <canvas id="revenueChart"></canvas>
                </div>
            </div>
        </div>

        <!-- Students Growth Chart -->
        <div class="content-card">
            <div class="card-header">
                <h3>Student Growth</h3>
                <span class="badge badge-info"><span class="badge-dot"></span> +12% Growth</span>
            </div>
            <div class="card-body">
                <div class="chart-container">
                    <canvas id="studentsGrowthChart"></canvas>
                </div>
            </div>
        </div>
    </div>

    <!-- Schools Table -->
    <div class="content-card" style="margin-bottom:24px">
        <div class="card-header">
            <h3>Registered Schools</h3>
            <button class="btn btn-primary btn-sm" onclick="showAddSchoolModal()">
                <i class="bi bi-plus-lg"></i> Add School
            </button>
        </div>
        <div class="card-body" style="padding:0">
            <div class="table-wrapper">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>School</th>
                            <th>City</th>
                            <th>Students</th>
                            <th>Teachers</th>
                            <th>Plan</th>
                            <th>Status</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${_cachedSchools.length === 0 ? `<tr><td colspan="7" style="text-align:center;padding:32px;color:var(--text-muted)">No schools registered yet. Add schools to get started.</td></tr>` :
                        _cachedSchools.map(s => `
                        <tr>
                            <td>${Components.userCell(s.name, s.code)}</td>
                            <td>${s.city || '-'}</td>
                            <td>${formatNumber(s.students || 0)}</td>
                            <td>${s.teachers || 0}</td>
                            <td><span class="badge badge-primary">${s.plan}</span></td>
                            <td>${Components.statusBadge(s.status)}</td>
                            <td>
                                ${Components.actionButtons([
        { icon: 'pencil', onclick: `editSchool(${s.id})`, title: 'Edit', class: 'btn-outline' },
        { icon: s.status === 'active' ? 'slash-circle' : 'check-circle', onclick: `toggleSchoolStatus(${s.id})`, title: s.status === 'active' ? 'Block' : 'Activate', class: s.status === 'active' ? 'btn-outline' : 'btn-outline' },
        { icon: 'trash', onclick: `deleteSchool(${s.id})`, title: 'Delete', class: 'btn-outline' }
    ])}
                            </td>
                        </tr>`).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    </div>

    <!-- Quick Actions -->
    <div class="content-card">
        <div class="card-header"><h3>Quick Actions</h3></div>
        <div class="card-body">
            <div class="quick-actions">
                <div class="quick-action-item" onclick="showAddSchoolModal()">
                    <i class="bi bi-building-add"></i>
                    <span>Add School</span>
                </div>
                <div class="quick-action-item" onclick="navigateTo('reports')">
                    <i class="bi bi-file-earmark-bar-graph"></i>
                    <span>View Reports</span>
                </div>
                <div class="quick-action-item" onclick="navigateTo('subscriptions')">
                    <i class="bi bi-credit-card"></i>
                    <span>Manage Plans</span>
                </div>
                <div class="quick-action-item" onclick="navigateTo('settings')">
                    <i class="bi bi-gear"></i>
                    <span>Settings</span>
                </div>
            </div>
        </div>
    </div>`;

    // Initialize charts after render
    setTimeout(() => {
        initSuperAdminCharts();
    }, 50);

    return html;
}

function renderSchoolManagement() {
    return renderSuperAdminDashboard(); // Schools tab shows same dashboard with table
}

function renderSubscriptionPlans() {
    return `
    <div class="stats-grid" style="grid-template-columns: repeat(3, 1fr)">
        ${MockData.plans.map((plan, i) => `
        <div class="content-card" style="border-top: 3px solid ${plan.color}">
            <div class="card-body" style="text-align:center;padding:32px 24px">
                <h3 style="font-size:20px;font-weight:700;margin-bottom:4px">${plan.name}</h3>
                <div style="font-size:36px;font-weight:800;color:${plan.color};margin:16px 0">
                    ${formatCurrency(plan.price)}
                    <span style="font-size:14px;font-weight:400;color:var(--text-muted)">/month</span>
                </div>
                <ul style="list-style:none;text-align:left;margin-bottom:24px">
                    ${plan.features.map(f => `
                    <li style="padding:8px 0;border-bottom:1px solid var(--border-light);font-size:13px;color:var(--text-secondary)">
                        <i class="bi bi-check-circle-fill" style="color:${plan.color};margin-right:8px"></i>${f}
                    </li>`).join('')}
                </ul>
                <button class="btn btn-primary" style="width:100%;background:${plan.color};border-color:${plan.color}">
                    ${i === 2 ? 'Most Popular' : 'Choose Plan'}
                </button>
            </div>
        </div>`).join('')}
    </div>

    <div class="content-card" style="margin-top:24px">
        <div class="card-header"><h3>Schools by Plan</h3></div>
        <div class="card-body" style="padding:0">
            <div class="table-wrapper">
                <table class="data-table">
                    <thead><tr><th>School</th><th>Plan</th><th>Revenue</th><th>Since</th><th>Action</th></tr></thead>
                    <tbody>
                        ${_cachedSchools.map(s => `
                        <tr>
                            <td>${Components.userCell(s.name, s.city || '-')}</td>
                            <td><span class="badge badge-primary">${s.plan || '-'}</span></td>
                            <td><strong>${formatCurrency(s.revenue || 0)}</strong></td>
                            <td>${s.joined || s.created_at || '-'}</td>
                            <td><button class="btn btn-sm btn-outline" onclick="alert('Upgrade plan feature')">Change Plan</button></td>
                        </tr>`).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    </div>`;
}

function renderGlobalAnalytics() {
    const html = `
    <div class="grid-2" style="margin-bottom:24px">
        <div class="content-card">
            <div class="card-header"><h3>Revenue Analytics</h3></div>
            <div class="card-body">
                <div class="chart-container"><canvas id="revenueAnalyticsChart"></canvas></div>
            </div>
        </div>
        <div class="content-card">
            <div class="card-header"><h3>Schools by Region</h3></div>
            <div class="card-body">
                <div class="chart-container"><canvas id="regionChart"></canvas></div>
            </div>
        </div>
    </div>
    <div class="content-card">
        <div class="card-header"><h3>Platform Statistics</h3></div>
        <div class="card-body">
            <div class="stats-grid" style="margin-bottom:0">
                ${Components.statCard({ title: 'Active Users', value: '15,240', change: '+8%', icon: 'people', iconBg: 'var(--primary-light)', iconColor: 'var(--primary)' })}
                ${Components.statCard({ title: 'Uptime', value: '99.9%', icon: 'check-circle', iconBg: 'var(--success-light)', iconColor: 'var(--success)', accentColor: 'var(--success)' })}
                ${Components.statCard({ title: 'Support Tickets', value: '23', change: '-12%', changeDir: 'down', icon: 'headset', iconBg: 'var(--warning-light)', iconColor: 'var(--warning)', accentColor: 'var(--warning)' })}
                ${Components.statCard({ title: 'API Calls', value: '1.2M', change: '+25%', icon: 'cloud', iconBg: 'var(--info-light)', iconColor: 'var(--info)', accentColor: 'var(--info)' })}
            </div>
        </div>
    </div>`;

    setTimeout(() => {
        Components.createChart('revenueAnalyticsChart', {
            type: 'bar',
            data: {
                labels: MockData.monthLabels,
                datasets: [{
                    label: 'Revenue (₹)',
                    data: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                    backgroundColor: 'rgba(99, 102, 241, 0.6)',
                    borderRadius: 6
                }]
            },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true }, x: {} } }
        });
        Components.createChart('regionChart', {
            type: 'doughnut',
            data: {
                labels: ['Mumbai', 'Delhi', 'Bangalore', 'Chennai', 'Pune', 'Hyderabad'],
                datasets: [{ data: [2, 1, 1, 1, 1, 1], backgroundColor: ['#6366F1', '#8B5CF6', '#06B6D4', '#10B981', '#F59E0B', '#EF4444'] }]
            },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
        });
    }, 100);

    return html;
}

// ---- Super Admin Charts ----
function initSuperAdminCharts() {
    Components.createChart('revenueChart', {
        type: 'line',
        data: {
            labels: MockData.monthLabels,
            datasets: [{
                label: 'Revenue',
                data: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                borderColor: '#6366F1',
                backgroundColor: 'rgba(99, 102, 241, 0.1)',
                borderWidth: 2.5,
                fill: true,
                tension: 0.4,
                pointRadius: 3,
                pointBackgroundColor: '#6366F1'
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { y: { beginAtZero: false }, x: {} }
        }
    });

    Components.createChart('studentsGrowthChart', {
        type: 'line',
        data: {
            labels: MockData.monthLabels,
            datasets: [{
                label: 'Students',
                data: MockData.monthlyStudents,
                borderColor: '#10B981',
                backgroundColor: 'rgba(16, 185, 129, 0.1)',
                borderWidth: 2.5,
                fill: true,
                tension: 0.4,
                pointRadius: 3,
                pointBackgroundColor: '#10B981'
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { y: { beginAtZero: false }, x: {} }
        }
    });
}

// ---- School Action Handlers ----
function showAddSchoolModal() {
    const body = `
        ${Components.formField('School Name *', '<input class="form-input-custom" id="newSchoolName" placeholder="Enter school name">')}
        ${Components.imageUploadField('School Logo', 'newSchoolLogo')}
        ${Components.formField('School Code *', '<input class="form-input-custom" id="newSchoolCode" placeholder="e.g. SIA (3-5 letters)" maxlength="8">')}
        ${Components.formField('City *', '<input class="form-input-custom" id="newSchoolCity" placeholder="Enter city">')}
        ${Components.formField('Subscription Plan', `<select class="form-input-custom" id="newSchoolPlan">
            <option>Basic</option><option>Standard</option><option selected>Premium</option>
        </select>`)}
        ${Components.formField('Admin Full Name *', '<input class="form-input-custom" id="newSchoolAdminName" placeholder="e.g. Priya Sharma">')}
        <div style="background:var(--bg-hover);border-radius:8px;padding:10px 14px;margin-top:8px;font-size:12px;color:var(--text-muted)">
            <i class="bi bi-info-circle" style="color:var(--primary)"></i>
            &nbsp;Login credentials will be auto-generated and shown after saving.
        </div>
    `;
    Components.showModal('Add New School', body, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveNewSchool()"><i class="bi bi-plus"></i> Add School & Create Account</button>
    `);
}

async function saveNewSchool() {
    const name      = document.getElementById('newSchoolName').value.trim();
    const code      = document.getElementById('newSchoolCode').value.trim().toUpperCase();
    const city      = document.getElementById('newSchoolCity').value.trim();
    const plan      = document.getElementById('newSchoolPlan').value;
    const logo      = document.getElementById('newSchoolLogoData').value;
    const adminName = document.getElementById('newSchoolAdminName').value.trim();

    if (!name || !code || !city || !adminName) {
        if (!name) document.getElementById('newSchoolName').style.borderColor = 'var(--danger)';
        if (!code) document.getElementById('newSchoolCode').style.borderColor = 'var(--danger)';
        if (!city) document.getElementById('newSchoolCity').style.borderColor = 'var(--danger)';
        if (!adminName) document.getElementById('newSchoolAdminName').style.borderColor = 'var(--danger)';
        return;
    }

    // Create school in DB
    let newSchool;
    if (typeof DB !== 'undefined') {
        newSchool = await DB.schools.create({ name, code, city, plan, logo });
        if (newSchool) {
            MockData.schools.push(newSchool);
        }
    }
    if (!newSchool) {
        const newId = Math.max(...MockData.schools.map(s => s.id), 0) + 1;
        newSchool = { id: newId, name, code, city, plan, logo, status: 'active', students: 0, teachers: 0, revenue: 0, joined: new Date().toISOString().split('T')[0] };
        MockData.schools.push(newSchool);
    }

    // Create school admin credentials
    const cred = await AuthStore.addSchoolAdmin({ name: adminName, schoolId: newSchool.id, schoolName: name, schoolCode: code });

    closeModal();
    Components.showModal('School Added Successfully!', `
        <div style="text-align:center;padding:8px">
            <div style="width:56px;height:56px;border-radius:50%;background:var(--success-light);display:inline-flex;align-items:center;justify-content:center;font-size:24px;color:var(--success);margin-bottom:12px"><i class="bi bi-check-lg"></i></div>
            <h3 style="margin-bottom:4px">${name}</h3>
            <p style="color:var(--text-muted);font-size:13px">${city} &middot; ${plan} Plan</p>
        </div>
        <div style="background:linear-gradient(135deg,#f0f4ff,#f5f0ff);border-radius:10px;padding:16px;margin-top:12px">
            <p style="font-size:12px;font-weight:700;color:var(--text-secondary);margin-bottom:8px"><i class="bi bi-key-fill" style="color:var(--primary)"></i> &nbsp;School Admin Login Credentials</p>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
                <div style="background:#fff;border-radius:8px;padding:10px;border:1px solid var(--border-light)">
                    <div style="font-size:11px;color:var(--text-muted)">User ID</div>
                    <div style="font-size:14px;font-weight:700;color:var(--primary)">${cred ? cred.userId : 'Generated'}</div>
                </div>
                <div style="background:#fff;border-radius:8px;padding:10px;border:1px solid var(--border-light)">
                    <div style="font-size:11px;color:var(--text-muted)">Password</div>
                    <div style="font-size:14px;font-weight:700;color:var(--primary)">${cred ? cred.password : 'School@123'}</div>
                </div>
            </div>
            <p style="font-size:11px;color:var(--text-muted);margin-top:8px"><i class="bi bi-exclamation-triangle" style="color:var(--warning)"></i> Share these credentials with the school admin securely.</p>
        </div>
    `, '<button class="btn btn-primary" onclick="closeModal(); navigateTo(\'accounts\');">View All Accounts</button>');
}

function editSchool(id) {
    const school = MockData.schools.find(s => s.id === id);
    if (!school) return;
    const body = `
        ${Components.formField('School Name', `<input class="form-input-custom" id="editSchoolName_${id}" value="${school.name}">`)}
        ${Components.imageUploadField('School Logo', `editSchoolLogo_${id}`, school.logo)}
        ${Components.formField('City', `<input class="form-input-custom" id="editSchoolCity_${id}" value="${school.city}">`)}
        ${Components.formField('Subscription Plan', `<select class="form-input-custom" id="editSchoolPlan_${id}">
            <option ${school.plan === 'Basic' ? 'selected' : ''}>Basic</option>
            <option ${school.plan === 'Standard' ? 'selected' : ''}>Standard</option>
            <option ${school.plan === 'Premium' ? 'selected' : ''}>Premium</option>
        </select>`)}
    `;
    Components.showModal('Edit School', body, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveEditSchool(${id})"><i class="bi bi-check"></i> Save Changes</button>
    `);
}

async function saveEditSchool(id) {
    const school = MockData.schools.find(s => s.id === id);
    if (!school) return;
    const nameEl = document.getElementById(`editSchoolName_${id}`);
    const cityEl = document.getElementById(`editSchoolCity_${id}`);
    const planEl = document.getElementById(`editSchoolPlan_${id}`);
    if (nameEl) school.name = nameEl.value.trim() || school.name;
    if (cityEl) school.city = cityEl.value.trim() || school.city;
    if (planEl) school.plan = planEl.value;
    const logoEl = document.getElementById(`editSchoolLogo_${id}Data`);
    if (logoEl) school.logo = logoEl.value;

    if (typeof DB !== 'undefined') await DB.schools.update(id, { name: school.name, city: school.city, plan: school.plan, logo: school.logo });
    await AuthStore.updateSchoolAdmin(id, { schoolName: school.name });
    closeModal();
    navigateTo('schools');
}

async function toggleSchoolStatus(id) {
    const school = MockData.schools.find(s => s.id === id);
    if (school) {
        school.status = school.status === 'active' ? 'blocked' : 'active';
        if (typeof DB !== 'undefined') await DB.schools.update(id, { status: school.status });
        // Also block/unblock the school admin account
        const admins = await AuthStore.getCredentials('schooladmin');
        for (const a of admins) {
            if (school.status === 'blocked' && a.status === 'active') await AuthStore.toggleStatus('schooladmin', a.userId);
            if (school.status === 'active' && a.status === 'blocked') await AuthStore.toggleStatus('schooladmin', a.userId);
        }
        navigateTo('schools');
    }
}

function deleteSchool(id) {
    Components.showModal('Delete School', `
        <div style="text-align:center;padding:16px 0">
            <i class="bi bi-exclamation-triangle" style="font-size:48px;color:var(--danger)"></i>
            <h3 style="margin:12px 0 4px">Are you sure?</h3>
            <p style="color:var(--text-muted);font-size:14px">This will permanently delete the school and all its admin, teacher, and student accounts.</p>
        </div>`,
        `<button class="btn btn-outline" onclick="closeModal()">Cancel</button>
         <button class="btn btn-danger" onclick="confirmDeleteSchool(${id})"><i class="bi bi-trash"></i> Delete</button>`
    );
}

async function confirmDeleteSchool(id) {
    MockData.schools = MockData.schools.filter(s => s.id !== id);
    if (typeof DB !== 'undefined') await DB.schools.delete(id);
    await AuthStore.deleteSchoolCredentials(id);
    closeModal();
    navigateTo('schools');
}

// ---- User Accounts Page (Super Admin) ----
async function renderUserAccountsPage() {
    const accounts = await AuthStore.getCredentials('schooladmin');
    const rows = accounts.map(a => {
        const school = MockData.schools.find(s => s.id === a.schoolId) || {};
        return `
        <tr>
            <td>${Components.userCell(a.name)}</td>
            <td><code style="background:var(--bg-hover);padding:3px 8px;border-radius:6px;font-size:13px">${a.userId}</code></td>
            <td>
                <span style="font-size:12px;color:var(--text-muted)">
                    <i class="bi bi-dot" style="font-size:18px;color:${a.status === 'active' ? 'var(--success)' : 'var(--danger)'}"></i>
                    ${a.status === 'active' ? 'Active' : 'Blocked'}
                </span>
            </td>
            <td>${a.createdAt || '-'}</td>
            <td>
                ${Components.actionButtons([
                    { icon: 'key', onclick: `showResetPasswordModal('schooladmin','${a.userId}')`, title: 'Reset Password', class: 'btn-outline' },
                    { icon: a.status === 'active' ? 'slash-circle' : 'check-circle', onclick: `toggleAccountStatus('schooladmin','${a.userId}')`, title: a.status === 'active' ? 'Block' : 'Unblock', class: 'btn-outline' },
                ])}
            </td>
        </tr>`;
    }).join('');

    const html = `
    <div class="content-card">
        <div class="card-header">
            <h3><i class="bi bi-person-badge" style="color:var(--primary);margin-right:6px"></i> School Admin Accounts</h3>
            <button class="btn btn-primary btn-sm" onclick="showAddSchoolModal()">
                <i class="bi bi-plus-lg"></i> Add School + Create Account
            </button>
        </div>
        <div style="padding:12px 20px;background:linear-gradient(135deg,#f0f4ff,#f5f0ff);border-bottom:1px solid var(--border-light)">
            <p style="font-size:13px;color:var(--text-secondary)">
                <i class="bi bi-info-circle" style="color:var(--primary)"></i>
                &nbsp; Each school has one admin account. Create an account by adding a new school.
                Default password for all school admins: <code style="background:#fff;padding:2px 6px;border-radius:4px">School@123</code>
            </p>
        </div>
        <div class="card-body" style="padding:0">
            <div class="table-wrapper">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Admin Name / School</th>
                            <th>User ID</th>
                            <th>Status</th>
                            <th>Created</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>${rows || '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:32px">No school admin accounts found.</td></tr>'}</tbody>
                </table>
            </div>
        </div>
    </div>

    <!-- Credentials Summary Card -->
    <div class="content-card" style="margin-top:20px">
        <div class="card-header"><h3>Default Credentials Summary</h3></div>
        <div class="card-body">
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px">
                ${accounts.map(a => `
                <div style="background:var(--bg-hover);border-radius:10px;padding:14px;border:1px solid var(--border-light)">
                    <div style="font-size:12px;font-weight:700;color:var(--text-secondary);margin-bottom:6px">${a.schoolName || '(Unknown School)'}</div>
                    <div style="font-size:12px;color:var(--text-muted)">ID: <strong>${a.userId}</strong></div>
                    <div style="font-size:12px;color:var(--text-muted)">Status: <span style="color:${a.status === 'active' ? 'var(--success)' : 'var(--danger)'};font-weight:600">${a.status}</span></div>
                </div>`).join('')}
            </div>
        </div>
    </div>`;
    return html;
}

function showResetPasswordModal(role, userId) {
    Components.showModal('Reset Password', `
        <p style="font-size:13px;color:var(--text-muted);margin-bottom:12px">
            Resetting password for: <strong>${userId}</strong>
        </p>
        ${Components.formField('New Password', '<input class="form-input-custom" id="newResetPassword" type="password" placeholder="Min 6 characters">')}
        ${Components.formField('Confirm Password', '<input class="form-input-custom" id="confirmResetPassword" type="password" placeholder="Repeat new password">')}
    `, `
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="doResetPassword('${role}','${userId}')"><i class="bi bi-key"></i> Reset Password</button>
    `);
}

async function doResetPassword(role, userId) {
    const newPass = document.getElementById('newResetPassword').value;
    const confirm = document.getElementById('confirmResetPassword').value;
    if (!newPass || newPass.length < 6) {
        document.getElementById('newResetPassword').style.borderColor = 'var(--danger)';
        return;
    }
    if (newPass !== confirm) {
        document.getElementById('confirmResetPassword').style.borderColor = 'var(--danger)';
        return;
    }
    await AuthStore.resetPassword(role, userId, newPass);
    closeModal();
    Components.showModal('Password Reset!', `
        <div style="text-align:center;padding:16px">
            <div style="width:56px;height:56px;border-radius:50%;background:var(--success-light);display:inline-flex;align-items:center;justify-content:center;font-size:24px;color:var(--success);margin-bottom:12px"><i class="bi bi-check-lg"></i></div>
            <h3>Password updated for</h3>
            <p style="color:var(--text-muted);font-size:14px"><code>${userId}</code></p>
        </div>
    `, '<button class="btn btn-primary" onclick="closeModal()">Done</button>');
}

async function toggleAccountStatus(role, userId) {
    await AuthStore.toggleStatus(role, userId);
    // Refresh current page (renderUserAccountsPage is now async)
    const contentArea = document.getElementById('contentArea');
    if (contentArea) contentArea.innerHTML = await renderUserAccountsPage();
}
