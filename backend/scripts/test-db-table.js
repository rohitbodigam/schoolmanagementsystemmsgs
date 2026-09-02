const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const supabase = require('../lib/supabase');

async function testTable() {
    const { data, error } = await supabase.from('whatsapp_connections').select('*');
    console.log('Error:', error);
    console.log('Data:', data);
}

testTable();
