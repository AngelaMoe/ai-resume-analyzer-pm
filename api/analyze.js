const https = require('https');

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

  const apiKey = process.env.ANTHROPIC_API_KEY || req.headers['x-api-key'];
  if (!apiKey) {
    return res.status(400).json({ error: 'No API key. Set ANTHROPIC_API_KEY in Vercel env vars.' });
  }

  const body = JSON.stringify(req.body);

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

  proxy.on('error', (err) => {
    res.status(502).json({ error: err.message });
  });

  proxy.write(body);
  proxy.end();
};
