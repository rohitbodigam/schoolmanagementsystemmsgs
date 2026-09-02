/**
 * ============================================================
 * AI.JS — Google Gemini AI Service (Universal & Unrestricted)
 * ============================================================
 * Full-featured AI service powered by Google Gemini.
 * Capable of answering general knowledge, coding, science,
 * literature, writing, analytics, and school operations.
 * ============================================================
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
require('dotenv').config();

const { GoogleGenerativeAI } = require('@google/generative-ai');

// ── Initialise Gemini ─────────────────────────────────────────
const API_KEY = process.env.GEMINI_API_KEY;
let genAI = null;
let model = null;
let currentModelName = 'gemini-2.5-flash';

if (API_KEY) {
    try {
        genAI = new GoogleGenerativeAI(API_KEY);
        // Default to modern Gemini model
        currentModelName = 'gemini-2.5-flash';
        model = genAI.getGenerativeModel({ model: currentModelName });
        console.log(`✅ Google Gemini AI initialised (${currentModelName})`);
    } catch (e) {
        console.error('⚠️ Failed to initialize Gemini with primary model, trying fallback...', e.message);
        try {
            currentModelName = 'gemini-1.5-flash';
            model = genAI.getGenerativeModel({ model: currentModelName });
            console.log(`✅ Google Gemini AI initialised with fallback (${currentModelName})`);
        } catch (e2) {
            console.error('⚠️ Gemini initialization failed:', e2.message);
        }
    }
} else {
    console.warn('⚠️  GEMINI_API_KEY not set — AI features will use client demo mode');
}

// ── Rate-limit tracker ────────────────────────────────────────
const rateLimiter = {
    requests: [],
    MAX_PER_MINUTE: 30,
    MAX_PER_DAY: 2000,

    canMakeRequest() {
        const now = Date.now();
        this.requests = this.requests.filter(t => now - t < 60000);
        const todayStart = new Date().setHours(0, 0, 0, 0);
        const todayCount = this.requests.filter(t => t >= todayStart).length;

        if (this.requests.length >= this.MAX_PER_MINUTE) return { ok: false, reason: 'rate_limit_minute', waitMs: 60000 - (now - this.requests[0]) };
        if (todayCount >= this.MAX_PER_DAY) return { ok: false, reason: 'rate_limit_day' };
        return { ok: true };
    },

    recordRequest() {
        this.requests.push(Date.now());
    }
};

// ── Core generation function ──────────────────────────────────
async function generateContent(prompt, options = {}) {
    if (!model && API_KEY) {
        try {
            genAI = new GoogleGenerativeAI(API_KEY);
            model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
        } catch (e) {}
    }

    if (!model) {
        return { success: false, error: 'AI is not configured. Please check GEMINI_API_KEY.' };
    }

    const check = rateLimiter.canMakeRequest();
    if (!check.ok) {
        return {
            success: false,
            error: check.reason === 'rate_limit_minute'
                ? 'AI is busy processing requests. Please wait a few seconds and try again.'
                : 'Daily AI request limit reached. Please try again later.'
        };
    }

    try {
        rateLimiter.recordRequest();

        const generationConfig = {
            temperature: options.temperature ?? 0.7,
            maxOutputTokens: options.maxTokens ?? 2048,
        };

        const result = await model.generateContent({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig,
        });

        const text = result.response.text();
        return { success: true, text };
    } catch (err) {
        console.error('[AI] Generation error:', err.message);

        // If primary model failed with 404 or unsupported, try fallback model
        if ((err.message?.includes('404') || err.message?.includes('not found')) && currentModelName !== 'gemini-1.5-flash') {
            console.log('[AI] Switching to fallback model gemini-1.5-flash...');
            currentModelName = 'gemini-1.5-flash';
            model = genAI.getGenerativeModel({ model: currentModelName });
            return generateContent(prompt, options);
        }

        if (err.message?.includes('429') && !options._retried) {
            console.log('[AI] Rate limited by Google, retrying in 3s...');
            await new Promise(r => setTimeout(r, 3000));
            return generateContent(prompt, { ...options, _retried: true });
        }

        return { success: false, error: `AI generation failed: ${err.message || 'Please try again'}` };
    }
}

// ── Universal System prompts ──────────────────────────────────
const SYSTEM_PROMPTS = {
    chatbot: `You are SchoolSync AI, an advanced, highly knowledgeable, and friendly AI assistant powered by Google Gemini.

You have full general intelligence capabilities and can answer ANY question across all domains, including:
- General knowledge, world facts, science, physics, chemistry, biology, mathematics, and philosophy
- Software engineering, programming (JavaScript, Python, C++, HTML/CSS, SQL, etc.), code debugging, and tech explanations
- Creative writing, essays, speeches, professional emails, debate arguments, and poetry
- Academic tutoring, homework problem solving, step-by-step math solutions, and study strategies
- School management, student performance insights, attendance analytics, and fee administration (when school context data is provided)

Core Directives:
1. Answer ANY and EVERY question the user asks with deep knowledge, clarity, and precision.
2. NEVER refuse a question simply because it is outside school administration — you are a universal AI assistant for students, teachers, and administrators.
3. When specific school context data is provided in the prompt, reference that data accurately to help the user manage their school. When general questions are asked, use your full world knowledge.
4. Use clean, readable markdown formatting with bolding, lists, and code blocks where helpful.`,

    announcement: `You are a professional school communication writer.
Turn rough notes from a school administrator into clear, polished, and engaging announcements for parents, teachers, and students.
Format with a clear subject line and bullet points where helpful. Keep tone welcoming and professional.`,

    insights: `You are an educational data analyst for a school management system.
Analyze the provided school data and generate actionable, high-impact insights and recommendations formatted with clear headers and bullet points.`,

    report_summary: `You are an educational reporting specialist.
Summarize the provided data into a concise, professional executive paragraph highlighting key metrics, trends, and achievements.`,

    lesson_plan: `You are an experienced curriculum designer and teacher educator.
Create a structured, engaging lesson plan based on the provided topic, subject, grade level, and duration.
Include: Objectives, Hook/Warm-Up (5 min), Direct Instruction, Interactive Group Activity, Formative Assessment, and Homework.`,

    timetable: `You are an expert school schedule optimizer.
Generate a balanced weekly timetable JSON array distributing core and elective subjects across periods without scheduling conflicts.`
};

// ── Feature helpers ───────────────────────────────────────────
async function generateAnnouncement(roughNotes, schoolName) {
    const prompt = `${SYSTEM_PROMPTS.announcement}\n\nSchool: ${schoolName || 'St. Ignatius Academy'}\n\nRough notes:\n"${roughNotes}"\n\nGenerate a professional announcement:`;
    return generateContent(prompt, { temperature: 0.6, maxTokens: 800 });
}

async function chat(userMessage, contextData = null, conversationHistory = []) {
    let contextSection = '';
    if (contextData) {
        contextSection = `\n\n[Active School Context Data]:\n${JSON.stringify(contextData, null, 2)}\n`;
    }

    let historyText = '';
    if (conversationHistory.length > 0) {
        historyText = '\n\n[Conversation History]:\n' + conversationHistory.map(msg =>
            `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}`
        ).join('\n');
    }

    const prompt = `${SYSTEM_PROMPTS.chatbot}${contextSection}${historyText}\n\nUser: ${userMessage}\n\nAssistant:`;
    return generateContent(prompt, { temperature: 0.7, maxTokens: 2048 });
}

async function generateInsights(schoolData) {
    const prompt = `${SYSTEM_PROMPTS.insights}\n\nSchool Data:\n${JSON.stringify(schoolData, null, 2)}\n\nGenerate insights:`;
    return generateContent(prompt, { temperature: 0.5, maxTokens: 1024 });
}

async function generateReportSummary(reportData, reportType) {
    const prompt = `${SYSTEM_PROMPTS.report_summary}\n\nReport Type: ${reportType}\nData:\n${JSON.stringify(reportData, null, 2)}\n\nSummary:`;
    return generateContent(prompt, { temperature: 0.4, maxTokens: 512 });
}

async function generateLessonPlan(subject, topic, classLevel, duration) {
    const prompt = `${SYSTEM_PROMPTS.lesson_plan}\n\nSubject: ${subject}\nTopic: ${topic}\nClass Level: ${classLevel}\nDuration: ${duration || '45 minutes'}\n\nGenerate the lesson plan:`;
    return generateContent(prompt, { temperature: 0.7, maxTokens: 1500 });
}

async function generateTimetable(classData) {
    const prompt = `${SYSTEM_PROMPTS.timetable}\n\nData:\n${JSON.stringify(classData, null, 2)}\n\nGenerate timetable JSON:`;
    const result = await generateContent(prompt, { temperature: 0.2, maxTokens: 1024 });
    if (result.success) {
        let cleanText = result.text.trim();
        if (cleanText.startsWith('```json')) cleanText = cleanText.substring(7);
        if (cleanText.startsWith('```')) cleanText = cleanText.substring(3);
        if (cleanText.endsWith('```')) cleanText = cleanText.substring(0, cleanText.length - 3);
        result.text = cleanText.trim();
    }
    return result;
}

module.exports = {
    generateContent,
    generateAnnouncement,
    chat,
    generateInsights,
    generateReportSummary,
    generateLessonPlan,
    generateTimetable,
    isConfigured: () => !!model || !!API_KEY,
    getModelName: () => currentModelName
};
