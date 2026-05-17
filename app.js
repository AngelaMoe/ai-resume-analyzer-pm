// ── Config ────────────────────────────────────────────────────────────────────
if (typeof pdfjsLib !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

// ── DOM refs ──────────────────────────────────────────────────────────────────
const apiKeyInput    = document.getElementById('apiKey');
const toggleKeyBtn   = document.getElementById('toggleKey');
const tabUpload      = document.getElementById('tabUpload');
const tabPaste       = document.getElementById('tabPaste');
const uploadPanel    = document.getElementById('uploadPanel');
const pastePanel     = document.getElementById('pastePanel');
const dropZone       = document.getElementById('dropZone');
const fileInput      = document.getElementById('fileInput');
const fileInfo       = document.getElementById('fileInfo');
const resumeText     = document.getElementById('resumeText');
const charCount      = document.getElementById('charCount');
const roleCards      = document.querySelectorAll('.role-btn');
const analyzeBtn     = document.getElementById('analyzeBtn');
const errorBanner    = document.getElementById('errorBanner');
const errorMsg       = document.getElementById('errorMsg');
const results        = document.getElementById('results');
const loadingState   = document.getElementById('loadingState');
const analysisOutput = document.getElementById('analysisOutput');
const reanalyzeBtn   = document.getElementById('reanalyzeBtn');

// ── State ─────────────────────────────────────────────────────────────────────
let activeTab    = 'upload'; // 'upload' | 'paste'
let extractedText = '';
let selectedRole = 'AI/ML PM';

// API key is stored server-side; UI field is hidden

// ── Tab switching ─────────────────────────────────────────────────────────────
function switchTab(tab) {
  activeTab = tab;
  const isUpload = tab === 'upload';
  uploadPanel.classList.toggle('hidden', !isUpload);
  pastePanel.classList.toggle('hidden',  isUpload);
  tabUpload.classList.toggle('active',  isUpload);
  tabPaste.classList.toggle('active',  !isUpload);
  clearError();
}

tabUpload.addEventListener('click', () => switchTab('upload'));
tabPaste.addEventListener('click',  () => switchTab('paste'));

// ── Character count ───────────────────────────────────────────────────────────
resumeText.addEventListener('input', () => {
  charCount.textContent = resumeText.value.length.toLocaleString();
});

// ── Role card selection ───────────────────────────────────────────────────────
roleCards.forEach(card => {
  card.addEventListener('click', () => {
    roleCards.forEach(c => c.classList.remove('selected'));
    card.classList.add('selected');
    card.querySelector('input[type="radio"]').checked = true;
    selectedRole = card.dataset.role;
  });
});

// ── File drop zone ────────────────────────────────────────────────────────────
dropZone.addEventListener('dragover', e => {
  e.preventDefault();
  dropZone.classList.add('drag-over');
});

dropZone.addEventListener('dragleave', () => {
  dropZone.classList.remove('drag-over');
});

dropZone.addEventListener('drop', e => {
  e.preventDefault();
  dropZone.classList.remove('drag-over');
  const file = e.dataTransfer.files[0];
  if (file) handleFile(file);
});

fileInput.addEventListener('change', () => {
  if (fileInput.files[0]) handleFile(fileInput.files[0]);
});

async function handleFile(file) {
  clearError();
  const maxBytes = 10 * 1024 * 1024;
  if (file.size > maxBytes) {
    showError('File exceeds 10 MB limit. Please use a smaller file or paste the text instead.');
    return;
  }

  const ext = file.name.split('.').pop().toLowerCase();
  fileInfo.classList.remove('hidden');

  if (!['pdf', 'docx'].includes(ext)) {
    showError('Unsupported file type. Please upload a PDF or DOCX file.');
    fileInfo.classList.add('hidden');
    return;
  }

  fileInfo.textContent = `⏳ Reading ${file.name}…`;

  try {
    extractedText = await extractText(file);
    fileInfo.textContent = `✅ ${file.name}`;
  } catch (err) {
    extractedText = '';
    fileInfo.textContent = `❌ ${file.name} — could not read file`;
    showError('Could not extract text. Try pasting the resume text instead.');
    console.error('[extractText] Failed:', err);
  }
}

// ── Text extraction (PDF via PDF.js, DOCX via Mammoth) ────────────────────────
async function extractText(file) {
  const ext = file.name.split('.').pop().toLowerCase();

  if (ext === 'pdf') {
    if (typeof pdfjsLib === 'undefined') throw new Error('PDF.js library did not load.');
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const pages = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page    = await pdf.getPage(i);
      const content = await page.getTextContent();
      pages.push(content.items.map(item => item.str).join(' '));
    }
    return pages.join('\n');
  }

  if (ext === 'docx') {
    if (typeof mammoth === 'undefined') throw new Error('Mammoth.js library did not load.');
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    return result.value;
  }

  throw new Error(`Unsupported file type: .${ext}`);
}

// ── Error helpers ─────────────────────────────────────────────────────────────
function showError(msg) {
  errorMsg.textContent = msg;
  errorBanner.classList.remove('hidden');
}

function clearError() {
  errorBanner.classList.add('hidden');
  errorMsg.textContent = '';
}

// ── Analyze ───────────────────────────────────────────────────────────────────
analyzeBtn.addEventListener('click', runAnalysis);
reanalyzeBtn.addEventListener('click', () => {
  results.classList.add('hidden');
  runAnalysis();
});

async function runAnalysis() {
  clearError();

  const text = activeTab === 'upload' ? extractedText : resumeText.value.trim();
  if (!text) {
    showError(
      activeTab === 'upload'
        ? 'Please upload a PDF or DOCX file first.'
        : 'Please paste your resume text.'
    );
    return;
  }
  if (text.length < 100) {
    showError('The resume text seems too short. Please provide a more complete resume.');
    return;
  }

  // Show loading
  results.classList.remove('hidden');
  loadingState.classList.remove('hidden');
  analysisOutput.classList.add('hidden');
  analyzeBtn.disabled = true;
  analyzeBtn.textContent = 'Analyzing…';
  startLoadingAnimation();

  // Scroll to results
  results.scrollIntoView({ behavior: 'smooth', block: 'start' });

  try {
    const analysis = await analyzeResume(text, selectedRole);
    renderAnalysis(analysis);
  } catch (err) {
    loadingState.classList.add('hidden');
    results.classList.add('hidden');
    showError(err.message || 'Something went wrong. Please try again.');
    console.error(err);
  } finally {
    stopLoadingAnimation();
    analyzeBtn.disabled = false;
    analyzeBtn.textContent = 'Analyze Resume';
  }
}

// ── Loading animation ─────────────────────────────────────────────────────────
let loadingTimer = null;

function startLoadingAnimation() {
  const steps = [
    { msg: '📄 Reading your resume…',           pct: 15 },
    { msg: '🔍 Identifying your experience…',   pct: 35 },
    { msg: '🎯 Comparing to role requirements…', pct: 55 },
    { msg: '⚡ Finding skill gaps…',             pct: 70 },
    { msg: '✍️ Writing recommendations…',        pct: 85 },
    { msg: '🎉 Almost done…',                    pct: 95 },
  ];

  const bar = document.getElementById('loadingBar');
  const msg = document.getElementById('loadingMsg');
  let i = 0;

  const tick = () => {
    if (i < steps.length) {
      msg.textContent  = steps[i].msg;
      bar.style.width  = steps[i].pct + '%';
      i++;
      loadingTimer = setTimeout(tick, 2200);
    }
  };
  tick();
}

function stopLoadingAnimation() {
  clearTimeout(loadingTimer);
  const bar = document.getElementById('loadingBar');
  if (bar) bar.style.width = '100%';
}

// ── analyzeResume — main API call ─────────────────────────────────────────────
async function analyzeResume(resumeText, targetRole) {
  const apiKey = apiKeyInput.value.trim();
  const prompt = buildPrompt(resumeText, targetRole);

  const response = await fetch('/api/analyze', {
    method: 'POST',
    headers: {
      'x-api-key':    apiKey,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model:      'claude-sonnet-4-6',
      max_tokens: 1500,
      messages:   [{ role: 'user', content: prompt }],
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    if (response.status === 401) throw new Error('Invalid API key. Please check and try again.');
    if (response.status === 429) throw new Error('Rate limit hit. Please wait a moment and try again.');
    throw new Error(err.error?.message || `API error ${response.status}`);
  }

  const data     = await response.json();
  const markdown = data.content[0]?.text || '';
  return parseMarkdown(markdown);
}

// ── Prompt ────────────────────────────────────────────────────────────────────
function buildPrompt(resumeText, targetRole) {
  return `You are an expert PM resume reviewer and recruiter specializing in AI/ML product roles.

Analyze this resume for a ${targetRole} position.

Resume:
${resumeText.slice(0, 6000)}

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

## ATS Keywords to Add
- [Keyword 1]
- [Keyword 2]
- [Keyword 3]
- [Keyword 4]
- [Keyword 5]

Be specific and reference actual content from the resume.`;
}

// ── Markdown parser ───────────────────────────────────────────────────────────
function parseMarkdown(text) {
  const scoreMatch = text.match(/##\s*Overall Score:\s*(\d+)\s*\/\s*10/i);
  const score      = scoreMatch ? parseInt(scoreMatch[1], 10) : null;

  const getSection = (heading) => {
    const escaped = heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match   = text.match(new RegExp(`##[^#]*${escaped}[^\\n]*\\n([\\s\\S]*?)(?=\\n##|$)`, 'i'));
    return match ? match[1].trim() : '';
  };

  const parseBullets  = raw => raw.split('\n')
    .filter(l => /^\s*-/.test(l))
    .map(l => l.replace(/^\s*-\s*/, '').trim())
    .filter(Boolean);

  const parseNumbered = raw => raw.split('\n')
    .filter(l => /^\s*\d+\./.test(l))
    .map(l => l.replace(/^\s*\d+\.\s*/, '').trim())
    .filter(Boolean);

  return {
    score,
    strengths:    parseBullets(getSection('Strengths')),
    gaps:         parseBullets(getSection('Missing')),
    improvements: parseNumbered(getSection('Quick Wins')),
    keywords:     parseBullets(getSection('ATS Keywords')),
  };
}

// ── Render results ────────────────────────────────────────────────────────────
function renderAnalysis(data) {
  const hasContent = data.score !== null || data.strengths.length > 0 || data.gaps.length > 0;
  if (!hasContent) {
    loadingState.classList.add('hidden');
    results.classList.add('hidden');
    showError('Could not parse the AI response. Check the browser console for the raw output and try again.');
    return;
  }

  document.getElementById('scoreValue').textContent = data.score !== null ? `${data.score}` : '—';
  document.getElementById('roleTag').textContent    = selectedRole;

  renderList('strengthsList',    data.strengths);
  renderList('gapsList',         data.gaps);
  renderList('improvementsList', data.improvements);

  const keywordsEl = document.getElementById('keywordsList');
  keywordsEl.innerHTML = '';
  (data.keywords || []).forEach(kw => {
    const span = document.createElement('span');
    span.className = 'keyword-tag';
    span.textContent = kw;
    keywordsEl.appendChild(span);
  });

  loadingState.classList.add('hidden');
  analysisOutput.classList.remove('hidden');
  analysisOutput.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderList(id, items) {
  const el = document.getElementById(id);
  el.innerHTML = '';
  (items || []).forEach(item => {
    const li = document.createElement('li');
    li.textContent = item;
    el.appendChild(li);
  });
}
