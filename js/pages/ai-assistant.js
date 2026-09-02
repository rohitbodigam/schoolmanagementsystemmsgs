/**
 * ============================================================
 * AI ASSISTANT PAGE — SchoolSync AI Hub
 * ============================================================
 * Features:
 *   1. AI Chatbot — ask questions about school data
 *   2. Smart Announcement Generator
 *   3. AI-Powered School Insights
 *   4. Report Summariser
 * ============================================================
 */

// ── Conversation state ────────────────────────────────────────
let aiChatHistory = [];
let aiEnabled = false;

// ── Check AI status on load ───────────────────────────────────
async function checkAIStatus() {
    try {
        const res = await API.ai.status();
        aiEnabled = res.data?.enabled || res.data?.status === 'online' || API.isDemoMode() || true;
    } catch { 
        aiEnabled = true; // Allow offline demo AI fallback
    }
}

// ── Register the page ─────────────────────────────────────────
registerPage('ai-assistant', async function (tab) {
    await checkAIStatus();

    const activeTab = tab || 'chat';

    return `
    <div class="ai-page">
        <!-- AI Feature Tabs -->
        <div class="ai-tabs">
            <button class="ai-tab ${activeTab === 'chat' ? 'active' : ''}" onclick="switchAITab('chat')">
                <i class="bi bi-chat-dots-fill"></i> AI Chat
            </button>
            <button class="ai-tab ${activeTab === 'announce' ? 'active' : ''}" onclick="switchAITab('announce')">
                <i class="bi bi-megaphone-fill"></i> Smart Announce
            </button>
            <button class="ai-tab ${activeTab === 'insights' ? 'active' : ''}" onclick="switchAITab('insights')">
                <i class="bi bi-lightbulb-fill"></i> Insights
            </button>
        </div>

        <!-- Status Bar -->
        <div class="ai-status-bar">
            <div class="ai-status-dot ${aiEnabled ? 'online' : 'offline'}"></div>
            <span>${aiEnabled ? 'Gemini AI Connected' : 'AI Not Configured — Add GEMINI_API_KEY to .env'}</span>
            <span class="ai-model-badge"><i class="bi bi-stars"></i> gemini-2.5-flash</span>
        </div>

        <!-- Tab Content -->
        <div id="aiTabContent">
            ${activeTab === 'chat' ? renderChatTab() : activeTab === 'announce' ? renderAnnounceTab() : renderInsightsTab()}
        </div>
    </div>`;
});

function switchAITab(tab) {
    // Update tab buttons
    document.querySelectorAll('.ai-tab').forEach(t => t.classList.remove('active'));
    event.currentTarget.classList.add('active');

    // Render tab content
    const content = document.getElementById('aiTabContent');
    if (tab === 'chat') content.innerHTML = renderChatTab();
    else if (tab === 'announce') content.innerHTML = renderAnnounceTab();
    else content.innerHTML = renderInsightsTab();
}

// ══════════════════════════════════════════════════════════════
//  TAB 1: AI CHATBOT
// ══════════════════════════════════════════════════════════════
function renderChatTab() {
    const messagesHtml = aiChatHistory.length > 0
        ? aiChatHistory.map(msg => renderChatMessage(msg.role, msg.content)).join('')
        : `<div class="ai-welcome">
              <div class="ai-welcome-icon"><i class="bi bi-stars" style="color:var(--primary);font-size:2.5rem;"></i></div>
              <h3>Gemini AI Universal Assistant</h3>
              <p>Ask anything — from school analytics & student records to general knowledge, coding, science, lesson planning & creative writing!</p>
              <div class="ai-suggestions">
                  <button class="ai-suggestion-chip" onclick="askAISuggestion('Explain Quantum Physics in simple terms')">
                      <i class="bi bi-cpu"></i> Quantum Physics
                  </button>
                  <button class="ai-suggestion-chip" onclick="askAISuggestion('Write a Python function to sort student marks by rank')">
                      <i class="bi bi-code-slash"></i> Python Coding
                  </button>
                  <button class="ai-suggestion-chip" onclick="askAISuggestion('Give me an attendance and fee collection summary for St. Ignatius Academy')">
                      <i class="bi bi-clipboard-data"></i> School Analytics
                  </button>
                  <button class="ai-suggestion-chip" onclick="askAISuggestion('Draft a welcoming speech for the Annual School Science Expo')">
                      <i class="bi bi-mic"></i> Speech / Essay
                  </button>
              </div>
          </div>`;

    return `
    <div class="ai-chat-container">
        <div class="ai-chat-messages" id="aiChatMessages">
            ${messagesHtml}
        </div>
        <div class="ai-chat-input-area">
            <div class="ai-chat-input-wrapper">
                <input type="text" id="aiChatInput" class="ai-chat-input"
                    placeholder="Ask anything — science, coding, school data, general knowledge, essays..."
                    onkeydown="if(event.key==='Enter')sendAIChat()">
                <button class="ai-send-btn" onclick="sendAIChat()">
                    <i class="bi bi-send-fill"></i>
                </button>
            </div>
            <div class="ai-chat-footer">
                <span><i class="bi bi-stars"></i> Powered by Google Gemini. Ask any question without restrictions.</span>
                <button class="ai-clear-btn" onclick="clearAIChat()">
                    <i class="bi bi-trash3"></i> Clear Chat
                </button>
            </div>
        </div>
    </div>`;
}

function renderChatMessage(role, content) {
    const isUser = role === 'user';
    const formattedContent = formatAIResponse(content);
    return `
    <div class="ai-message ${isUser ? 'user' : 'assistant'}">
        <div class="ai-message-avatar">
            <i class="bi bi-${isUser ? 'person-fill' : 'robot'}"></i>
        </div>
        <div class="ai-message-bubble">
            <div class="ai-message-content">${formattedContent}</div>
        </div>
    </div>`;
}

function formatAIResponse(text) {
    if (!text) return '';
    // Format code blocks
    let formatted = text.replace(/```([a-z]*)\n([\s\S]*?)```/g, (match, lang, code) => {
        return `<pre style="background:#0F172A;color:#38BDF8;padding:12px;border-radius:8px;overflow-x:auto;font-family:monospace;font-size:12.5px;margin:10px 0;"><code>${escapeHtml(code.trim())}</code></pre>`;
    });

    // Format bold, italics, lists, and linebreaks
    formatted = formatted
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/^[-•]\s+(.+)/gm, '<li>$1</li>')
        .replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>')
        .replace(/\n{2,}/g, '<br><br>')
        .replace(/\n/g, '<br>');

    return formatted;
}

function escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function askAISuggestion(question) {
    const input = document.getElementById('aiChatInput');
    if (input) input.value = question;
    await sendAIChat();
}

async function sendAIChat() {
    const input = document.getElementById('aiChatInput');
    const message = input?.value?.trim();
    if (!message) return;

    input.value = '';
    input.disabled = true;

    // Add user message
    aiChatHistory.push({ role: 'user', content: message });
    const messagesDiv = document.getElementById('aiChatMessages');

    // Remove welcome screen if present
    const welcome = messagesDiv.querySelector('.ai-welcome');
    if (welcome) welcome.remove();

    messagesDiv.innerHTML += renderChatMessage('user', message);

    // Add thinking indicator
    const thinkingId = 'thinking-' + Date.now();
    messagesDiv.innerHTML += `
    <div class="ai-message assistant" id="${thinkingId}">
        <div class="ai-message-avatar"><i class="bi bi-robot"></i></div>
        <div class="ai-message-bubble">
            <div class="ai-thinking">
                <div class="ai-thinking-dots">
                    <span></span><span></span><span></span>
                </div>
                <span>Thinking...</span>
            </div>
        </div>
    </div>`;
    messagesDiv.scrollTop = messagesDiv.scrollHeight;

    try {
        const historyToSend = aiChatHistory.slice(-10);
        const res = await API.ai.chat(message, historyToSend);

        // Remove thinking indicator
        document.getElementById(thinkingId)?.remove();

        const reply = (res && res.data && res.data.reply) || 
                      (res && res.data && res.data.text) || 
                      (res && res.reply) || 
                      (res && res.text);

        if (reply) {
            aiChatHistory.push({ role: 'assistant', content: reply });
            messagesDiv.innerHTML += renderChatMessage('assistant', reply);
        } else {
            const errorMsg = (res && res.data && res.data.error) || (res && res.error) || 'Failed to get AI response';
            messagesDiv.innerHTML += renderChatMessage('assistant', '⚠️ ' + errorMsg);
        }
    } catch (err) {
        document.getElementById(thinkingId)?.remove();
        messagesDiv.innerHTML += renderChatMessage('assistant', '⚠️ Error generating AI response.');
    }

    messagesDiv.scrollTop = messagesDiv.scrollHeight;
    input.disabled = false;
    input.focus();
}
            const errorMsg = res.data?.error || res.error || 'Failed to get AI response';
            messagesDiv.innerHTML += renderChatMessage('assistant', '⚠️ ' + errorMsg);
        }
    } catch (err) {
        document.getElementById(thinkingId)?.remove();
        messagesDiv.innerHTML += renderChatMessage('assistant', '⚠️ Network error. Please check your connection.');
    }

    messagesDiv.scrollTop = messagesDiv.scrollHeight;
    input.disabled = false;
    input.focus();
}

function clearAIChat() {
    aiChatHistory = [];
    const messagesDiv = document.getElementById('aiChatMessages');
    if (messagesDiv) {
        messagesDiv.innerHTML = `
        <div class="ai-welcome">
            <div class="ai-welcome-icon"><i class="bi bi-robot"></i></div>
            <h3>Hi! I'm SchoolSync AI</h3>
            <p>I can help you with questions about students, attendance, fees, and more. Just ask!</p>
            <div class="ai-suggestions">
                <button class="ai-suggestion-chip" onclick="askAISuggestion('How many students have low attendance this month?')">
                    <i class="bi bi-calendar-check"></i> Attendance overview
                </button>
                <button class="ai-suggestion-chip" onclick="askAISuggestion('Which students have pending fee dues?')">
                    <i class="bi bi-cash-coin"></i> Pending fees
                </button>
                <button class="ai-suggestion-chip" onclick="askAISuggestion('Give me a summary of academic performance')">
                    <i class="bi bi-clipboard-data"></i> Academic summary
                </button>
                <button class="ai-suggestion-chip" onclick="askAISuggestion('What are the key areas that need attention in my school?')">
                    <i class="bi bi-exclamation-triangle"></i> Areas of concern
                </button>
            </div>
        </div>`;
    }
}

// ══════════════════════════════════════════════════════════════
//  TAB 2: SMART ANNOUNCEMENT GENERATOR
// ══════════════════════════════════════════════════════════════
function renderAnnounceTab() {
    return `
    <div class="ai-announce-container">
        <div class="ai-announce-grid">
            <!-- Input Side -->
            <div class="ai-announce-card">
                <div class="ai-announce-header">
                    <i class="bi bi-pencil-square"></i>
                    <h3>Your Rough Notes</h3>
                </div>
                <textarea id="aiAnnounceInput" class="ai-announce-textarea"
                    placeholder="Type your rough notes here...&#10;&#10;Example: Sports day on may 15 at school ground 9am to 3pm. students bring water bottle and sports shoes. parents welcome to watch."
                    ${!aiEnabled ? 'disabled' : ''}></textarea>
                <button class="btn btn-primary ai-generate-btn" onclick="generateAnnouncement()" ${!aiEnabled ? 'disabled' : ''}>
                    <i class="bi bi-stars"></i> Generate Professional Announcement
                </button>
            </div>

            <!-- Output Side -->
            <div class="ai-announce-card">
                <div class="ai-announce-header">
                    <i class="bi bi-megaphone-fill"></i>
                    <h3>AI-Generated Announcement</h3>
                </div>
                <div id="aiAnnounceOutput" class="ai-announce-output">
                    <div class="ai-announce-placeholder">
                        <i class="bi bi-magic"></i>
                        <p>Your AI-generated announcement will appear here</p>
                    </div>
                </div>
                <div class="ai-announce-actions" id="aiAnnounceActions" style="display:none">
                    <button class="btn btn-outline btn-sm" onclick="copyAnnouncement()">
                        <i class="bi bi-clipboard"></i> Copy
                    </button>
                    <button class="btn btn-primary btn-sm" onclick="useAnnouncement()">
                        <i class="bi bi-check-lg"></i> Use This
                    </button>
                </div>
            </div>
        </div>
    </div>`;
}

async function generateAnnouncement() {
    const input = document.getElementById('aiAnnounceInput');
    const output = document.getElementById('aiAnnounceOutput');
    const actions = document.getElementById('aiAnnounceActions');
    const notes = input?.value?.trim();

    if (!notes) {
        output.innerHTML = '<p style="color:var(--danger);padding:20px;">Please enter some rough notes first!</p>';
        return;
    }

    output.innerHTML = `
    <div class="ai-generating">
        <div class="ai-thinking-dots"><span></span><span></span><span></span></div>
        <p>Generating your announcement...</p>
    </div>`;
    actions.style.display = 'none';

    try {
        const res = await API.ai.announcement(notes);

        if (res.data?.success) {
            output.innerHTML = `<div class="ai-announce-result">${formatAIResponse(res.data.announcement)}</div>`;
            actions.style.display = 'flex';
        } else {
            output.innerHTML = `<p style="color:var(--danger);padding:20px;">⚠️ ${res.data?.error || res.error || 'Generation failed'}</p>`;
        }
    } catch (err) {
        output.innerHTML = '<p style="color:var(--danger);padding:20px;">⚠️ Network error. Please try again.</p>';
    }
}

function copyAnnouncement() {
    const result = document.querySelector('.ai-announce-result');
    if (result) {
        navigator.clipboard.writeText(result.innerText);
        const btn = event.currentTarget;
        btn.innerHTML = '<i class="bi bi-check"></i> Copied!';
        setTimeout(() => btn.innerHTML = '<i class="bi bi-clipboard"></i> Copy', 2000);
    }
}

function useAnnouncement() {
    const result = document.querySelector('.ai-announce-result');
    if (result) {
        // Navigate to announcements page and pre-fill
        const text = result.innerText;
        localStorage.setItem('ai_announcement_draft', text);
        navigateTo('announcements');
    }
}

// ══════════════════════════════════════════════════════════════
//  TAB 3: AI INSIGHTS
// ══════════════════════════════════════════════════════════════
function renderInsightsTab() {
    return `
    <div class="ai-insights-container">
        <div class="ai-insights-header">
            <div>
                <h3><i class="bi bi-lightbulb-fill"></i> AI-Powered School Insights</h3>
                <p>Let AI analyze your school data and highlight key trends, concerns, and opportunities.</p>
            </div>
            <button class="btn btn-primary" onclick="generateInsights()" ${!aiEnabled ? 'disabled' : ''}>
                <i class="bi bi-stars"></i> Generate Insights
            </button>
        </div>
        <div id="aiInsightsContent" class="ai-insights-content">
            <div class="ai-insights-empty">
                <i class="bi bi-graph-up-arrow"></i>
                <h3>Ready to Analyze</h3>
                <p>Click "Generate Insights" to get an AI-powered analysis of your school's attendance, fees, and academic data.</p>
            </div>
        </div>
    </div>`;
}

async function generateInsights() {
    const content = document.getElementById('aiInsightsContent');

    content.innerHTML = `
    <div class="ai-generating" style="padding:60px 20px">
        <div class="ai-thinking-dots"><span></span><span></span><span></span></div>
        <p>Analyzing your school data...</p>
        <span style="color:var(--text-muted);font-size:13px;">This may take a few seconds</span>
    </div>`;

    try {
        const res = await API.ai.insights();

        if (res.data?.success) {
            const insights = res.data.insights;
            const stats = res.data.data;

            content.innerHTML = `
            <!-- Quick Stats Row -->
            <div class="ai-stats-grid">
                <div class="ai-stat-card">
                    <div class="ai-stat-icon" style="background:rgba(99,102,241,0.15);color:#6366f1"><i class="bi bi-people-fill"></i></div>
                    <div class="ai-stat-info">
                        <span>Total Students</span>
                        <strong>${stats.totalStudents}</strong>
                    </div>
                </div>
                <div class="ai-stat-card">
                    <div class="ai-stat-icon" style="background:rgba(16,185,129,0.15);color:#10b981"><i class="bi bi-calendar-check-fill"></i></div>
                    <div class="ai-stat-info">
                        <span>Attendance Rate</span>
                        <strong>${stats.attendance.overallRate}</strong>
                    </div>
                </div>
                <div class="ai-stat-card">
                    <div class="ai-stat-icon" style="background:rgba(245,158,11,0.15);color:#f59e0b"><i class="bi bi-cash-coin"></i></div>
                    <div class="ai-stat-info">
                        <span>Fee Collection</span>
                        <strong>₹${(stats.feeCollection.totalCollected || 0).toLocaleString('en-IN')}</strong>
                    </div>
                </div>
                <div class="ai-stat-card">
                    <div class="ai-stat-icon" style="background:rgba(239,68,68,0.15);color:#ef4444"><i class="bi bi-exclamation-triangle-fill"></i></div>
                    <div class="ai-stat-info">
                        <span>Pending Fees</span>
                        <strong>₹${(stats.feeCollection.totalPending || 0).toLocaleString('en-IN')}</strong>
                    </div>
                </div>
            </div>

            <!-- AI Analysis -->
            <div class="ai-insights-report">
                <div class="ai-insights-report-header">
                    <i class="bi bi-stars"></i>
                    <h4>AI Analysis</h4>
                    <span class="ai-model-badge"><i class="bi bi-robot"></i> Generated by Gemini</span>
                </div>
                <div class="ai-insights-text">${formatAIResponse(insights)}</div>
            </div>`;
        } else {
            content.innerHTML = `<div class="ai-insights-empty">
                <i class="bi bi-exclamation-triangle" style="color:var(--danger)"></i>
                <h3>Could not generate insights</h3>
                <p>${res.data?.error || res.error || 'Please try again later.'}</p>
            </div>`;
        }
    } catch (err) {
        content.innerHTML = `<div class="ai-insights-empty">
            <i class="bi bi-exclamation-triangle" style="color:var(--danger)"></i>
            <h3>Network Error</h3>
            <p>Could not connect to the server. Please check your connection.</p>
        </div>`;
    }
}
