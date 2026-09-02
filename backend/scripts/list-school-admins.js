const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const supabase = require('../lib/supabase');

async function listAdmins() {
    const { data: users } = await supabase.from('users').select('*').eq('role', 'schooladmin');
    console.log('School Admins:', users);
}
listAdmins();
