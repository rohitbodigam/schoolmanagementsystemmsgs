/**
 * ============================================================
 * AI ROUTES — SchoolSync AI-Powered Features
 * ============================================================
 * Endpoints:
 *   POST /api/ai/chat             — General AI chatbot
 *   POST /api/ai/announcement     — Generate professional announcement
 *   POST /api/ai/insights         — Generate school data insights
 *   POST /api/ai/report-summary   — Summarise report data
 *   GET  /api/ai/status           — Check AI availability
 * ============================================================
 */
const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const supabase = require('../lib/supabase');
const AI = require('../lib/ai');
const authMiddleware = require('../middleware/auth');

// ── Per-user rate limiter (extra safety layer) ────────────────
const aiLimiter = rateLimit({
    windowMs: 60 * 1000,  // 1 minute
    max: 10,              // 10 AI requests per user per minute
    keyGenerator: (req) => req.user?.userId || 'anonymous',
    message: { error: 'Too many AI requests. Please wait a moment.' }
});

router.use(aiLimiter);

// ══════════════════════════════════════════════════════════════
//  GET /api/ai/status — Check if AI is available
// ══════════════════════════════════════════════════════════════
router.get('/status', (req, res) => {
    const isReady = AI.isConfigured();
    res.json({
        enabled: isReady,
        status: isReady ? 'online' : 'offline',
        model: AI.getModelName ? AI.getModelName() : 'gemini-2.5-flash',
        provider: 'Google Gemini AI'
    });
});

// ══════════════════════════════════════════════════════════════
//  POST /api/ai/chat — General AI chatbot
// ══════════════════════════════════════════════════════════════
router.post('/chat', async (req, res) => {
    try {
        const { message, history } = req.body;

        if (!message || typeof message !== 'string' || message.trim().length === 0) {
            return res.status(400).json({ error: 'Message is required' });
        }

        if (message.length > 2000) {
            return res.status(400).json({ error: 'Message too long (max 2000 characters)' });
        }

        // Gather context data for this user's school
        let contextData = null;
        const schoolId = req.user.schoolId;

        if (schoolId) {
            try {
                // Fetch summary data to give AI context
                const [studentsRes, feesRes, attendanceRes] = await Promise.all([
                    supabase.from('students').select('id, name, class, status, attendance_pct, avg_marks').eq('school_id', schoolId).limit(100),
                    supabase.from('fees').select('student_name, class, total_fee, paid, due, status').eq('school_id', schoolId).limit(100),
                    supabase.from('attendance').select('student_id, date, present, class').eq('school_id', schoolId).eq('date', new Date().toISOString().split('T')[0]).limit(200)
                ]);

                contextData = {
                    totalStudents: studentsRes.data?.length || 0,
                    students: (studentsRes.data || []).slice(0, 30).map(s => ({
                        name: s.name, class: s.class, status: s.status,
                        attendance: s.attendance_pct, avgMarks: s.avg_marks
                    })),
                    feesSummary: {
                        total: feesRes.data?.length || 0,
                        paid: feesRes.data?.filter(f => f.status === 'paid').length || 0,
                        pending: feesRes.data?.filter(f => f.due > 0).length || 0,
                        totalDue: feesRes.data?.reduce((sum, f) => sum + (Number(f.due) || 0), 0) || 0
                    },
                    todaysAttendance: {
                        total: attendanceRes.data?.length || 0,
                        present: attendanceRes.data?.filter(a => a.present).length || 0,
                        absent: attendanceRes.data?.filter(a => !a.present).length || 0
                    }
                };
            } catch (dbErr) {
                console.warn('[AI Chat] Could not fetch context data:', dbErr.message);
            }
        }

        const result = await AI.chat(message, contextData, history || []);

        if (result.success) {
            res.json({ success: true, reply: result.text });
        } else {
            res.status(503).json({ error: result.error });
        }
    } catch (err) {
        console.error('[AI Chat] Error:', err);
        res.status(500).json({ error: 'AI chat failed' });
    }
});

// ══════════════════════════════════════════════════════════════
//  POST /api/ai/announcement — Generate professional announcement
// ══════════════════════════════════════════════════════════════
router.post('/announcement', async (req, res) => {
    try {
        const { notes } = req.body;

        if (!notes || notes.trim().length === 0) {
            return res.status(400).json({ error: 'Notes/rough draft is required' });
        }

        if (notes.length > 3000) {
            return res.status(400).json({ error: 'Notes too long (max 3000 characters)' });
        }

        const schoolName = req.user.name || 'Our School';
        const result = await AI.generateAnnouncement(notes, schoolName);

        if (result.success) {
            res.json({ success: true, announcement: result.text });
        } else {
            res.status(503).json({ error: result.error });
        }
    } catch (err) {
        console.error('[AI Announcement] Error:', err);
        res.status(500).json({ error: 'Failed to generate announcement' });
    }
});

// ══════════════════════════════════════════════════════════════
//  POST /api/ai/insights — Generate school data insights
// ══════════════════════════════════════════════════════════════
router.post('/insights', async (req, res) => {
    try {
        const schoolId = req.user.schoolId;
        if (!schoolId) {
            return res.status(400).json({ error: 'School context required' });
        }

        // Fetch comprehensive school data
        const [studentsRes, feesRes, attendanceRes, marksRes] = await Promise.all([
            supabase.from('students').select('*').eq('school_id', schoolId),
            supabase.from('fees').select('*').eq('school_id', schoolId),
            supabase.from('attendance').select('*').eq('school_id', schoolId).order('date', { ascending: false }).limit(500),
            supabase.from('marks').select('*').eq('school_id', schoolId).limit(500)
        ]);

        const students = studentsRes.data || [];
        const fees = feesRes.data || [];
        const attendance = attendanceRes.data || [];
        const marks = marksRes.data || [];

        const schoolData = {
            totalStudents: students.length,
            activeStudents: students.filter(s => s.status === 'active').length,
            classCounts: {},
            feeCollection: {
                totalExpected: fees.reduce((s, f) => s + (Number(f.total_fee) || 0), 0),
                totalCollected: fees.reduce((s, f) => s + (Number(f.paid) || 0), 0),
                totalPending: fees.reduce((s, f) => s + (Number(f.due) || 0), 0),
                paidCount: fees.filter(f => f.status === 'paid').length,
                unpaidCount: fees.filter(f => f.status === 'unpaid').length,
                partialCount: fees.filter(f => f.status === 'partial').length
            },
            attendance: {
                totalRecords: attendance.length,
                presentCount: attendance.filter(a => a.present).length,
                absentCount: attendance.filter(a => !a.present).length,
                overallRate: attendance.length > 0
                    ? ((attendance.filter(a => a.present).length / attendance.length) * 100).toFixed(1) + '%'
                    : 'N/A'
            },
            academics: {
                totalExamRecords: marks.length,
                avgPercentage: marks.length > 0
                    ? (marks.reduce((s, m) => s + (Number(m.percentage) || 0), 0) / marks.length).toFixed(1) + '%'
                    : 'N/A',
                failingStudents: marks.filter(m => (Number(m.percentage) || 0) < 35).length
            }
        };

        // Count students per class
        students.forEach(s => {
            schoolData.classCounts[s.class || 'Unknown'] = (schoolData.classCounts[s.class || 'Unknown'] || 0) + 1;
        });

        const result = await AI.generateInsights(schoolData);

        if (result.success) {
            res.json({ success: true, insights: result.text, data: schoolData });
        } else {
            res.status(503).json({ error: result.error });
        }
    } catch (err) {
        console.error('[AI Insights] Error:', err);
        res.status(500).json({ error: 'Failed to generate insights' });
    }
});

// ══════════════════════════════════════════════════════════════
//  POST /api/ai/report-summary — Summarise report data
// ══════════════════════════════════════════════════════════════
router.post('/report-summary', async (req, res) => {
    try {
        const { data, reportType } = req.body;

        if (!data || !reportType) {
            return res.status(400).json({ error: 'data and reportType are required' });
        }

        const result = await AI.generateReportSummary(data, reportType);

        if (result.success) {
            res.json({ success: true, summary: result.text });
        } else {
            res.status(503).json({ error: result.error });
        }
    } catch (err) {
        console.error('[AI Report] Error:', err);
        res.status(500).json({ error: 'Failed to generate report summary' });
    }
});

// ══════════════════════════════════════════════════════════════
//  POST /api/ai/parent-letter — Generate a parent letter
// ══════════════════════════════════════════════════════════════
router.post('/parent-letter', async (req, res) => {
    try {
        const { studentId, letterType } = req.body;
        const schoolId = req.user.schoolId;

        if (!studentId) {
            return res.status(400).json({ error: 'studentId is required' });
        }
        if (!schoolId) {
            return res.status(400).json({ error: 'School context required' });
        }

        const validTypes = ['fee_reminder', 'performance_report', 'behavior_notice', 'appreciation', 'general'];
        const type = validTypes.includes(letterType) ? letterType : 'general';

        // Fetch student data
        const [studentRes, feeRes, marksRes, attendanceRes] = await Promise.all([
            supabase.from('students').select('*').eq('id', studentId).eq('school_id', schoolId).single(),
            supabase.from('fees').select('*').eq('student_id', studentId).eq('school_id', schoolId),
            supabase.from('marks').select('*').eq('student_id', studentId).eq('school_id', schoolId),
            supabase.from('attendance').select('*').eq('student_id', studentId).eq('school_id', schoolId).order('date', { ascending: false }).limit(60)
        ]);

        if (!studentRes.data) {
            return res.status(404).json({ error: 'Student not found' });
        }

        const studentData = {
            name: studentRes.data.name,
            class: studentRes.data.class,
            roll: studentRes.data.roll,
            guardian: studentRes.data.guardian,
            attendance_pct: studentRes.data.attendance_pct,
            avg_marks: studentRes.data.avg_marks,
            fees: feeRes.data?.map(f => ({
                total: f.total_fee, paid: f.paid, due: f.due, status: f.status, due_date: f.due_date
            })) || [],
            recentMarks: marksRes.data?.slice(0, 3).map(m => ({
                exam: m.exam_name, percentage: m.percentage, total: m.total
            })) || [],
            recentAttendance: {
                totalDays: attendanceRes.data?.length || 0,
                present: attendanceRes.data?.filter(a => a.present).length || 0,
                absent: attendanceRes.data?.filter(a => !a.present).length || 0
            }
        };

        const schoolName = req.user.name || 'Our School';
        const result = await AI.generateParentLetter(studentData, type, schoolName);

        if (result.success) {
            res.json({ success: true, letter: result.text, studentName: studentRes.data.name });
        } else {
            res.status(503).json({ error: result.error });
        }
    } catch (err) {
        console.error('[AI Parent Letter] Error:', err);
        res.status(500).json({ error: 'Failed to generate parent letter' });
    }
});

// ══════════════════════════════════════════════════════════════
//  POST /api/ai/lesson-plan — Generate a lesson plan
// ══════════════════════════════════════════════════════════════
router.post('/lesson-plan', async (req, res) => {
    try {
        const { subject, topic, classLevel, duration } = req.body;

        if (!subject || !topic || !classLevel) {
            return res.status(400).json({ error: 'subject, topic, and classLevel are required' });
        }

        if (topic.length > 500) {
            return res.status(400).json({ error: 'Topic is too long (max 500 characters)' });
        }

        const result = await AI.generateLessonPlan(subject, topic, classLevel, duration);

        if (result.success) {
            res.json({ success: true, lessonPlan: result.text });
        } else {
            res.status(503).json({ error: result.error });
        }
    } catch (err) {
        console.error('[AI Lesson Plan] Error:', err);
        res.status(500).json({ error: 'Failed to generate lesson plan' });
    }
});

// ══════════════════════════════════════════════════════════════
//  POST /api/ai/student-analysis — Analyze individual student
// ══════════════════════════════════════════════════════════════
router.post('/student-analysis', async (req, res) => {
    try {
        const { studentId } = req.body;
        const schoolId = req.user.schoolId;

        if (!studentId) {
            return res.status(400).json({ error: 'studentId is required' });
        }
        if (!schoolId) {
            return res.status(400).json({ error: 'School context required' });
        }

        // Fetch comprehensive student data
        const [studentRes, marksRes, attendanceRes, feeRes] = await Promise.all([
            supabase.from('students').select('*').eq('id', studentId).eq('school_id', schoolId).single(),
            supabase.from('marks').select('*').eq('student_id', studentId).eq('school_id', schoolId).order('created_at', { ascending: false }),
            supabase.from('attendance').select('*').eq('student_id', studentId).eq('school_id', schoolId).order('date', { ascending: false }).limit(90),
            supabase.from('fees').select('*').eq('student_id', studentId).eq('school_id', schoolId)
        ]);

        if (!studentRes.data) {
            return res.status(404).json({ error: 'Student not found' });
        }

        const student = studentRes.data;
        const marks = marksRes.data || [];
        const attendance = attendanceRes.data || [];
        const fees = feeRes.data || [];

        const studentData = {
            name: student.name,
            class: student.class,
            roll: student.roll,
            status: student.status,
            gender: student.gender,
            overall_attendance_pct: student.attendance_pct,
            overall_avg_marks: student.avg_marks,
            examResults: marks.map(m => ({
                exam: m.exam_name,
                math: m.math, english: m.english, science: m.science,
                hindi: m.hindi, social: m.social, cs: m.cs,
                total: m.total, percentage: m.percentage
            })),
            attendanceLast90Days: {
                totalRecords: attendance.length,
                present: attendance.filter(a => a.present).length,
                absent: attendance.filter(a => !a.present).length,
                rate: attendance.length > 0
                    ? ((attendance.filter(a => a.present).length / attendance.length) * 100).toFixed(1) + '%'
                    : 'N/A'
            },
            feeStatus: {
                totalFee: fees.reduce((s, f) => s + (Number(f.total_fee) || 0), 0),
                totalPaid: fees.reduce((s, f) => s + (Number(f.paid) || 0), 0),
                totalDue: fees.reduce((s, f) => s + (Number(f.due) || 0), 0),
                records: fees.map(f => ({ status: f.status, due: f.due, due_date: f.due_date }))
            }
        };

        const result = await AI.analyzeStudent(studentData);

        if (result.success) {
            res.json({ success: true, analysis: result.text, student: { name: student.name, class: student.class, id: student.id } });
        } else {
            res.status(503).json({ error: result.error });
        }
    } catch (err) {
        console.error('[AI Student Analysis] Error:', err);
        res.status(500).json({ error: 'Failed to analyze student' });
    }
});

// Generate Timetable (AI powered)
router.post('/timetable', authMiddleware.verifyToken, async (req, res) => {
    try {
        const { className, emptyGrid, subjects, teacherMap, otherClasses } = req.body;
        
        if (!className || !emptyGrid) {
            return res.status(400).json({ error: 'Missing required parameters' });
        }

        const classData = {
            className,
            subjectsToAssign: subjects,
            teacherMap: teacherMap,
            emptyTimetableStructure: emptyGrid,
            busyTeacherSlots: otherClasses
        };

        const result = await AI.generateTimetable(classData);

        if (result.success) {
            try {
                const parsedGrid = JSON.parse(result.text);
                res.json({ success: true, grid: parsedGrid });
            } catch(e) {
                console.error("Failed to parse AI Timetable JSON", result.text);
                res.status(500).json({ error: 'AI returned invalid JSON' });
            }
        } else {
            res.status(503).json({ error: result.error });
        }
    } catch (err) {
        console.error('[AI Timetable] Error:', err);
        res.status(500).json({ error: 'Failed to generate timetable' });
    }
});

module.exports = router;
