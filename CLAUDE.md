# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development

**Run locally:**
```bash
node server.js
# Open http://localhost:3000
```

**Kill and restart the server:**
```bash
pkill -f "node server.js" && node server.js
```

**Deploy to production:**
```bash
vercel --prod
```

**Test API key:**
```
http://localhost:3000/test.html
```

## Architecture

No build step. Three layers:

1. **Frontend** (`index.html` + `app.js` + `styles.css`) — pure vanilla JS, Tailwind from CDN, PDF.js and Mammoth.js from CDN for client-side file extraction.

2. **Proxy** — Two versions of the same proxy logic:
   - `server.js` — Node.js HTTP server for local dev (port 3000). Serves static files AND proxies POST `/api/analyze` to Anthropic.
   - `api/analyze.js` — Vercel serverless function for production. Same proxy logic, no static file serving.

3. **Anthropic API** — Called server-side only. API key comes from `process.env.ANTHROPIC_API_KEY` (env var), with no UI fallback in production (the `#apiKey` input is a hidden field).

## Key flows

**File upload:** `fileInput change` → `handleFile()` → `extractText(file)` → sets `extractedText` global. PDF uses PDF.js, DOCX uses Mammoth. Both extract plain text client-side.

**Analysis:** `runAnalysis()` → `analyzeResume(text, role)` → POST `/api/analyze` → proxy forwards to Anthropic → `parseMarkdown(text)` parses the response into `{ score, strengths, gaps, improvements, keywords }` → `renderAnalysis(data)` populates the DOM.

**Loading animation:** `startLoadingAnimation()` cycles through 6 steps with a progress bar using `setTimeout` at 2200ms intervals. `stopLoadingAnimation()` clears the timer and fills the bar to 100%.

## Prompt and response format

The prompt asks Claude to return **markdown** (not JSON) with these exact headings:
- `## Overall Score: X/10`
- `## Strengths (3-4 points)`
- `## Missing for {role} Roles (3-4 points)`
- `## Quick Wins (3 actionable improvements)`
- `## ATS Keywords to Add`

`parseMarkdown()` uses regex section matching (case-insensitive, partial heading match) to extract each section. If parsing returns all-empty results, `renderAnalysis()` shows an error instead of blank content.

## Deployment

Hosted on Vercel at `https://ai-resume-analyzer-pm.vercel.app`. The `ANTHROPIC_API_KEY` environment variable is set in the Vercel dashboard. `vercel.json` routes `/api/analyze` to the serverless function and everything else to `index.html`.

## Current model

`claude-sonnet-4-6` — set in `app.js` inside `analyzeResume()`.
