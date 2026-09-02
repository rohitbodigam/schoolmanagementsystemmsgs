const https = require('https');
const { URL } = require('url');
const { createClient } = require('@supabase/supabase-js');

const httpsAgent = new https.Agent({ keepAlive: true, maxSockets: 50, freeSocketTimeout: 30000 });

/**
 * Custom HTTPS Fetch Adapter
 * Bypasses Node 20+ undici dual-stack IPv6 DNS connection timeouts on Windows.
 */
function httpsFetch(url, options = {}) {
    return new Promise((resolve, reject) => {
        const parsedUrl = new URL(url);
        const reqHeaders = {};

        if (options.headers) {
            if (typeof options.headers.forEach === 'function') {
                options.headers.forEach((val, key) => { reqHeaders[key] = val; });
            } else if (options.headers.entries) {
                for (const [k, v] of options.headers.entries()) { reqHeaders[k] = v; }
            } else {
                Object.assign(reqHeaders, options.headers);
            }
        }

        const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
        if (key) {
            reqHeaders['apikey'] = reqHeaders['apikey'] || key;
            reqHeaders['authorization'] = reqHeaders['authorization'] || `Bearer ${key}`;
        }

        const req = https.request({
            hostname: parsedUrl.hostname,
            port: 443,
            path: parsedUrl.pathname + parsedUrl.search,
            method: options.method || 'GET',
            headers: reqHeaders,
            agent: httpsAgent
        }, res => {
            const chunks = [];
            res.on('data', chunk => chunks.push(chunk));
            res.on('end', () => {
                const bodyStr = Buffer.concat(chunks).toString('utf8');
                // HTTP 204/205/304 must NOT have a body — the Response constructor
                // throws "Invalid response status code" if body is non-null for these.
                const nullBodyStatus = res.statusCode === 204 || res.statusCode === 205 || res.statusCode === 304;
                resolve(new Response(nullBodyStatus ? null : bodyStr, {
                    status: res.statusCode,
                    statusText: res.statusMessage || '',
                    headers: res.headers
                }));
            });
        });

        req.on('error', reject);

        if (options.body) {
            req.write(typeof options.body === 'string' ? options.body : JSON.stringify(options.body));
        }
        req.end();
    });
}

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    {
        auth: { persistSession: false },
        global: {
            fetch: httpsFetch
        }
    }
);

module.exports = supabase;
