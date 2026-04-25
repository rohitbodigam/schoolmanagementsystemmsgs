/**
 * ============================================================
 * SUPABASE-CLIENT.JS
 * ============================================================
 * SETUP INSTRUCTIONS:
 * 1. Go to https://supabase.com → create free account → new project
 * 2. Go to Project Settings → API
 * 3. Replace the two values below with your real credentials
 * 4. Run supabase-schema.sql in the Supabase SQL Editor
 * ============================================================
 */

// Using var to guarantee global scope across all script files
var SUPABASE_URL  = 'https://cmxpyivlzsrribucdial.supabase.co';
var SUPABASE_ANON = 'sb_publishable_shelJM0joo9rqEVnW9WEXg__h8B_jR1';

// ── Detect if credentials have been filled in ────────────────
var DB_READY = (
    SUPABASE_URL  !== 'YOUR_SUPABASE_URL' &&
    SUPABASE_ANON !== 'YOUR_SUPABASE_ANON_KEY' &&
    SUPABASE_URL.startsWith('https://')
);

// ── Create Supabase client (only if credentials are present) ──
// The Supabase CDN script defines window.supabase as the library object.
// We overwrite it with the actual client instance.
if (DB_READY) {
    try {
        let token = localStorage.getItem('schoolsync_token');
        
        // Simple JWT Expiration Check
        if (token) {
            try {
                const payload = JSON.parse(atob(token.split('.')[1]));
                if (payload.exp * 1000 < Date.now()) {
                    console.warn('[SchoolSync] JWT Expired. Please log in again.');
                    localStorage.removeItem('schoolsync_token');
                    token = null;
                }
            } catch (e) {
                token = null;
            }
        }

        const options = token ? { global: { headers: { Authorization: `Bearer ${token}` } } } : {};
        supabase = supabase.createClient(SUPABASE_URL, SUPABASE_ANON, options);
        console.log('%c[SchoolSync] ✅ Supabase connected (JWT Secure)', 'color:#10B981;font-weight:bold');
    } catch (e) {
        console.error('[SchoolSync] ❌ Failed to create Supabase client:', e);
        DB_READY = false;
        supabase = null;
    }
} else {
    supabase = null;
    console.warn('[SchoolSync] ⚠️ Supabase credentials not set. Running in localStorage fallback mode.');
    console.warn('[SchoolSync] → Open js/supabase-client.js and fill in SUPABASE_URL and SUPABASE_ANON_KEY');
}

// ── Cloudinary Configuration ──────────────────────────────────
var CLOUDINARY_CLOUD_NAME = 'YOUR_CLOUD_NAME';
var CLOUDINARY_UPLOAD_PRESET = 'YOUR_UPLOAD_PRESET';

var CLOUDINARY_READY = (
    CLOUDINARY_CLOUD_NAME !== 'YOUR_CLOUD_NAME' &&
    CLOUDINARY_UPLOAD_PRESET !== 'YOUR_UPLOAD_PRESET'
);
