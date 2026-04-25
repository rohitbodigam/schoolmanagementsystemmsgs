/**
 * ============================================
 * APP.JS - Core Application Logic
 * Routing, sidebar, theme, notifications
 * ============================================
 */

// ---- State ----
let currentUser = null;
let currentRole = '';
let currentPage = '';
let currentSchool = null;

// ---- Menu Configurations per Role ----
const menuConfig = {
    superadmin: [
        { section: 'Main' },
        { id: 'dashboard', icon: 'grid-1x2-fill', label: 'Dashboard', page: 'superadmin-dashboard' },
        { section: 'Management' },
        { id: 'schools', icon: 'building', label: 'Schools', page: 'superadmin-dashboard', tab: 'schools' },
        { id: 'subscriptions', icon: 'credit-card', label: 'Subscriptions', page: 'superadmin-dashboard', tab: 'plans' },
        { id: 'accounts', icon: 'person-badge', label: 'User Accounts', page: 'superadmin-dashboard', tab: 'accounts' },
        { section: 'Analytics' },
        { id: 'reports', icon: 'bar-chart-line', label: 'Reports', page: 'reports' },
        { id: 'analytics', icon: 'graph-up-arrow', label: 'Analytics', page: 'superadmin-dashboard', tab: 'analytics' },
        { section: 'System' },
        { id: 'settings', icon: 'gear', label: 'Settings', page: 'settings' },
        { id: 'support', icon: 'headset', label: 'Support', page: 'support' },
    ],
    schooladmin: [
        { section: 'Main' },
        { id: 'dashboard', icon: 'grid-1x2-fill', label: 'Dashboard', page: 'schooladmin-dashboard' },
        { section: 'Academics' },
        { id: 'students', icon: 'people', label: 'Students', page: 'schooladmin-dashboard', tab: 'students' },
        { id: 'teachers', icon: 'person-workspace', label: 'Teachers', page: 'schooladmin-dashboard', tab: 'teachers' },
        { id: 'subjects', icon: 'book-half', label: 'Subjects', page: 'schooladmin-dashboard', tab: 'subjects' },
        { id: 'classes', icon: 'journal-bookmark', label: 'Classes', page: 'classes' },
        { section: 'Finance' },
        { id: 'fees', icon: 'cash-coin', label: 'Fees', page: 'fees', badge: '3' },
        { section: 'Records' },
        { id: 'attendance', icon: 'calendar-check', label: 'Attendance', page: 'attendance' },
        { id: 'marks', icon: 'clipboard-data', label: 'Marks & Exams', page: 'marks' },
        { id: 'bonafide', icon: 'award', label: 'Bonafide', page: 'bonafide' },
        { id: 'reports', icon: 'file-earmark-bar-graph', label: 'Reports', page: 'reports' },
        { section: 'Communication' },
        { id: 'announcements', icon: 'megaphone', label: 'Announcements', page: 'schooladmin-dashboard', tab: 'announcements' },
        { section: 'System' },
        { id: 'accounts', icon: 'person-badge', label: 'User Accounts', page: 'schooladmin-dashboard', tab: 'accounts' },
        { id: 'settings', icon: 'gear', label: 'Settings', page: 'settings' },
        { id: 'support', icon: 'headset', label: 'Support', page: 'support' },
    ],
    teacher: [
        { section: 'Main' },
        { id: 'dashboard', icon: 'grid-1x2-fill', label: 'Dashboard', page: 'teacher-dashboard' },
        { section: 'Teaching' },
        { id: 'classes', icon: 'journal-bookmark', label: 'My Classes', page: 'classes' },
        { id: 'attendance', icon: 'calendar-check', label: 'Attendance', page: 'attendance' },
        { id: 'marks', icon: 'clipboard-data', label: 'Marks', page: 'marks' },
        { id: 'homework', icon: 'book', label: 'Homework', page: 'teacher-dashboard', tab: 'homework' },
        { section: 'Reports' },
        { id: 'reports', icon: 'file-earmark-bar-graph', label: 'Reports', page: 'reports' },
        { section: 'General' },
        { id: 'settings', icon: 'gear', label: 'Settings', page: 'settings' },
        { id: 'support', icon: 'headset', label: 'Support', page: 'support' },
    ],
    student: [
        { section: 'Main' },
        { id: 'dashboard', icon: 'grid-1x2-fill', label: 'Dashboard', page: 'student-dashboard' },
        { section: 'Academics' },
        { id: 'attendance', icon: 'calendar-check', label: 'Attendance', page: 'attendance' },
        { id: 'marks', icon: 'clipboard-data', label: 'Marks & Results', page: 'marks' },
        { id: 'fees', icon: 'cash-coin', label: 'Fee Status', page: 'fees' },
        { section: 'Info' },
        { id: 'announcements', icon: 'megaphone', label: 'Announcements', page: 'student-dashboard', tab: 'announcements' },
        { id: 'profile', icon: 'person-circle', label: 'My Profile', page: 'settings' },
        { section: 'Help' },
        { id: 'support', icon: 'headset', label: 'Support', page: 'support' },
    ]};

// ---- Page Renderers Registry ----
// NOTE: pageRenderers and registerPage are defined in app.html inline script
// to ensure they are available before page modules load.

// ---- Initialize App ----
async function initApp() {
    // Check authentication
    const userData = localStorage.getItem('schoolsync_user');
    if (!userData) {
        window.location.href = 'index.html';
        return;
    }

    currentUser = JSON.parse(userData);
    currentRole = currentUser.role;
    currentSchool = Components.getCurrentSchool();

    // Sync live data before first render (with 5-second timeout safety net)
    try {
        if (typeof DB !== 'undefined' && DB.syncMockDataWithDB) {
            const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('DB sync timeout')), 5000));
            await Promise.race([DB.syncMockDataWithDB(), timeout]);
        }
    } catch (syncErr) {
        console.warn('[SchoolSync] DB sync skipped:', syncErr.message || syncErr);
    }

    // Update UI with user info
    updateUserInfo();

    // Build sidebar
    buildSidebar();

    // Apply saved theme
    const savedTheme = localStorage.getItem('schoolsync_theme') || 'light';
    applyTheme(savedTheme);

    // Load notifications
    renderNotifications();

    // Navigate to default page
    const hash = window.location.hash.replace('#', '') || 'dashboard';
    navigateTo(hash);
}

// ---- Update User Info ----
function updateUserInfo() {
    const avatar = currentUser.avatar || currentUser.name.charAt(0);
    const roleLabels = {
        superadmin: 'Super Admin',
        schooladmin: 'School Admin',
        teacher: 'Teacher',
        student: 'Student'
    };

    const sidebarAvatar = document.getElementById('sidebarAvatar');
    if (sidebarAvatar) {
        sidebarAvatar.innerHTML = avatar.length === 1
            ? avatar
            : `<img src="${avatar}" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`;
    }

    const sidebarUserName = document.getElementById('sidebarUserName');
    if (sidebarUserName) sidebarUserName.textContent = currentUser.name;

    const sidebarUserRole = document.getElementById('sidebarUserRole');
    if (sidebarUserRole) sidebarUserRole.textContent = roleLabels[currentRole];

    const headerAvatar = document.getElementById('headerAvatar');
    if (headerAvatar) {
        headerAvatar.innerHTML = avatar.length === 1
            ? avatar
            : `<img src="${avatar}" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`;
    }

    const headerUserName = document.getElementById('headerUserName');
    if (headerUserName) headerUserName.textContent = currentUser.name;

    // Update brand info based on role
    const brandTitle = document.getElementById('brandTitle');
    const brandSubtitle = document.getElementById('brandSubtitle');
    const brandLogo = document.getElementById('brandLogo');

    if (brandTitle && brandSubtitle) {
        if (currentRole === 'superadmin') {
            brandTitle.textContent = 'System Admin';
            brandSubtitle.textContent = 'Platform Management';
        } else {
            brandTitle.textContent = currentSchool.name;
            brandSubtitle.textContent = currentSchool.city;
            if (brandLogo && currentSchool.logo) {
                brandLogo.innerHTML = `<img src="${currentSchool.logo}" style="width:32px;height:32px;object-fit:contain">`;
            }
        }
    }
}

// ---- Build Sidebar Menu ----
function buildSidebar() {
    const menu = menuConfig[currentRole];
    if (!menu) return;

    const html = menu.map(item => {
        if (item.section) {
            return `<div class="menu-label">${item.section}</div>`;
        }
        const badge = item.badge ? `<span class="badge-count">${item.badge}</span>` : '';
        return `
        <div class="menu-item" data-page="${item.id}" onclick="navigateTo('${item.id}')">
            <i class="bi bi-${item.icon}"></i>
            <span>${item.label}</span>
            ${badge}
        </div>`;
    }).join('');

    document.getElementById('sidebarMenu').innerHTML = html;
}

// ---- Navigation ----
async function navigateTo(pageId) {
    const menu = menuConfig[currentRole];
    const menuItem = menu.find(m => m.id === pageId);
    if (!menuItem || menuItem.section) return;

    currentPage = pageId;
    window.location.hash = pageId;

    // Update active menu item
    document.querySelectorAll('.menu-item').forEach(item => {
        item.classList.toggle('active', item.dataset.page === pageId);
    });

    // Update header
    document.getElementById('pageTitle').textContent = menuItem.label;
    document.getElementById('breadcrumb').textContent = `Home / ${menuItem.label}`;

    // Render page content
    const contentArea = document.getElementById('contentArea');
    contentArea.classList.remove('fade-in');
    void contentArea.offsetWidth; // trigger reflow
    contentArea.classList.add('fade-in');

    const renderer = pageRenderers[menuItem.page];
    if (renderer) {
        // Renderer may be sync or async — await handles both
        const result = renderer(menuItem.tab);
        contentArea.innerHTML = (result instanceof Promise) ? await result : result;
    } else {
        contentArea.innerHTML = Components.emptyState('tools', 'Page Not Found', 'This page is under construction.');
    }

    // Close mobile sidebar
    closeSidebar();
}

// ---- Sidebar Toggle ----
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('overlay');
    const isOpen = sidebar.classList.toggle('open');
    sidebar.classList.toggle('show', isOpen); // for the CSS transform
    overlay.classList.toggle('show', isOpen);
    document.body.classList.toggle('sidebar-open', isOpen);
}

function closeSidebar() {
    document.getElementById('sidebar').classList.remove('open', 'show');
    document.getElementById('overlay').classList.remove('show');
    document.body.classList.remove('sidebar-open');
}

// ---- Theme ----
function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme');
    const newTheme = current === 'dark' ? 'light' : 'dark';
    applyTheme(newTheme);
    localStorage.setItem('schoolsync_theme', newTheme);
}

function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const icon = document.getElementById('themeIcon');
    if (icon) {
        icon.className = theme === 'dark' ? 'bi bi-sun' : 'bi bi-moon';
    }
}

// ---- Notifications ----
function toggleNotifications() {
    const panel = document.getElementById('notificationPanel');
    const overlay = document.getElementById('overlay');
    panel.classList.toggle('open');
    overlay.classList.toggle('show');

    // Mark as read
    if (panel.classList.contains('open')) {
        const dot = document.getElementById('notifDot');
        if (dot) dot.style.display = 'none';
    }
}

function renderNotifications() {
    const list = document.getElementById('notificationList');
    list.innerHTML = MockData.notifications.map(n => `
        <div class="notification-item ${n.read ? '' : 'unread'}">
            <div class="notification-icon ${n.type}">
                <i class="bi bi-${n.icon}"></i>
            </div>
            <div class="notification-content">
                <h4>${n.title}</h4>
                <p>${n.message}</p>
            </div>
            <span class="notification-time">${n.time}</span>
        </div>
    `).join('');
}

// ---- Close Overlays ----
function closeOverlays() {
    closeSidebar();
    document.getElementById('notificationPanel').classList.remove('open');
    document.getElementById('overlay').classList.remove('show');
}

// ---- Modal ----
function closeModal() {
    document.getElementById('appModal').classList.remove('show');
    document.getElementById('modalOverlay').classList.remove('show');
}

// ---- Search ----
function handleSearch(query) {
    // Simple in-page search highlight
    if (!query) return;
    console.log('Search query:', query);
}

// ---- Logout ----
function handleLogout() {
    localStorage.removeItem('schoolsync_user');
    localStorage.removeItem('schoolsync_role');
    window.location.href = 'index.html';
}

// ---- Format Helpers ----
function formatCurrency(amount) {
    return '₹' + Number(amount).toLocaleString('en-IN');
}

function formatNumber(num) {
    return Number(num).toLocaleString('en-IN');
}

// ---- Hash Change Listener ----
window.addEventListener('hashchange', () => {
    const hash = window.location.hash.replace('#', '');
    if (hash && hash !== currentPage) {
        navigateTo(hash);
    }
});

// ---- Init on Load ----
document.addEventListener('DOMContentLoaded', initApp);
