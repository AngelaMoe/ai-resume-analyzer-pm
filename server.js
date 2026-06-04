const http  = require('http');
const https = require('https');
const fs    = require('fs');
const path  = require('path');

// Load .env without requiring the dotenv package
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf8').split('\n').forEach(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const eq = trimmed.indexOf('=');
    if (eq === -1) return;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (key && !(key in process.env)) process.env[key] = val;
  });
}

const PORT      = 3000;
const MAX_BODY  = 2 * 1024 * 1024; // 2 MB
const BASE_DIR  = path.resolve(__dirname);

const MIME = {
  '.html': 'text/html',
  '.js':   'text/javascript',
  '.css':  'text/css',
  '.pdf':  'application/pdf',
  '.ico':  'image/x-icon',
};

// In-memory rate limiter (mirrors api/analyze.js)
const RATE_LIMIT_MAX = 2;
const RATE_WINDOW_MS = 60 * 60 * 1000;
const ipHits = new Map();

function isRateLimited(ip) {
  const now = Date.now();
  let entry = ipHits.get(ip);
  if (!entry || now > entry.resetAt) {
    entry = { count: 0, resetAt: now + RATE_WINDOW_MS };
  }
  entry.count++;
  ipHits.set(ip, entry);
  return entry.count > RATE_LIMIT_MAX;
}

function buildAnthropicRequest(resumeText, targetRole) {
  const prompt = `You are an expert PM resume reviewer and recruiter specializing in AI/ML product roles.

Analyze this resume for a ${targetRole} position.

Resume:
${resumeText}

Provide detailed feedback in this exact structure:

## Overall Score: X/10

## Strengths (3-4 points)
- [Specific strength with example from resume]
- [Specific strength with example from resume]
- [Specific strength with example from resume]

## Missing for ${targetRole} Roles (3-4 points)
- [Specific gap - be concrete about what's missing]
- [Specific gap - be concrete about what's missing]
- [Specific gap - be concrete about what's missing]

## Quick Wins (3 actionable improvements)
1. [Specific, actionable change they can make today]
2. [Specific, actionable change they can make today]
3. [Specific, actionable change they can make today]

## ATS Keywords to Add`;

  return {
    model:      'claude-sonnet-4-6',
    max_tokens: 1500,
    messages:   [{ role: 'user', content: prompt }],
  };
}

const server = http.createServer((req, res) => {
  // ── Proxy: POST /api/analyze → Anthropic ─────────────────────────────────
  if (req.method === 'POST' && req.url === '/api/analyze') {
    const ip = req.socket.remoteAddress || 'unknown';
    if (isRateLimited(ip)) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({
        error: 'Rate limit exceeded. You can analyze up to 2 resumes per hour. Please try again later.',
      }));
    }

    let body = '';
    let tooLarge = false;

    req.on('data', chunk => {
      if (tooLarge) return;
      body += chunk;
      if (body.length > MAX_BODY) {
        tooLarge = true;
        res.writeHead(413, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Request body too large.' }));
      }
    });

    req.on('end', () => {
      if (tooLarge) return;

      const apiKey = process.env.ANTHROPIC_API_KEY;
      if (!apiKey) {
        res.writeHead(503, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Service unavailable. Please try again later.' }));
      }

      let parsed;
      try {
        parsed = JSON.parse(body);
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Invalid request body.' }));
      }

      const resumeText = (typeof parsed.resumeText === 'string' ? parsed.resumeText : '').slice(0, 6000);
      const targetRole = typeof parsed.targetRole === 'string' ? parsed.targetRole : 'PM';
      const anthropicBody = JSON.stringify(buildAnthropicRequest(resumeText, targetRole));

      const options = {
        hostname: 'api.anthropic.com',
        path:     '/v1/messages',
        method:   'POST',
        headers: {
          'x-api-key':          apiKey,
          'anthropic-version':  '2023-06-01',
          'content-type':       'application/json',
          'content-length':     Buffer.byteLength(anthropicBody),
        },
      };

      const proxy = https.request(options, (apiRes) => {
        res.writeHead(apiRes.statusCode, { 'Content-Type': 'application/json' });
        apiRes.pipe(res);
      });

      proxy.on('error', () => {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Unable to reach the AI service. Please try again.' }));
      });

      proxy.write(anthropicBody);
      proxy.end();
    });
    return;
  }

  // ── Static file server ────────────────────────────────────────────────────
  let urlPath = req.url === '/' ? '/index.html' : req.url;
  const safePath = path.resolve(path.join(BASE_DIR, urlPath));

  // Prevent path traversal outside the project directory
  if (!safePath.startsWith(BASE_DIR + path.sep) && safePath !== BASE_DIR) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.readFile(safePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      return res.end('Not found');
    }
    const ext = path.extname(safePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'text/plain' });
    res.end(data);
  });
});

server.listen(PORT, () => {
  console.log(`\n  PM Resume Analyzer running at http://localhost:${PORT}\n`);
});
