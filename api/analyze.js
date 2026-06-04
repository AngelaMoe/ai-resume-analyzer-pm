const https = require('https');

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

// In-memory rate limiter.
// NOTE: Vercel may spin up multiple function instances — this limit applies
// per-instance, not globally. Sufficient for MVP; swap ipHits for a KV store
// (e.g. Vercel KV) if you need strict cross-instance enforcement.
const RATE_LIMIT_MAX = 2;
const RATE_WINDOW_MS = 60 * 60 * 1000; // 1 hour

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

module.exports = (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim()
    || req.socket?.remoteAddress
    || 'unknown';

  if (isRateLimited(ip)) {
    return res.status(429).json({
      error: 'Rate limit exceeded. You can analyze up to 2 resumes per hour. Please try again later.',
    });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: 'Service unavailable. Please try again later.' });
  }

  const resumeText = (typeof req.body?.resumeText === 'string' ? req.body.resumeText : '').slice(0, 6000);
  const targetRole = typeof req.body?.targetRole === 'string' ? req.body.targetRole : 'PM';
  const body = JSON.stringify(buildAnthropicRequest(resumeText, targetRole));

  const options = {
    hostname: 'api.anthropic.com',
    path:     '/v1/messages',
    method:   'POST',
    headers: {
      'x-api-key':         apiKey,
      'anthropic-version': '2023-06-01',
      'content-type':      'application/json',
      'content-length':    Buffer.byteLength(body),
    },
  };

  const proxy = https.request(options, (apiRes) => {
    let data = '';
    apiRes.on('data', chunk => { data += chunk; });
    apiRes.on('end', () => {
      try {
        res.status(apiRes.statusCode).json(JSON.parse(data));
      } catch {
        res.status(502).json({ error: 'Invalid response from AI service.' });
      }
    });
  });

  proxy.on('error', () => {
    res.status(502).json({ error: 'Unable to reach the AI service. Please try again.' });
  });

  proxy.write(body);
  proxy.end();
};
