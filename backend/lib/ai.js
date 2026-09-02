/**
 * ============================================================
 * AI.JS — Google Gemini AI Service
 * ============================================================
 * Centralised AI service for all AI features.
 * Handles:
 *   - Gemini API initialisation
 *   - Rate-limit aware retries
 *   - System context for school data
 * ============================================================
 */
const { GoogleGenerativeAI } = require('@google/generative-ai');

// ── Initialise Gemini ─────────────────────────────────────────
const API_KEY = process.env.GEMINI_API_KEY;
let genAI = null;
let model = null;

if (API_KEY) {
    genAI = new GoogleGenerativeAI(API_KEY);
    model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    console.log('✅ Gemini AI initialised (gemini-2.5-flash)');
} else {
    console.warn('⚠️  GEMINI_API_KEY not set — AI features will be disabled');
}

// ── Rate-limit tracker ────────────────────────────────────────
const rateLimiter = {
    requests: [],
    MAX_PER_MINUTE: 14,
    MAX_PER_DAY: 1400,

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
    if (!model) {
        return { success: false, error: 'AI is not configured. Please add GEMINI_API_KEY to .env' };
    }

    const check = rateLimiter.canMakeRequest();
    if (!check.ok) {
        return {
            success: false,
            error: check.reason === 'rate_limit_minute'
                ? 'AI is busy. Please wait a moment and try again.'
                : 'Daily AI limit reached. Try again tomorrow.'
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

        if (err.message?.includes('429') && !options._retried) {
            console.log('[AI] Rate limited by Google, retrying in 5s...');
            await new Promise(r => setTimeout(r, 5000));
            return generateContent(prompt, { ...options, _retried: true });
        }

        return { success: false, error: 'AI generation failed. Please try again.' };
    }
}

// ── System prompts ────────────────────────────────────────────
const SYSTEM_PROMPTS = {
    announcement: `You are a professional school communication assistant.
Take rough notes from a school administrator and turn them into clear, professional, well-structured school announcements.
Rules:
- Use formal but warm language suitable for parents and students
- Include all key details (date, time, venue, requirements)
- Keep it concise (max 200 words)
- Format with a clear subject line
- Do NOT add information that wasn't provided`,

    chatbot: `You are SchoolSync AI, a helpful assistant for a school management system.
You help administrators, teachers, students, and parents with queries about:
- Attendance records and patterns
- Fee payment status and dues
- Student academic performance
- School announcements and events
- General school management questions
Rules:
- Be concise and helpful
- If you are given school data context, use it to answer accurately
- If you don't have specific data, say so honestly
- Format responses with clear bullet points when listing information
- Keep responses under 300 words
- Never make up student names, marks, or financial data`,

    insights: `You are a data analyst for a school management system.
Analyze the provided school data and generate actionable insights.
Rules:
- Highlight concerning trends (low attendance, failing students, unpaid fees)
- Provide specific numbers and percentages
- Suggest actionable recommendations
- Be concise — use bullet points
- Prioritize the most critical issues first
- Format output as a brief executive summary (max 250 words)`,

    report_summary: `You are a report generator for a school management system.
Summarize the provided data into a professional report paragraph.
Rules:
- Use professional language
- Include key statistics
- Highlight trends and anomalies
- Keep it under 150 words
- Do NOT include any data not present in the input`,

    parent_letter: `You are a professional school communication writer.
Generate a formal but warm letter from the school to a student's parent/guardian.
Rules:
- Use professional, respectful, and empathetic tone
- Include all relevant data provided (student name, class, specific metrics)
- Structure: greeting, context, details, action items, warm closing
- Keep it between 150-300 words
- Include placeholders [Principal Name] and [School Name] where appropriate
- Do NOT fabricate any data not provided in the input
- Format the letter with proper paragraphs`,

    lesson_plan: `You are an experienced curriculum designer and teacher trainer.
Create a detailed, structured lesson plan based on the provided topic, subject, class level, and duration.
Rules:
- Include: Learning Objectives, Materials Needed, Warm-Up Activity (5 min), Main Lesson, Student Activities, Assessment/Evaluation, Homework/Follow-Up
- Make activities age-appropriate for the specified class level
- Include at least one interactive/group activity
- Include differentiation tips for advanced and struggling students
- Keep the plan practical and easy to follow
- Use clear section headers with bullet points
- Total plan should be 300-500 words`,

    student_analysis: `You are an educational data analyst specializing in student performance.
Analyze the provided student data and generate a comprehensive performance profile.
Rules:
- Assess academic performance across subjects (identify strengths and weaknesses)
- Evaluate attendance patterns and their correlation with grades
- Identify fee payment status and any concerns
- Provide 3-5 specific, actionable recommendations
- Flag any risk indicators (failing grades, chronic absenteeism, unpaid fees)
- Rate overall performance as: Excellent / Good / Needs Improvement / At Risk
- Keep the analysis under 350 words
- Use data-driven language with specific numbers
- Do NOT invent data not present in the input`,

    timetable: `You are a school schedule optimization AI. 
Generate a JSON timetable array for a given class based on the provided subjects, teachers, and period structure.
Rules:
- You will receive a JSON structure defining the empty timetable slots. You MUST return ONLY a JSON array with the exact same structure, filling in the 'mon', 'tue', 'wed', 'thu', 'fri' fields.
- Do NOT alter periods marked as 'isBreak: true'. Keep their text identical (e.g., 'SHORT BREAK' or 'LUNCH BREAK').
- You must distribute the provided subjects evenly across the week.
- You will receive a list of "busy slots" (when teachers are teaching other classes). You MUST NOT schedule a subject if its teacher is busy in that specific day and period.
- Return ONLY valid JSON array. No markdown, no markdown formatting (\`\`\`json) and no explanation text.`
};

// ── Feature helpers ───────────────────────────────────────────
async function generateAnnouncement(roughNotes, schoolName) {
    const prompt = `${SYSTEM_PROMPTS.announcement}\n\nSchool: ${schoolName || 'Our School'}\n\nRough notes:\n"${roughNotes}"\n\nGenerate a professional school announcement:`;
    return generateContent(prompt, { temperature: 0.6, maxTokens: 512 });
}

async function chat(userMessage, contextData = null, conversationHistory = []) {
    let contextSection = '';
    if (contextData) {
        contextSection = `\n\nRelevant school data:\n${JSON.stringify(contextData, null, 2)}\n`;
    }

    let historyText = '';
    if (conversationHistory.length > 0) {
        historyText = '\n\nPrevious conversation:\n' + conversationHistory.map(msg =>
            `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}`
        ).join('\n');
    }

    const prompt = `${SYSTEM_PROMPTS.chatbot}${contextSection}${historyText}\n\nUser: ${userMessage}\n\nAssistant:`;
    return generateContent(prompt, { temperature: 0.7, maxTokens: 1024 });
}

async function generateInsights(schoolData) {
    const prompt = `${SYSTEM_PROMPTS.insights}\n\nSchool Data:\n${JSON.stringify(schoolData, null, 2)}\n\nGenerate insights:`;
    return generateContent(prompt, { temperature: 0.5, maxTokens: 1024 });
}

async function generateReportSummary(reportData, reportType) {
    const prompt = `${SYSTEM_PROMPTS.report_summary}\n\nReport Type: ${reportType}\nData:\n${JSON.stringify(reportData, null, 2)}\n\nSummary:`;
    return generateContent(prompt, { temperature: 0.4, maxTokens: 512 });
}

async function generateParentLetter(studentData, letterType, schoolName) {
    const typeDescriptions = {
        fee_reminder: 'a polite fee payment reminder',
        performance_report: 'a student academic performance update',
        behavior_notice: 'a gentle behavior concern notification',
        appreciation: 'a letter of appreciation for excellent performance',
        general: 'a general communication'
    };
    const desc = typeDescriptions[letterType] || typeDescriptions.general;
    const prompt = `${SYSTEM_PROMPTS.parent_letter}\n\nSchool: ${schoolName || '[School Name]'}\nLetter Type: ${desc}\n\nStudent Data:\n${JSON.stringify(studentData, null, 2)}\n\nGenerate the letter:`;
    return generateContent(prompt, { temperature: 0.6, maxTokens: 1024 });
}

async function generateLessonPlan(subject, topic, classLevel, duration) {
    const prompt = `${SYSTEM_PROMPTS.lesson_plan}\n\nSubject: ${subject}\nTopic: ${topic}\nClass Level: ${classLevel}\nDuration: ${duration || '45 minutes'}\n\nGenerate the lesson plan:`;
    return generateContent(prompt, { temperature: 0.7, maxTokens: 1500 });
}

async function analyzeStudent(studentData) {
    const prompt = `${SYSTEM_PROMPTS.student_analysis}\n\nStudent Data:\n${JSON.stringify(studentData, null, 2)}\n\nGenerate analysis report:`;
    return generateContent(prompt, { temperature: 0.5, maxTokens: 800 });
}

async function generateTimetable(classData) {
    const prompt = `${SYSTEM_PROMPTS.timetable}\n\nData:\n${JSON.stringify(classData, null, 2)}\n\nGenerate timetable JSON:`;
    const result = await generateContent(prompt, { temperature: 0.2, maxTokens: 1024 });
    if (result.success) {
        // Strip markdown blocks if any
        let cleanText = result.text.trim();
        if (cleanText.startsWith('```json')) cleanText = cleanText.substring(7);
        if (cleanText.startsWith('```')) cleanText = cleanText.substring(3);
        if (cleanText.endsWith('```')) cleanText = cleanText.substring(0, cleanText.length - 3);
        result.text = cleanText.trim();
    }
    return result;
}

// ── Exports ───────────────────────────────────────────────────
module.exports = {
    generateContent,
    generateAnnouncement,
    chat,
    generateInsights,
    generateReportSummary,
    generateParentLetter,
    generateLessonPlan,
    analyzeStudent,
    generateTimetable,
    isConfigured: () => !!model
};
