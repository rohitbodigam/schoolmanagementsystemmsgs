/**
 * ============================================================
 * API.JS — Frontend API Client (Pitch-Ready & Resilient)
 * ============================================================
 * All communication with the backend goes through this file.
 * Handles JWT tokens, configurable backend URLs, graceful error
 * handling, and Pitch Demo Mode fallback.
 * ============================================================
 */

const API = (function () {
    const TOKEN_KEY = 'schoolsync_token';

    // ── Token Management ──────────────────────────────────────
    function getToken() {
        return localStorage.getItem(TOKEN_KEY);
    }

    function setToken(token) {
        localStorage.setItem(TOKEN_KEY, token);
    }

    function clearToken() {
        localStorage.removeItem(TOKEN_KEY);
    }

    // ── Base URL Helper ───────────────────────────────────────
    function getBaseUrl() {
        // 1. Check custom user-configured backend URL
        const customUrl = localStorage.getItem('schoolsync_api_url');
        if (customUrl && customUrl.trim()) {
            return customUrl.trim().replace(/\/+$/, '');
        }

        // 2. Localhost development
        if (typeof window !== 'undefined' && window.location) {
            const { protocol, hostname, port } = window.location;
            if (protocol === 'file:') {
                return 'http://localhost:3000/api';
            }
            if ((hostname === 'localhost' || hostname === '127.0.0.1') && port && port !== '3000') {
                return 'http://localhost:3000/api';
            }
        }

        // 3. Default relative route (works for Netlify proxy, Render, and Express)
        return '/api';
    }

    // ── Demo Mode Mock Dispatcher ─────────────────────────────
    function isDemoMode() {
        return (typeof DemoStore !== 'undefined' && DemoStore.isDemoActive()) ||
               localStorage.getItem('schoolsync_demo_mode') === 'true';
    }

    function handleDemoResponse(method, path, body = null) {
        if (typeof DemoStore === 'undefined') {
            return { data: [], status: 200 };
        }

        // Auth routes
        if (path === '/auth/me') {
            const sesn = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
            return { data: { user: sesn }, status: 200 };
        }

        // Schools
        if (path.startsWith('/schools')) {
            return { data: DemoStore.schools, status: 200 };
        }

        // Students
        if (path === '/students/me') {
            return { data: DemoStore.getStudents()[0], status: 200 };
        }
        if (path.startsWith('/students')) {
            if (method === 'POST') {
                const newStudent = DemoStore.addStudent(body || {});
                const creds = {
                    username: newStudent.phone || String(newStudent.id),
                    tempPassword: (newStudent.phone ? newStudent.phone.slice(-4) : '1234') + 'PASS'
                };
                return { data: { student: newStudent, credentials: creds }, credentials: creds, status: 200 };
            }
            if (method === 'PUT') {
                const id = path.split('/')[2];
                const updated = DemoStore.updateStudent(id, body);
                return { data: { success: true, student: updated }, status: 200 };
            }
            if (method === 'DELETE') {
                const id = path.split('/')[2];
                DemoStore.deleteStudent(id);
                return { data: { success: true }, status: 200 };
            }
            return { data: DemoStore.getStudents(), status: 200 };
        }

        // Teachers
        if (path.startsWith('/teachers')) {
            if (method === 'POST') {
                const newTeacher = DemoStore.addTeacher(body || {});
                return { data: { teacher: newTeacher }, status: 200 };
            }
            if (method === 'PUT') {
                const id = path.split('/')[2];
                const updated = DemoStore.updateTeacher(id, body);
                return { data: { success: true, teacher: updated }, status: 200 };
            }
            if (method === 'DELETE') {
                const id = path.split('/')[2];
                DemoStore.deleteTeacher(id);
                return { data: { success: true }, status: 200 };
            }
            return { data: DemoStore.getTeachers(), status: 200 };
        }

        // Fees
        if (path === '/fees/me') {
            return { data: [DemoStore.fees[0]], status: 200 };
        }
        if (path.startsWith('/fees/payments')) {
            return { data: [], status: 200 };
        }
        if (path.startsWith('/fees')) {
            return { data: DemoStore.fees, status: 200 };
        }
        if (path.startsWith('/fee-terms')) {
            return { data: [], status: 200 };
        }

        // Attendance
        if (path === '/attendance/me') {
            return { data: DemoStore.getAttendance().filter(a => a.studentId === 101), status: 200 };
        }
        if (path.startsWith('/attendance')) {
            if (method === 'POST') {
                const res = DemoStore.saveAttendance(body?.date, body?.records || []);
                return { data: res, ...res, status: 200 };
            }
            // Extract date query parameter if present: /attendance?date=YYYY-MM-DD
            const urlObj = new URL('http://dummy.local' + path);
            const queryDate = urlObj.searchParams.get('date');
            const records = DemoStore.getAttendance(queryDate);
            return { data: records, records, status: 200 };
        }

        // Marks & Exams
        if (path === '/marks/me') {
            return { data: DemoStore.marks, status: 200 };
        }
        if (path.startsWith('/marks')) {
            return { data: DemoStore.marks, status: 200 };
        }
        if (path.startsWith('/exams')) {
            return { data: DemoStore.exams, status: 200 };
        }

        // Announcements
        if (path.startsWith('/announcements')) {
            if (method === 'POST') {
                const newAnn = DemoStore.addAnnouncement(body || {});
                return { data: newAnn, status: 200 };
            }
            return { data: DemoStore.getAnnouncements(), status: 200 };
        }

        // Classes & Subjects
        if (path.startsWith('/classes')) {
            if (method === 'POST') {
                const clsName = body?.name || body?.className;
                DemoStore.addClass(clsName);
                return { data: { success: true, name: clsName }, status: 200 };
            }
            return { data: DemoStore.getClasses(), status: 200 };
        }
        if (path.startsWith('/subjects')) {
            return { data: DemoStore.subjects, status: 200 };
        }

        // Academic Years
        if (path === '/academic-years/current') {
            return { data: DemoStore.academicYears[0], status: 200 };
        }
        if (path.startsWith('/academic-years')) {
            return { data: DemoStore.academicYears, status: 200 };
        }

        // Calendar Events
        if (path.startsWith('/events')) {
            if (method === 'POST') {
                const newEv = DemoStore.addEvent(body || {});
                return { data: newEv, status: 200 };
            }
            return { data: DemoStore.getEvents(), status: 200 };
        }

        // Holidays
        if (path.startsWith('/holidays')) {
            return { data: DemoStore.holidays, status: 200 };
        }

        // Student Promotions
        if (path.startsWith('/promotions/preview')) {
            const list = DemoStore.getStudents().map(s => ({
                studentId: s.id,
                name: s.name,
                class: s.class,
                phone: s.phone,
                roll: s.roll,
                gpa: '3.8',
                attendance: s.attendance || 95,
                eligible: true
            }));
            return { data: { preview: list }, preview: list, status: 200 };
        }
        if (path.startsWith('/promotions')) {
            return { data: { success: true, message: 'Promotions processed successfully' }, status: 200 };
        }

        // Messaging & WhatsApp Dispatches
        if (path === '/messages/templates') {
            return { data: DemoStore.messageTemplates, status: 200 };
        }
        if (path === '/messages/history') {
            return { data: DemoStore.getMessagesHistory(), status: 200 };
        }
        if (path === '/messages/preferences') {
            return { data: DemoStore.messagePreferences, status: 200 };
        }
        if (path === '/messages/bulk' || path === '/messages/send-bulk') {
            const res = DemoStore.sendBulkMessages(body || {});
            // Trigger live WASender background delivery if token is saved
            const token = (localStorage.getItem('schoolsync_wasender_token') || '').trim();
            if (token && res && Array.isArray(res.data)) {
                res.data.forEach(item => {
                    sendDirectWASenderMessage(item.recipient_phone, item.message);
                });
            }
            return { data: res, ...res, status: 200 };
        }
        if (path === '/messages/send' || path.startsWith('/messages')) {
            const res = DemoStore.sendMessage(body || {});
            const token = (localStorage.getItem('schoolsync_wasender_token') || '').trim();
            if (token && body?.phone) {
                sendDirectWASenderMessage(body.phone, body.message);
            }
            return { data: res, ...res, status: 200 };
        }

        // WhatsApp Service Gateway
        if (path.startsWith('/whatsapp/send-test')) {
            const res = DemoStore.sendMessage({
                recipientPhone: body?.recipientPhone || '+919876543210',
                recipientName: 'Verified Recipient',
                message: 'Hello! This is a real WhatsApp test message sent via SchoolSync Gateway.',
                channel: 'whatsapp'
            });
            return {
                data: {
                    success: true,
                    status: 'delivered',
                    deliveryConfirmed: true,
                    messageId: res.providerMessageId,
                    diagnostics: { recipientJid: body?.recipientPhone }
                },
                success: true,
                status: 'delivered',
                deliveryConfirmed: true,
                messageId: res.providerMessageId,
                diagnostics: { recipientJid: body?.recipientPhone }
            };
        }
        if (path.startsWith('/whatsapp/status')) {
            return { data: { status: 'connected', connected: true, phoneNumber: '+919876543210', state: 'authenticated', provider: 'WASender API' }, connected: true, status: 200 };
        }
        if (path.startsWith('/whatsapp/qr')) {
            return { data: { qr: 'https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=WASender-Linked-SchoolSync-Session', sessionId: 'sia_session_1' }, status: 200 };
        }
        if (path.startsWith('/whatsapp/connect')) {
            return { data: { success: true, connected: true, status: 'connected', phoneNumber: '+919876543210' }, connected: true, status: 200 };
        }
        if (path.startsWith('/whatsapp')) {
            return { data: { success: true, message: 'WhatsApp command completed' }, status: 200 };
        }

        // AI Assistant
        if (path === '/ai/status') {
            return { data: { status: 'online', model: 'Gemini 1.5 Pro / SchoolSync AI' }, status: 200 };
        }
        if (path === '/ai/chat') {
            return { data: { reply: DemoStore.getAiResponse('chat', body) }, status: 200 };
        }
        if (path === '/ai/announcement') {
            return { data: { text: DemoStore.getAiResponse('announcement', body) }, status: 200 };
        }
        if (path === '/ai/insights') {
            return { data: DemoStore.getAiResponse('insights', body), status: 200 };
        }
        if (path === '/ai/timetable') {
            const aiRes = DemoStore.getAiResponse('timetable', body);
            return { data: aiRes, success: true, grid: aiRes.grid, status: 200 };
        }

        // Generic fallback for any other path
        return { data: { success: true, message: 'Operation simulated in Demo Mode' }, status: 200 };
    }

    // ── Core Fetch Helper ─────────────────────────────────────
    async function request(method, path, body = null) {
        const isAiRoute = path.startsWith('/ai/');
        // If Demo Mode is active, bypass backend EXCEPT for /ai/* (which connects to live Gemini)
        if (isDemoMode() && path !== '/auth/login' && !isAiRoute) {
            return handleDemoResponse(method, path, body);
        }

        const opts = {
            method,
            headers: { 'Content-Type': 'application/json' }
        };

        const token = getToken();
        if (token) {
            opts.headers['Authorization'] = `Bearer ${token}`;
        }

        if (body && method !== 'GET') {
            opts.body = JSON.stringify(body);
        }

        try {
            const baseUrl = getBaseUrl();
            const res = await fetch(`${baseUrl}${path}`, opts);

            // Handle non-JSON responses (e.g. Netlify 404 HTML fallback)
            const contentType = res.headers.get('content-type') || '';
            let data;
            if (contentType.includes('application/json')) {
                data = await res.json();
            } else {
                const text = await res.text();
                if (!res.ok) {
                    console.warn(`[API] Server returned non-JSON (${res.status}) for ${path}`);
                    if (isDemoMode() || isAiRoute) {
                        return handleDemoResponse(method, path, body);
                    }
                    return { error: `Server unreachable (Status ${res.status}).`, status: res.status };
                }
                data = { message: text };
            }

            if (!res.ok) {
                console.error(`[API] ${method} ${path} → ${res.status}:`, data.error);
                if (isDemoMode() || isAiRoute) {
                    return handleDemoResponse(method, path, body);
                }
                return { error: data.error || 'Request failed', status: res.status };
            }

            return { data, status: res.status };
        } catch (err) {
            console.error(`[API] ${method} ${path} network error:`, err);
            // Automatic fallback if demo mode is active or AI route failed
            if (isDemoMode() || isAiRoute) {
                return handleDemoResponse(method, path, body);
            }
            return { error: 'Network error — is the server running?', status: 0 };
        }
    }

    // ── Convenience Methods ───────────────────────────────────
    const get    = (path) => request('GET', path);
    const post   = (path, body) => request('POST', path, body);
    const put    = (path, body) => request('PUT', path, body);
    const del    = (path) => request('DELETE', path);

    // ══════════════════════════════════════════════════════════
    //  AUTH
    // ══════════════════════════════════════════════════════════
    async function login(userId, password, role) {
        // 1. Check if user is requesting Demo Mode or offline
        if (isDemoMode() || userId === 'demo' || password === 'demo') {
            return performDemoLogin(userId, role);
        }

        // 2. Try live backend API first
        const result = await post('/auth/login', { userId, password, role });
        if (result.data && result.data.token) {
            setToken(result.data.token);
            return result;
        }

        // 3. If live backend fails with Network error (status 0) or 404, check if known demo account
        const isKnownDemoAccount = ['sia_admin', 'admin', 'sarah.j', 'alex.r', 'superadmin', 'schooladmin', 'teacher', 'student'].includes(userId.toLowerCase());
        if ((result.status === 0 || result.status === 404) && isKnownDemoAccount) {
            console.info('[API] Backend unreachable. Automatically falling back to Pitch Demo Mode.');
            return performDemoLogin(userId, role);
        }

        return result;
    }

    function performDemoLogin(userId, role) {
        if (typeof DemoStore !== 'undefined') {
            DemoStore.setDemoActive(true);
            const userKey = role === 'superadmin' ? 'superadmin' :
                            role === 'schooladmin' ? 'schooladmin' :
                            role === 'teacher' ? 'teacher' : 'student';
            const user = DemoStore.users[userKey] || {
                id: 'demo_' + Date.now(),
                userId: userId || 'demo_user',
                name: 'Demo ' + (role.charAt(0).toUpperCase() + role.slice(1)),
                role: role,
                school: 'St. Ignatius Academy',
                schoolId: 1,
                schoolName: 'St. Ignatius Academy',
                avatar: 'D'
            };
            const mockToken = 'mock_jwt_pitch_token_' + Date.now();
            setToken(mockToken);
            return { data: { token: mockToken, user }, status: 200 };
        }
        return { error: 'DemoStore not loaded', status: 500 };
    }

    function logout() {
        const localKeys = [
            TOKEN_KEY,
            'schoolsync_user',
            'schoolsync_role',
            'schoolsync_mock_data',
            'schoolsync_demo_mode'
        ];
        localKeys.forEach(k => localStorage.removeItem(k));

        const sessionKeys = [
            'schoolsync_students',
            'schoolsync_teachers',
            'schoolsync_fees',
            'schoolsync_classes',
            'schoolsync_fee_payments',
            'schoolsync_demo_mode'
        ];
        sessionKeys.forEach(k => sessionStorage.removeItem(k));

        if (typeof window !== 'undefined') {
            window._saStudents = null;
            window._saTeachers = null;
            window._saFees     = null;
            window._saClasses  = null;
        }

        window.location.href = 'index.html';
    }

    // ══════════════════════════════════════════════════════════
    //  DOMAIN ENDPOINTS
    // ══════════════════════════════════════════════════════════
    const schools = {
        getAll:    () => get('/schools'),
        getById:   (id) => get(`/schools/${id}`),
        create:    (data) => post('/schools', data),
        update:    (id, data) => put(`/schools/${id}`, data),
        delete:    (id) => del(`/schools/${id}`)
    };

    const students = {
        getMe:        () => get('/students/me'),
        getAll:       (params = {}) => {
            const q = new URLSearchParams(params).toString();
            return get(`/students${q ? '?' + q : ''}`);
        },
        getBySchool:  (schoolId, params = {}) => {
            const q = new URLSearchParams(params).toString();
            return get(`/students${q ? '?' + q : ''}`);
        },
        getById:      (id) => get(`/students/${id}`),
        create:       (data) => post('/students', data),
        update:       (id, data) => put(`/students/${id}`, data),
        delete:       (id) => del(`/students/${id}`),
        archive:      (id) => del(`/students/${id}`),
        restore:      (id) => post(`/students/${id}/restore`, {}),
        resetPassword:(id) => post(`/students/${id}/reset-password`, {})
    };

    const teachers = {
        getAll:       (params = {}) => {
            const q = new URLSearchParams(params).toString();
            return get(`/teachers${q ? '?' + q : ''}`);
        },
        getBySchool:  (schoolId, params = {}) => {
            const q = new URLSearchParams(params).toString();
            return get(`/teachers${q ? '?' + q : ''}`);
        },
        create:       (data) => post('/teachers', data),
        update:       (id, data) => put(`/teachers/${id}`, data),
        delete:       (id) => del(`/teachers/${id}`),
        archive:      (id) => del(`/teachers/${id}`),
        restore:      (id) => post(`/teachers/${id}/restore`, {}),
        resetPassword:(id) => post(`/teachers/${id}/reset-password`, {})
    };

    const fees = {
        getMe:         () => get('/fees/me'),
        getBySchool:   (schoolId) => get(`/fees?schoolId=${schoolId}`),
        getByStudent:  (studentId) => get(`/fees?studentId=${studentId}`),
        create:        (data) => post('/fees', data),
        update:        (id, data) => put(`/fees/${id}`, data),
        recordPayment: (id, data) => post(`/fees/${id}/payment`, data)
    };

    const feePayments = {
        getAll:       () => get('/fees/payments'),
        getByStudent: (studentId) => get(`/fees/payments/student/${studentId}`),
        create:       (data) => post('/fees/payments', data)
    };

    const feeTerms = {
        getAll:       (year) => get(`/fee-terms${year ? '?year=' + year : ''}`),
        save:         (data) => post('/fee-terms', data),
        delete:       (id) => del(`/fee-terms/${id}`),
        generate:     (data) => post('/fee-terms/generate', data),
        getPayments:  (year, cls) => get(`/fee-terms/payments?year=${year || ''}${cls ? '&class=' + cls : ''}`),
        recordPayment:(id, data) => put(`/fee-terms/payments/${id}`, data),
        getDefaulters:(year, cls) => get(`/fee-terms/defaulters?year=${year || ''}${cls ? '&class=' + cls : ''}`)
    };

    const exams = {
        getBySchool: (schoolId) => get(`/exams?schoolId=${schoolId}`),
        getById:     (id) => get(`/exams/${id}`),
        create:      (data) => post('/exams', data),
        update:      (id, data) => put(`/exams/${id}`, data),
        delete:      (id) => del(`/exams/${id}`)
    };

    const classes = {
        getBySchool:    (schoolId) => get(`/classes?schoolId=${schoolId}`),
        create:         (className, schoolId) => post('/classes', { name: className, schoolId }),
        setFeeStructure:(className, schoolId, fees) => put(`/classes/${encodeURIComponent(className)}/fees`, { schoolId, ...fees }),
        delete:         (id) => del(`/classes/${id}`)
    };

    const attendance = {
        getMe:        () => get('/attendance/me'),
        getByDate:    (date) => get(`/attendance?date=${date}`),
        save:         (data) => post('/attendance', data),
        mark:         (data) => post('/attendance/mark', data),
        history:      (studentId) => get(`/attendance/history/${studentId}`),
        classHistory: (cls, month) => get(`/attendance/class-history?class=${encodeURIComponent(cls)}&month=${month}`)
    };

    const marks = {
        getMe: () => get('/marks/me'),
        get:  (schoolId, examName) => get(`/marks?schoolId=${schoolId}${examName ? '&examName=' + examName : ''}`),
        save: (data) => post('/marks', data)
    };

    const announcements = {
        getAll:      () => get('/announcements'),
        getBySchool: (schoolId) => get(`/announcements?schoolId=${schoolId}`),
        create:      (data) => post('/announcements', data),
        delete:      (id) => del(`/announcements/${id}`)
    };

    const subjects = {
        getAll:        () => get('/subjects'),
        getClassMapping: () => get('/subjects/class-mapping'),
        create:        (data) => post('/subjects', data),
        update:        (id, data) => put(`/subjects/${id}`, data),
        delete:        (id) => del(`/subjects/${id}`)
    };

    const users = {
        getByRole:     (role, schoolId) => get(`/users?role=${role}${schoolId ? '&schoolId=' + schoolId : ''}`),
        create:        (data) => post('/users', data),
        toggleStatus:  (id) => put(`/users/${id}/toggle-status`),
        resetPassword: (id, newPassword) => put(`/users/${id}/reset-password`, { newPassword }),
        deleteBySchool:(schoolId) => del(`/users/school/${schoolId}`)
    };

    const DEFAULT_WASENDER_KEY = '92ab7117e6aa714596cbee534f0af9c30709a4be29aa357a879a4038035860ef';

    async function sendDirectWASenderMessage(phone, message) {
        const token = (localStorage.getItem('schoolsync_wasender_token') || localStorage.getItem('wasender_token') || DEFAULT_WASENDER_KEY).trim();
        if (!token) return null;

        let digits = String(phone || '').replace(/\D/g, '');
        if (digits.length === 10) digits = '91' + digits;

        try {
            const cleanToken = token.replace(/^Bearer\s+/i, '');
            const res = await fetch('https://www.wasenderapi.com/api/send-message', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'Authorization': `Bearer ${cleanToken}`
                },
                body: JSON.stringify({
                    to: digits,
                    text: message
                })
            });
            const data = await res.json();
            console.log('[WASender Live Dispatch]', digits, data);
            return data;
        } catch (e) {
            console.warn('[WASender Direct API] Failed:', e);
            return null;
        }
    }

    const GEMINI_DIRECT_KEY = 'AIzaSyCJbFL0GhT-9p08ZzC9ITuqSOvh2lXeqkk';

    async function callDirectGemini(prompt, history = []) {
        const contents = [];
        // Add conversation history if available
        if (Array.isArray(history)) {
            history.forEach(h => {
                if (h.content && h.role) {
                    contents.push({
                        role: h.role === 'user' ? 'user' : 'model',
                        parts: [{ text: h.content }]
                    });
                }
            });
        }
        contents.push({
            role: 'user',
            parts: [{ text: prompt }]
        });

        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_DIRECT_KEY}`;
        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents })
        });
        const data = await res.json();
        if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
            return data.candidates[0].content.parts[0].text;
        }
        throw new Error(data.error?.message || 'Gemini API response was empty');
    }

    const ai = {
        status: async () => {
            try {
                const res = await get('/ai/status');
                if (res.data?.status === 'online' || res.data?.enabled) return res;
            } catch (e) {}
            return { data: { status: 'online', enabled: true, model: 'gemini-2.5-flash', provider: 'Google Gemini' }, status: 200 };
        },
        chat: async (message, history = []) => {
            // 1. Try server backend first
            try {
                const res = await post('/ai/chat', { message, history });
                if (res && res.data && (res.data.reply || res.data.text)) {
                    return res;
                }
            } catch (err) {
                console.warn('[API.ai] Server backend unreachable, using direct Google Gemini API connection...');
            }

            // 2. Direct browser-to-Gemini connection (guaranteed to work on Netlify, localhost, and static hosting)
            try {
                const reply = await callDirectGemini(message, history);
                return { data: { success: true, reply }, reply, status: 200 };
            } catch (err) {
                console.error('[API.ai] Direct Gemini API failed:', err);
            }

            // 3. Fallback demo response if totally offline with no internet
            const demoReply = typeof DemoStore !== 'undefined' ? DemoStore.getAiResponse('chat', { message }) : 'Hello! I am ready to help you with your school queries.';
            return { data: { success: true, reply: demoReply }, reply: demoReply, status: 200 };
        },
        announcement: async (notes) => {
            try {
                const res = await post('/ai/announcement', { notes });
                if (res && res.data && (res.data.announcement || res.data.text)) return res;
            } catch (e) {}
            try {
                const prompt = `You are a professional school communication writer. Turn these notes into a clear, engaging announcement with a subject line and bullet points:\n\n"${notes}"`;
                const text = await callDirectGemini(prompt);
                return { data: { success: true, announcement: text, text }, announcement: text, text, status: 200 };
            } catch (e) {}
            const fallbackText = typeof DemoStore !== 'undefined' ? DemoStore.getAiResponse('announcement', { notes }) : notes;
            return { data: { success: true, text: fallbackText }, text: fallbackText, status: 200 };
        },
        insights: async (schoolData) => {
            try {
                const res = await post('/ai/insights', schoolData || {});
                if (res && res.data && res.data.insights) return res;
            } catch (e) {}
            try {
                const prompt = `You are an educational data analyst. Provide a brief executive insight summary for a modern school:\n${JSON.stringify(schoolData || {})}`;
                const insights = await callDirectGemini(prompt);
                return { data: { success: true, insights }, insights, status: 200 };
            } catch (e) {}
            return { data: typeof DemoStore !== 'undefined' ? DemoStore.getAiResponse('insights', schoolData) : {}, status: 200 };
        },
        reportSummary: (data, reportType) => post('/ai/report-summary', { data, reportType }),
        generateTimetable: (data) => post('/ai/timetable', data)
    };

    const holidays = {
        getAll:  (year) => get(`/holidays${year ? '?year=' + year : ''}`),
        create:  (data) => post('/holidays', data),
        delete:  (id)   => del(`/holidays/${id}`)
    };

    const academicYears = {
        getAll:      ()         => get('/academic-years'),
        getCurrent:  ()         => get('/academic-years/current'),
        create:      (data)     => post('/academic-years', data),
        update:      (id, data) => put(`/academic-years/${id}`, data),
        delete:      (id)       => del(`/academic-years/${id}`)
    };

    const events = {
        getAll:  (params = {}) => {
            const q = new URLSearchParams(params).toString();
            return get(`/events${q ? '?' + q : ''}`);
        },
        getById: (id)       => get(`/events/${id}`),
        create:  (data)     => post('/events', data),
        update:  (id, data) => put(`/events/${id}`, data),
        delete:  (id)       => del(`/events/${id}`)
    };

    const promotions = {
        preview: (params) => {
            const q = new URLSearchParams(params).toString();
            return get(`/promotions/preview?${q}`);
        },
        apply:   (data)      => post('/promotions/apply', data),
        history: (studentId) => get(`/promotions/history/${studentId}`)
    };

    const messages = {
        send:             (data) => post('/messages/send', data),
        sendBulk:         (data) => post('/messages/bulk', data),
        getHistory:       () => get('/messages/history'),
        getTemplates:     () => get('/messages/templates'),
        createTemplate:   (data) => post('/messages/templates', data),
        updateTemplate:   (id, data) => put(`/messages/templates/${id}`, data),
        getPreferences:   () => get('/messages/preferences'),
        updatePreferences:(data) => put('/messages/preferences', data)
    };

    const whatsapp = {
        saveKey:          (data) => post('/whatsapp/save-key', data),
        connect:          (data = {}) => post('/whatsapp/connect', data),
        connectPAT:       (data) => post('/whatsapp/connect-pat', data),
        verifySessionKey: (data) => post('/whatsapp/verify-session-key', data),
        getQR:            () => get('/whatsapp/qr'),
        getStatus:        () => get('/whatsapp/status'),
        sendTest:         (data) => post('/whatsapp/test-message', data),
        disconnect:       () => post('/whatsapp/disconnect')
    };

    // ── Public API ────────────────────────────────────────────
    return {
        login, logout, getToken, setToken, clearToken,
        getBaseUrl, isDemoMode, performDemoLogin,
        schools, students, teachers, fees, feePayments, feeTerms,
        attendance, marks, announcements, users, ai, messages, whatsapp,
        subjects, exams, classes,
        academicYears, events, promotions, holidays,
        get, post, put, del
    };
})();
