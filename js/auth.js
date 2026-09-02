/**
 * ============================================================
 * AUTH.JS — Authentication Handler & Pitch Demo Helper
 * ============================================================
 */

// ---------- Password Toggle ----------
function togglePassword(inputId, btn) {
    const input = document.getElementById(inputId);
    const icon = btn.querySelector('i');
    if (input.type === 'password') {
        input.type = 'text';
        icon.className = 'bi bi-eye-slash';
    } else {
        input.type = 'password';
        icon.className = 'bi bi-eye';
    }
}

// ---------- Show Alert ----------
function showAlert(alertId, message, type = 'error') {
    const alert = document.getElementById(alertId);
    const text = document.getElementById(alertId + 'Text');
    if (!alert || !text) return;
    alert.className = `auth-alert show ${type}`;
    text.innerHTML = message;
    const icon = alert.querySelector('i');
    if (icon) icon.className = type === 'success' ? 'bi bi-check-circle-fill' : 'bi bi-exclamation-circle-fill';
}

// ---------- Login Handler (async) ----------
async function handleLogin(e) {
    if (e && e.preventDefault) e.preventDefault();

    const userIdEl   = document.getElementById('loginUserId');
    const passwordEl = document.getElementById('loginPassword');
    const roleEl     = document.getElementById('loginRole');

    const userId   = userIdEl ? userIdEl.value.trim() : '';
    const password = passwordEl ? passwordEl.value : '';
    const role     = roleEl ? roleEl.value : '';

    if (!userId || !password || !role) {
        showAlert('loginAlert', 'Please fill in all fields');
        return false;
    }

    const form = document.getElementById('loginForm');
    const btn = form ? form.querySelector('.auth-btn') : null;
    if (btn) {
        btn.innerHTML = '<i class="bi bi-arrow-repeat" style="animation:spin 1s linear infinite"></i>&nbsp; Signing in...';
        btn.disabled = true;
    }

    let userResult = null;

    try {
        if (typeof API === 'undefined') {
            throw new Error('API client not available');
        }

        const res = await API.login(userId, password, role);

        if (res && res.data && res.data.user) {
            userResult = res.data.user;
        } else {
            const errMsg = (res && res.error) ? res.error : 'Invalid credentials.';
            if (btn) {
                btn.innerHTML = '<i class="bi bi-box-arrow-in-right"></i>&nbsp; Sign In';
                btn.disabled = false;
            }

            // If it's a network error or server not running, offer 1-click Pitch Demo Mode
            if (errMsg.includes('Network error') || errMsg.includes('server running') || errMsg.includes('unreachable') || errMsg.includes('Status 0') || errMsg.includes('Status 404')) {
                showAlert('loginAlert', `⚠️ Server not reachable. <a href="javascript:void(0)" onclick="quickDemoLogin('${role || 'schooladmin'}')" style="color:#FFF;font-weight:700;text-decoration:underline;display:inline-block;margin-top:4px;">⚡ Click to Launch Pitch Demo Mode</a>`);
            } else {
                showAlert('loginAlert', errMsg);
            }
            return false;
        }
    } catch (err) {
        console.error('[Auth] Login error:', err);
        if (btn) {
            btn.innerHTML = '<i class="bi bi-box-arrow-in-right"></i>&nbsp; Sign In';
            btn.disabled = false;
        }
        showAlert('loginAlert', `⚠️ Connection error. <a href="javascript:void(0)" onclick="quickDemoLogin('${role || 'schooladmin'}')" style="color:#FFF;font-weight:700;text-decoration:underline;display:inline-block;margin-top:4px;">⚡ Click to Launch Pitch Demo Mode</a>`);
        return false;
    }

    if (userResult.status === 'blocked') {
        if (btn) {
            btn.innerHTML = '<i class="bi bi-box-arrow-in-right"></i>&nbsp; Sign In';
            btn.disabled = false;
        }
        showAlert('loginAlert', 'Your account has been blocked. Contact your administrator.');
        return false;
    }

    // Build session data
    const userData = {
        userId:     userResult.userId || userId,
        name:       userResult.name || 'Administrator',
        role:       role,
        email:      userResult.email || '',
        school:     userResult.schoolName || userResult.school || (role === 'superadmin' ? 'SchoolSync Global Network' : 'St. Ignatius Academy'),
        schoolId:   userResult.schoolId || (role === 'superadmin' ? null : 1),
        schoolName: userResult.schoolName || (role === 'superadmin' ? 'SchoolSync Global' : 'St. Ignatius Academy'),
        avatar:     userResult.name ? userResult.name.charAt(0).toUpperCase() : 'U'
    };

    localStorage.setItem('schoolsync_user', JSON.stringify(userData));
    localStorage.setItem('schoolsync_role', role);
    window.location.href = 'app.html';
    return false;
}

// ---------- Quick 1-Click Demo Login for Pitch Competition ----------
function quickDemoLogin(role = 'schooladmin') {
    if (typeof DemoStore !== 'undefined') {
        DemoStore.setDemoActive(true);
    } else {
        localStorage.setItem('schoolsync_demo_mode', 'true');
    }

    const roleMap = {
        superadmin:  { userId: 'admin',      password: 'password123', name: 'Alexander Vance',    school: 'SchoolSync Global' },
        schooladmin: { userId: 'sia_admin',  password: 'password123', name: 'Dr. Robert Sterling', school: 'St. Ignatius Academy' },
        teacher:     { userId: 'sarah.j',    password: 'password123', name: 'Sarah Johnson',       school: 'St. Ignatius Academy' },
        student:     { userId: 'alex.r',     password: 'password123', name: 'Alex Rivera',         school: 'St. Ignatius Academy' }
    };

    const target = roleMap[role] || roleMap['schooladmin'];

    // Fill form fields visually for polish
    const uEl = document.getElementById('loginUserId');
    const pEl = document.getElementById('loginPassword');
    const rEl = document.getElementById('loginRole');
    if (uEl) uEl.value = target.userId;
    if (pEl) pEl.value = target.password;
    if (rEl) rEl.value = role;

    // Set mock token and user
    if (typeof API !== 'undefined') {
        API.setToken('mock_jwt_pitch_token_' + Date.now());
    }

    const userData = {
        userId:     target.userId,
        name:       target.name,
        role:       role,
        email:      `${target.userId}@stignatius.edu`,
        school:     target.school,
        schoolId:   role === 'superadmin' ? null : 1,
        schoolName: target.school,
        avatar:     target.name.charAt(0)
    };

    localStorage.setItem('schoolsync_user', JSON.stringify(userData));
    localStorage.setItem('schoolsync_role', role);
    localStorage.setItem('schoolsync_demo_mode', 'true');

    window.location.href = 'app.html';
}

// ---------- Server URL Settings Modal ----------
function toggleServerSettings() {
    let modal = document.getElementById('serverSettingsModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'serverSettingsModal';
        modal.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.7);z-index:9999;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(4px);padding:20px;';
        
        const currentUrl = localStorage.getItem('schoolsync_api_url') || '';
        const isDemo = localStorage.getItem('schoolsync_demo_mode') === 'true';

        modal.innerHTML = `
            <div style="background:#1E293B;border:1px solid rgba(255,255,255,0.15);border-radius:16px;padding:24px;max-width:440px;width:100%;color:#F8FAFC;box-shadow:0 25px 50px rgba(0,0,0,0.5);">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
                    <h3 style="margin:0;font-size:1.15rem;display:flex;align-items:center;gap:8px;">
                        <i class="bi bi-gear-fill" style="color:#6366F1;"></i> Server & Demo Configuration
                    </h3>
                    <button onclick="toggleServerSettings()" style="background:transparent;border:none;color:#94A3B8;font-size:1.2rem;cursor:pointer;">&times;</button>
                </div>
                <p style="font-size:13px;color:#94A3B8;margin-bottom:16px;line-height:1.4;">
                    Configure your live backend URL (e.g. Render / Netlify Functions) or switch directly to Pitch Demo Mode for presentations.
                </p>
                <div style="margin-bottom:16px;">
                    <label style="display:block;font-size:12px;font-weight:600;margin-bottom:6px;color:#CBD5E1;">Custom Backend API URL</label>
                    <input type="text" id="customApiUrlInput" value="${currentUrl}" placeholder="e.g. https://schoolsync-app.onrender.com/api" style="width:100%;padding:10px 12px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.2);border-radius:8px;color:#FFF;font-size:13px;box-sizing:border-box;">
                    <span style="font-size:11px;color:#94A3B8;display:block;margin-top:4px;">Leave blank to use default (/api or Netlify Serverless Functions).</span>
                </div>
                <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:20px;">
                    <button type="button" onclick="saveServerSettings()" style="padding:10px 16px;background:linear-gradient(135deg,#6366F1,#8B5CF6);color:#FFF;border:none;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;">
                        Save Settings
                    </button>
                    <button type="button" onclick="toggleServerSettings()" style="padding:10px 16px;background:rgba(255,255,255,0.1);color:#CBD5E1;border:none;border-radius:8px;font-size:13px;cursor:pointer;">
                        Close
                    </button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    } else {
        modal.remove();
    }
}

function saveServerSettings() {
    const input = document.getElementById('customApiUrlInput');
    if (input) {
        const val = input.value.trim();
        if (val) {
            localStorage.setItem('schoolsync_api_url', val);
        } else {
            localStorage.removeItem('schoolsync_api_url');
        }
    }
    toggleServerSettings();
    showAlert('loginAlert', 'Settings saved. Try signing in now!', 'success');
}

// ---------- Forgot Password ----------
function handleForgotPassword(e) {
    if (e && e.preventDefault) e.preventDefault();
    const email = document.getElementById('resetEmail')?.value.trim();
    if (!email) { showAlert('resetAlert', 'Please enter your User ID'); return false; }
    const btn = e.target.querySelector('.auth-btn');
    if (btn) {
        btn.innerHTML = '<i class="bi bi-arrow-repeat" style="animation:spin 1s linear infinite"></i>&nbsp; Sending...';
        btn.disabled = true;
    }
    setTimeout(() => {
        const resetForm = document.getElementById('resetForm');
        const resetSuccess = document.getElementById('resetSuccess');
        if (resetForm) resetForm.style.display = 'none';
        if (resetSuccess) resetSuccess.classList.add('show');
    }, 1000);
    return false;
}

// ---------- Spin animation ----------
const style = document.createElement('style');
style.textContent = '@keyframes spin { from { transform:rotate(0deg); } to { transform:rotate(360deg); } }';
document.head.appendChild(style);
