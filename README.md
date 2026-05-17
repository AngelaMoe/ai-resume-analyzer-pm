# PM Resume Analyzer — AI-Powered Resume Feedback Tool

**Live Demo:** [ai-resume-analyzer-pm.vercel.app](https://ai-resume-analyzer-pm.vercel.app)

---

## Why I Built This

As a job seeker targeting PM roles in AI/ML, I kept getting generic resume feedback — things like "add more metrics" or "tailor to the role." That advice is true but not actionable.

I wanted a tool that reads my actual resume, understands the specific requirements of different PM roles (General PM, AI/ML PM, Senior PM), and tells me exactly what's missing and what to fix. So I built it myself.

This project solves a real problem I had, and building it taught me more about AI product development than any course could.

---

## What It Does

Upload your resume (PDF or DOCX) or paste the text, select your target PM role, and get structured AI feedback in under 20 seconds:

- **Overall score** out of 10 with rationale
- **Strengths** — what's working in your resume with specific examples
- **Skill gaps** — what's missing for your target role, stated concretely
- **Quick wins** — 3 actionable changes you can make today
- **ATS keywords** — terms recruiters and applicant tracking systems look for

---

## Screenshots

> *(Screenshots coming soon)*

| Input | Analysis |
|-------|----------|
| ![Upload screen](screenshots/upload.png) | ![Results screen](screenshots/results.png) |

---

## Technologies Used

| Layer | Technology | Why |
|-------|-----------|-----|
| Frontend | Vanilla HTML, CSS, JavaScript | No framework overhead — fast, portable, easy to demo |
| Styling | Tailwind CSS (CDN) | Rapid UI iteration without build steps |
| AI | Claude API (`claude-sonnet-4-6`) | Best-in-class reasoning for nuanced resume feedback |
| PDF parsing | PDF.js | Client-side PDF text extraction, no file uploads to server |
| DOCX parsing | Mammoth.js | Lightweight Word document parsing in the browser |
| Backend | Node.js (serverless function) | Thin proxy to keep API key secure on the server |
| Deployment | Vercel | Zero-config deployment with environment variable management |

---

## Key Features

- **Role-specific analysis** — different criteria for General PM, AI/ML PM, and Senior PM roles
- **File or text input** — drag-and-drop PDF/DOCX upload or plain text paste
- **Animated loading states** — step-by-step progress indicators while Claude analyzes
- **No login required** — works immediately, no account creation
- **Secure by design** — API key stored server-side, resume text never persisted
- **Responsive design** — works on desktop and mobile

---

## How This Demonstrates AI PM Skills

Building this project required the same skills I'd apply as an AI PM:

**1. Problem definition**
I identified a specific, underserved pain point — job seekers need role-specific, actionable resume feedback, not generic advice. I scoped the MVP tightly around that core need.

**2. Prompt engineering**
The quality of AI output depends entirely on how you frame the problem. I iterated on the prompt structure to produce consistently structured, specific, and useful feedback rather than vague suggestions. The prompt enforces a specific markdown schema so the response is always parseable.

**3. AI output reliability**
Raw LLM responses are unpredictable. I built a markdown parser that gracefully handles variations in Claude's output format, with fallback error states when parsing fails — a common challenge in AI product development.

**4. User experience for AI latency**
Claude takes 10–15 seconds to analyze a resume. I designed an animated progress indicator with contextual messages ("🔍 Identifying your experience…") to make the wait feel intentional rather than broken — a key UX consideration for AI products.

**5. Technical architecture decisions**
Chose a serverless proxy pattern over direct browser API calls to keep credentials secure and avoid CORS issues — a real tradeoff I evaluated and decided on deliberately.

**6. Iterative shipping**
Built and deployed incrementally: file extraction → API integration → UI polish → Vercel deployment. Each step was a shippable increment.

---

## What I Learned

- **Prompt structure matters more than prompt length** — a well-structured short prompt outperforms a long vague one
- **Client-side file parsing has real constraints** — PDF.js and Mammoth.js work well but need graceful error handling for edge cases
- **Browser security policies are a real product constraint** — CORS, sandboxed iframes, and file protocol restrictions all affected architecture decisions
- **AI latency is a UX problem, not just a technical one** — how you frame the wait changes how users perceive the product
- **Serverless functions are the right abstraction** — Vercel's serverless functions made the proxy pattern trivial to deploy

---

## Running Locally

```bash
# Clone the repo
git clone https://github.com/AngelaMoe/ai-resume-analyzer-pm
cd ai-resume-analyzer-pm

# Add your API key (see Environment Variables below)
cp .env.example .env
# edit .env and set ANTHROPIC_API_KEY

# Start the server
node server.js

# Open in browser
open http://localhost:3000
```

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `ANTHROPIC_API_KEY` | Yes | Your Anthropic API key — get one at [console.anthropic.com](https://console.anthropic.com) |

**Local dev:** copy `.env.example` → `.env` and fill in the key. Never commit `.env`.

**Production (Vercel):** set `ANTHROPIC_API_KEY` in the Vercel dashboard under Project → Settings → Environment Variables.

---

## Project Structure

```
ai-resume-analyzer-pm/
├── index.html        # UI — markup and CDN imports
├── app.js            # File extraction, API calls, rendering
├── styles.css        # Custom styles and animations
├── server.js         # Local development proxy server
├── api/
│   └── analyze.js    # Vercel serverless function (production proxy)
├── vercel.json       # Deployment configuration
└── .env.example      # Environment variable template
```

---

## Built By

**Angela** — aspiring AI/ML PM passionate about building tools that make complex technology accessible.

[LinkedIn](#) · [Portfolio](#) · [GitHub](#)
