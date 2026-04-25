/**
 * ============================================================
 * AUTH.JS - Authentication Logic
 * Login uses DB.auth.login() (Supabase) with localStorage fallback.
 * No Google/Microsoft login - only User ID + Password.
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
    text.textContent = message;
    const icon = alert.querySelector('i');
    if (icon) icon.className = type === 'success' ? 'bi bi-check-circle-fill' : 'bi bi-exclamation-circle-fill';
    setTimeout(() => alert.classList.remove('show'), 5000);
}

// ---------- Demo credential quick-fill ----------
function fillDemo(userId, password, role) {
    const uEl = document.getElementById('loginUserId');
    const pEl = document.getElementById('loginPassword');
    const rEl = document.getElementById('loginRole');
    if (uEl) uEl.value = userId;
    if (pEl) pEl.value = password;
    if (rEl) rEl.value = role;
}

// ---------- Login Handler (async) ----------
async function handleLogin(e) {
    e.preventDefault();

    const userId = document.getElementById('loginUserId').value.trim();
    const password = document.getElementById('loginPassword').value;
    const role = document.getElementById('loginRole').value;

    if (!userId || !password || !role) {
        showAlert('loginAlert', 'Please fill in all fields');
        return false;
    }

    const btn = e.target.querySelector('.auth-btn');
    btn.innerHTML = '<i class="bi bi-arrow-repeat" style="animation:spin 1s linear infinite"></i>&nbsp; Signing in...';
    btn.disabled = true;

    // ── Login via AuthStore (routes to Supabase natively, or local API/Cache) ──
    let userResult = null;
    try {
        if (typeof AuthStore !== 'undefined' && AuthStore.loginAsync) {
            userResult = await AuthStore.loginAsync(userId, password, role);
        } else if (typeof AuthStore !== 'undefined') {
            userResult = AuthStore.validate(userId, password, role);
        }
    } catch (err) {
        console.error('[Auth] Login error:', err);
    }

    if (!userResult) {
        btn.innerHTML = '<i class="bi bi-box-arrow-in-right"></i>&nbsp; Sign In';
        btn.disabled = false;
        showAlert('loginAlert', 'Invalid User ID or Password. Please try again.');
        return false;
    }

    if (userResult.blocked) {
        btn.innerHTML = '<i class="bi bi-box-arrow-in-right"></i>&nbsp; Sign In';
        btn.disabled = false;
        showAlert('loginAlert', 'Your account has been blocked. Contact your administrator.');
        return false;
    }

    // Build session
    const userData = {
        userId: userResult.userId || userId,
        name: userResult.name,
        role: role,
        school: userResult.schoolName || (role === 'superadmin' ? 'SchoolSync Platform' : ''),
        schoolId: userResult.schoolId || null,
        avatar: userResult.name ? userResult.name.charAt(0).toUpperCase() : 'U'
    };

    localStorage.setItem('schoolsync_user', JSON.stringify(userData));
    localStorage.setItem('schoolsync_role', role);
    window.location.href = 'app.html';
    return false;
}

// ---------- Forgot Password (placeholder) ----------
function handleForgotPassword(e) {
    e.preventDefault();
    const email = document.getElementById('resetEmail')?.value.trim();
    if (!email) { showAlert('resetAlert', 'Please enter your User ID'); return false; }
    const btn = e.target.querySelector('.auth-btn');
    btn.innerHTML = '<i class="bi bi-arrow-repeat" style="animation:spin 1s linear infinite"></i>&nbsp; Sending...';
    btn.disabled = true;
    setTimeout(() => {
        document.getElementById('resetForm').style.display = 'none';
        document.getElementById('resetSuccess').classList.add('show');
    }, 1000);
    return false;
}

// ---------- Spin animation ----------
const style = document.createElement('style');
style.textContent = '@keyframes spin { from { transform:rotate(0deg); } to { transform:rotate(360deg); } }';
document.head.appendChild(style);

// ---------- Init on page load ----------
document.addEventListener('DOMContentLoaded', () => {
    if (typeof AuthStore !== 'undefined') AuthStore.init();
});
