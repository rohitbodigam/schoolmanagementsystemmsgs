/**
 * ============================================================
 * SUPABASE.JS — Server-side Supabase Client
 * ============================================================
 * This is the ONLY place Supabase credentials exist.
 * The frontend never sees these keys.
 * ============================================================
 */
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

module.exports = supabase;
