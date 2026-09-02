require('dotenv').config();
const ai = require('./lib/ai');

async function testAI() {
    console.log("Configured:", ai.isConfigured());
    const res = await ai.chat("Hello, what can you do?");
    console.log("Response:", res);
}

testAI();
