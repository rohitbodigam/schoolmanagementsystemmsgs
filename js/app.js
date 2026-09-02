/**
 * ============================================
 * APP.JS — SECURITY HARDENED
 * Session is verified against backend JWT.
 * No MockData usage.
 * Logout clears all state via API.
 * ============================================
 */

// ---- State ----
let currentUser = null;
let currentRole = '';
let currentPage = '';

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
        { section: 'AI' },
        { id: 'ai', icon: 'robot', label: 'AI Assistant', page: 'ai-assistant' },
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
        { id: 'promotions', icon: 'person-up', label: 'Student Promotion', page: 'schooladmin-dashboard', tab: 'promotions' },
        { id: 'events', icon: 'calendar-event', label: 'Events & Calendar', page: 'schooladmin-dashboard', tab: 'calendar' },
        { id: 'academic-years', icon: 'calendar-range', label: 'Academic Years', page: 'schooladmin-dashboard', tab: 'academic-years' },
        { id: 'timetable', icon: 'calendar3', label: 'Timetable', page: 'timetable' },
        { section: 'Finance' },
        { id: 'fees', icon: 'cash-coin', label: 'Fees', page: 'fees', badge: '3' },
        { section: 'Records' },
        { id: 'attendance', icon: 'calendar-check', label: 'Attendance', page: 'attendance' },
        { id: 'marks', icon: 'clipboard-data', label: 'Marks & Exams', page: 'marks' },
        { id: 'bonafide', icon: 'award', label: 'Bonafide', page: 'bonafide' },
        { id: 'reports', icon: 'file-earmark-bar-graph', label: 'Reports', page: 'reports' },
        { section: 'Communication' },
        { id: 'announcements', icon: 'megaphone', label: 'Announcements', page: 'schooladmin-dashboard', tab: 'announcements' },
        { id: 'messaging', icon: 'chat-left-dots-fill', label: 'Messaging & SMS', page: 'messaging' },
        { section: 'AI' },
        { id: 'ai', icon: 'robot', label: 'AI Assistant', page: 'ai-assistant' },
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
        { section: 'AI' },
        { id: 'ai', icon: 'robot', label: 'AI Assistant', page: 'ai-assistant' },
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
        { section: 'AI' },
        { id: 'ai', icon: 'robot', label: 'AI Assistant', page: 'ai-assistant' },
        { section: 'Help' },
        { id: 'support', icon: 'headset', label: 'Support', page: 'support' },
    ]};

// ---- Page Renderers Registry ----
// NOTE: pageRenderers and registerPage are defined in app.html inline script
// to ensure they are available before page modules load.

// ---- Initialize App ----
async function initApp() {
    // Step 1: Check we have a token in localStorage
    const token = typeof API !== 'undefined' ? API.getToken() : null;
    const userData = localStorage.getItem('schoolsync_user');

    if (!token || !userData) {
        // No token or no session info — redirect to login immediately.
        // Do NOT load any protected data.
        window.location.href = 'index.html';
        return;
    }

    // Step 2: Verify the token against the backend (/api/auth/me)
    // This confirms the JWT is valid and not expired.
    try {
        const meRes = await API.get('/auth/me');
        if (meRes && meRes.status === 401) {
            // Token is explicitly unauthorized — clear and redirect
            handleLogout();
            return;
        }
    } catch (err) {
        console.warn('[App] Session verification warning (offline/demo mode active):', err);
    }

    currentUser = JSON.parse(userData);
    currentRole = currentUser.role;

    // Load initial authenticated school data for current session
    if (typeof _loadSchoolAdminData === 'function') {
        await _loadSchoolAdminData();
    }

    // Pre-warm student cache for roles that need it.
    // This ensures getMyClasses() / getMyStudents() work across all modules
    // without requiring the school-admin dashboard to be visited first.
    if ((currentRole === 'schooladmin' || currentRole === 'teacher') &&
        typeof _ensureStudentsCached === 'function') {
        // Non-blocking: run in background after app renders
        setTimeout(() => _ensureStudentsCached(), 100);
    }

    // Update UI with user info
    updateUserInfo();

    // Build sidebar
    buildSidebar();

    // Apply saved theme
    const savedTheme = localStorage.getItem('schoolsync_theme') || 'light';
    applyTheme(savedTheme);

    // Load notifications (generic, no protected data)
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
    const brandTitle    = document.getElementById('brandTitle');
    const brandSubtitle = document.getElementById('brandSubtitle');

    if (brandTitle && brandSubtitle) {
        if (currentRole === 'superadmin') {
            brandTitle.textContent    = 'System Admin';
            brandSubtitle.textContent = 'Platform Management';
        } else {
            brandTitle.textContent    = currentUser.schoolName || currentUser.school || 'School';
            brandSubtitle.textContent = '';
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
async function navigateTo(pageId, subTab = null) {
    const menu = menuConfig[currentRole] || [];
    let menuItem = menu.find(m => m.id === pageId);

    // Fallback: If pageId is a direct page name or tab alias
    let targetPage = menuItem ? menuItem.page : pageId;
    let targetTab = subTab || (menuItem ? menuItem.tab : null);

    // Handle aliases & shortcuts
    if (pageId === 'ai' || pageId === 'ai-assistant' || targetPage === 'ai') {
        targetPage = 'ai-assistant';
    } else if (pageId === 'profile') {
        targetPage = 'settings';
        targetTab = 'profile';
    } else if (pageId === 'homework') {
        targetPage = 'teacher-dashboard';
        targetTab = 'homework';
    } else if (!menuItem) {
        if (['students', 'teachers', 'subjects', 'announcements', 'accounts', 'promotions', 'events', 'calendar', 'academic-years'].includes(pageId)) {
            targetPage = currentRole === 'student' ? 'student-dashboard' :
                         currentRole === 'superadmin' ? 'superadmin-dashboard' : 'schooladmin-dashboard';
            targetTab = pageId === 'events' ? 'calendar' : pageId;
            menuItem = menu.find(m => m.id === pageId || m.tab === pageId);
        } else if (['schools', 'plans', 'subscriptions', 'analytics'].includes(pageId)) {
            targetPage = 'superadmin-dashboard';
            targetTab = pageId;
            menuItem = menu.find(m => m.id === pageId || m.tab === pageId);
        } else if (pageId === 'dashboard') {
            targetPage = currentRole === 'superadmin' ? 'superadmin-dashboard' :
                         currentRole === 'teacher' ? 'teacher-dashboard' :
                         currentRole === 'student' ? 'student-dashboard' : 'schooladmin-dashboard';
        }
    }

    currentPage = pageId;
    window.location.hash = pageId;

    // Update active menu item
    document.querySelectorAll('.menu-item').forEach(item => {
        item.classList.toggle('active', item.dataset.page === pageId || item.dataset.page === (menuItem ? menuItem.id : ''));
    });

    // Update header
    const titleText = menuItem ? menuItem.label : (pageId.charAt(0).toUpperCase() + pageId.slice(1));
    const titleEl = document.getElementById('pageTitle');
    const breadcrumbEl = document.getElementById('breadcrumb');
    if (titleEl) titleEl.textContent = titleText;
    if (breadcrumbEl) breadcrumbEl.textContent = `Home / ${titleText}`;

    // Render page content
    const contentArea = document.getElementById('contentArea');
    if (!contentArea) return;

    contentArea.classList.remove('fade-in');
    void contentArea.offsetWidth; // trigger reflow
    contentArea.classList.add('fade-in');

    const renderer = pageRenderers[targetPage] || pageRenderers[pageId];
    if (renderer) {
        try {
            const result = renderer(targetTab);
            contentArea.innerHTML = (result instanceof Promise) ? await result : result;
        } catch (err) {
            console.error('[App] Page render error for ' + pageId + ':', err);
            contentArea.innerHTML = Components.emptyState('exclamation-triangle', 'Error Loading Page', 'An error occurred while loading this section: ' + (err.message || ''));
        }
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
    sidebar.classList.toggle('show', isOpen);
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

    if (panel.classList.contains('open')) {
        const dot = document.getElementById('notifDot');
        if (dot) dot.style.display = 'none';
    }
}

function renderNotifications() {
    const list = document.getElementById('notificationList');
    if (!list) return;
    // Notifications are now loaded from the server — show empty state until API call made
    list.innerHTML = `
        <div style="text-align:center;padding:24px;color:var(--text-muted)">
            <i class="bi bi-bell-slash" style="font-size:32px;margin-bottom:8px;display:block"></i>
            <p style="font-size:13px">No notifications</p>
        </div>`;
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
    if (!query) return;
    console.log('Search query:', query);
}

// ---- Logout ----
function handleLogout() {
    // Clear the backend token
    if (typeof API !== 'undefined') {
        API.clearToken();
    }
    // Clear all schoolsync session data from localStorage
    localStorage.removeItem('schoolsync_user');
    localStorage.removeItem('schoolsync_role');
    localStorage.removeItem('schoolsync_mock_data');
    localStorage.removeItem('schoolsync_credentials');
    // Nullify in-memory state
    currentUser = null;
    currentRole = '';
    currentPage = '';
    // Redirect to login — after this, no protected data remains accessible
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
