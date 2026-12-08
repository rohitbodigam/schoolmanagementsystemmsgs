/**
 * ============================================================
 * SHEETS CLIENT — Google Sheets API v4 Integration & Serialization
 * ============================================================
 * Handles authentication via Google Service Account, bounded retries
 * with exponential backoff, per-spreadsheet write serialization to
 * avoid race conditions, and structured error handling.
 * ============================================================
 */

const fs = require('fs');
const path = require('path');
const dns = require('dns');

// Prioritize IPv4 DNS resolution on Windows to avoid IPv6 connection timeouts
try {
    if (typeof dns.setDefaultResultOrder === 'function') {
        dns.setDefaultResultOrder('ipv4first');
    }
} catch (e) {}

let _google = null;
function getGoogle() {
    if (!_google) {
        _google = require('googleapis').google;
    }
    return _google;
}

// In-memory write queues per spreadsheet to prevent race conditions & overwrites
const writeQueues = new Map();

function getWriteQueue(spreadsheetId) {
    if (!writeQueues.has(spreadsheetId)) {
        writeQueues.set(spreadsheetId, Promise.resolve());
    }
    return writeQueues.get(spreadsheetId);
}

function setWriteQueue(spreadsheetId, promise) {
    writeQueues.set(spreadsheetId, promise);
}

/**
 * Execute a task serially for a given spreadsheet.
 */
function serializeWrite(spreadsheetId, taskFn) {
    const currentQueue = getWriteQueue(spreadsheetId);
    const nextQueue = currentQueue.then(async () => {
        return await taskFn();
    }).catch(err => {
        // Log without crashing the queue chain
        console.error(`[SheetsClient] Serialized write error for ${spreadsheetId}:`, err.message);
        throw err;
    });

    setWriteQueue(spreadsheetId, nextQueue);
    return nextQueue;
}

/**
 * Returns true if Google Sheets credentials have been configured.
 */
function isConfigured() {
    const keyPath = process.env.GOOGLE_SERVICE_ACCOUNT_KEY_PATH || process.env.GOOGLE_APPLICATION_CREDENTIALS;
    if (keyPath) {
        const resolvedPath = path.isAbsolute(keyPath) ? keyPath : path.resolve(__dirname, '..', keyPath);
        if (fs.existsSync(resolvedPath)) return true;
    }
    if (process.env.GOOGLE_SERVICE_ACCOUNT_JSON) {
        try {
            JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
            return true;
        } catch (e) {}
    }
    if (process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL && process.env.GOOGLE_PRIVATE_KEY) {
        return true;
    }
    return false;
}

/**
 * Resolve Google Auth client from environment variables.
 */
function getGoogleAuth() {
    if (!isConfigured()) return null;

    const google = getGoogle();
    const scopes = ['https://www.googleapis.com/auth/spreadsheets'];

    // 1. Service account JSON file path
    const keyPath = process.env.GOOGLE_SERVICE_ACCOUNT_KEY_PATH || process.env.GOOGLE_APPLICATION_CREDENTIALS;
    if (keyPath) {
        const resolvedPath = path.isAbsolute(keyPath) ? keyPath : path.resolve(__dirname, '..', keyPath);
        if (fs.existsSync(resolvedPath)) {
            return new google.auth.GoogleAuth({
                keyFile: resolvedPath,
                scopes
            });
        }
    }

    // 2. Service account JSON string in env
    const keyJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
    if (keyJson) {
        try {
            const credentials = JSON.parse(keyJson);
            return new google.auth.JWT({
                email: credentials.client_email,
                key: credentials.private_key,
                scopes
            });
        } catch (e) {
            console.error('[SheetsClient] Failed to parse GOOGLE_SERVICE_ACCOUNT_JSON:', e.message);
        }
    }

    // 3. Discrete env variables: email + private key
    const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
    const privateKey = process.env.GOOGLE_PRIVATE_KEY;
    if (clientEmail && privateKey) {
        // Fix potential escaped newlines
        const formattedKey = privateKey.replace(/\\n/g, '\n');
        return new google.auth.JWT({
            email: clientEmail,
            key: formattedKey,
            scopes
        });
    }

    return null;
}

let cachedSheetsApi = null;

function getSheetsApi() {
    if (cachedSheetsApi) return cachedSheetsApi;

    const auth = getGoogleAuth();
    if (!auth) {
        return null;
    }

    const google = getGoogle();
    cachedSheetsApi = google.sheets({ version: 'v4', auth });
    return cachedSheetsApi;
}

/**
 * Execute an API call with bounded retries and exponential backoff.
 */
async function callWithRetry(apiFn, retries = 3, initialDelayMs = 500) {
    let lastError = null;

    for (let attempt = 0; attempt <= retries; attempt++) {
        try {
            return await apiFn();
        } catch (err) {
            lastError = err;
            const status = err.status || (err.response && err.response.status) || err.code;

            // Retriable HTTP statuses: 429 (rate limit), 500, 503
            const isRateLimit = status === 429 || (err.message && err.message.includes('Quota exceeded'));
            const isTransientServer = status === 500 || status === 503;

            if ((isRateLimit || isTransientServer) && attempt < retries) {
                const backoffMs = Math.pow(2, attempt) * initialDelayMs + Math.floor(Math.random() * 200);
                console.warn(`[SheetsClient] Transient error (status ${status}). Retrying in ${backoffMs}ms (attempt ${attempt + 1}/${retries})...`);
                await new Promise(res => setTimeout(res, backoffMs));
                continue;
            }

            // Non-retriable or retries exhausted
            break;
        }
    }

    throw lastError;
}

/**
 * Low-level Google Sheets operations
 */
const SheetsClient = {
    isConfigured,

    /**
     * Get spreadsheet metadata (sheet tabs, title, etc.)
     */
    async getSpreadsheetMetadata(spreadsheetId) {
        const sheets = getSheetsApi();
        if (!sheets) throw new Error('Google Sheets API is not configured. Service account credentials missing.');

        return await callWithRetry(async () => {
            const res = await sheets.spreadsheets.get({
                spreadsheetId,
                fields: 'properties.title,sheets.properties'
            });
            return res.data;
        });
    },

    /**
     * Get all rows from a tab
     */
    async getTabRows(spreadsheetId, tabName) {
        const sheets = getSheetsApi();
        if (!sheets) throw new Error('Google Sheets API is not configured. Service account credentials missing.');

        return await callWithRetry(async () => {
            const res = await sheets.spreadsheets.values.get({
                spreadsheetId,
                range: `'${tabName}'!A:Z`,
                valueRenderOption: 'UNFORMATTED_VALUE',
                dateTimeRenderOption: 'FORMATTED_STRING'
            });
            return res.data.values || [];
        });
    },

    /**
     * Append a row to a tab (serialized)
     */
    async appendRow(spreadsheetId, tabName, values) {
        return await serializeWrite(spreadsheetId, async () => {
            const sheets = getSheetsApi();
            if (!sheets) throw new Error('Google Sheets API is not configured. Service account credentials missing.');

            return await callWithRetry(async () => {
                const res = await sheets.spreadsheets.values.append({
                    spreadsheetId,
                    range: `'${tabName}'!A:Z`,
                    valueInputOption: 'USER_ENTERED',
                    insertDataOption: 'INSERT_ROWS',
                    requestBody: {
                        values: [values]
                    }
                });
                return res.data;
            });
        });
    },

    /**
     * Append multiple rows to a tab (serialized)
     */
    async appendRows(spreadsheetId, tabName, rows) {
        if (!rows || rows.length === 0) return { updates: { updatedRows: 0 } };

        return await serializeWrite(spreadsheetId, async () => {
            const sheets = getSheetsApi();
            if (!sheets) throw new Error('Google Sheets API is not configured. Service account credentials missing.');

            return await callWithRetry(async () => {
                const res = await sheets.spreadsheets.values.append({
                    spreadsheetId,
                    range: `'${tabName}'!A:Z`,
                    valueInputOption: 'USER_ENTERED',
                    insertDataOption: 'INSERT_ROWS',
                    requestBody: {
                        values: rows
                    }
                });
                return res.data;
            });
        });
    },

    /**
     * Update an exact row in a tab (1-indexed row number, serialized)
     */
    async updateRow(spreadsheetId, tabName, rowIndex, values) {
        return await serializeWrite(spreadsheetId, async () => {
            const sheets = getSheetsApi();
            if (!sheets) throw new Error('Google Sheets API is not configured. Service account credentials missing.');

            return await callWithRetry(async () => {
                const res = await sheets.spreadsheets.values.update({
                    spreadsheetId,
                    range: `'${tabName}'!A${rowIndex}:Z${rowIndex}`,
                    valueInputOption: 'USER_ENTERED',
                    requestBody: {
                        values: [values]
                    }
                });
                return res.data;
            });
        });
    },

    /**
     * Clear a range or row (serialized)
     */
    async clearRange(spreadsheetId, range) {
        return await serializeWrite(spreadsheetId, async () => {
            const sheets = getSheetsApi();
            if (!sheets) throw new Error('Google Sheets API is not configured. Service account credentials missing.');

            return await callWithRetry(async () => {
                const res = await sheets.spreadsheets.values.clear({
                    spreadsheetId,
                    range
                });
                return res.data;
            });
        });
    },

    /**
     * Delete a row by index (using batchUpdate deleteDimension, serialized)
     */
    async deleteRow(spreadsheetId, sheetId, rowIndex) {
        return await serializeWrite(spreadsheetId, async () => {
            const sheets = getSheetsApi();
            if (!sheets) throw new Error('Google Sheets API is not configured. Service account credentials missing.');

            return await callWithRetry(async () => {
                const res = await sheets.spreadsheets.batchUpdate({
                    spreadsheetId,
                    requestBody: {
                        requests: [
                            {
                                deleteDimension: {
                                    range: {
                                        sheetId: sheetId,
                                        dimension: 'ROWS',
                                        startIndex: rowIndex - 1, // 0-indexed
                                        endIndex: rowIndex
                                    }
                                }
                            }
                        ]
                    }
                });
                return res.data;
            });
        });
    },

    /**
     * Ensure a tab exists and has the expected header row.
     */
    async ensureTabAndHeaders(spreadsheetId, tabName, headers) {
        const sheets = getSheetsApi();
        if (!sheets) throw new Error('Google Sheets API is not configured. Service account credentials missing.');

        const metadata = await this.getSpreadsheetMetadata(spreadsheetId);
        const existingSheets = metadata.sheets || [];
        const found = existingSheets.find(s => s.properties && s.properties.title === tabName);

        if (!found) {
            // Create the tab
            await callWithRetry(async () => {
                await sheets.spreadsheets.batchUpdate({
                    spreadsheetId,
                    requestBody: {
                        requests: [
                            {
                                addSheet: {
                                    properties: {
                                        title: tabName,
                                        gridProperties: {
                                            rowCount: 1000,
                                            columnCount: headers.length + 5,
                                            frozenRowCount: 1
                                        }
                                    }
                                }
                            }
                        ]
                    }
                });
            });

            // Write header row
            await callWithRetry(async () => {
                await sheets.spreadsheets.values.update({
                    spreadsheetId,
                    range: `'${tabName}'!A1:${String.fromCharCode(64 + headers.length)}1`,
                    valueInputOption: 'RAW',
                    requestBody: {
                        values: [headers]
                    }
                });
            });

            console.info(`[SheetsClient] Created tab "${tabName}" with ${headers.length} headers in spreadsheet ${spreadsheetId}`);
        } else {
            // Check existing header
            const rows = await this.getTabRows(spreadsheetId, tabName);
            if (rows.length === 0 || rows[0].length === 0) {
                // Write header row
                await callWithRetry(async () => {
                    await sheets.spreadsheets.values.update({
                        spreadsheetId,
                        range: `'${tabName}'!A1:${String.fromCharCode(64 + headers.length)}1`,
                        valueInputOption: 'RAW',
                        requestBody: {
                            values: [headers]
                        }
                    });
                });
                console.info(`[SheetsClient] Initialized headers for existing tab "${tabName}"`);
            }
        }
    }
};

module.exports = SheetsClient;
