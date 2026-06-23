const express = require('express');
const cookieParser = require('cookie-parser');
const crypto = require('crypto');
const path = require('path');
const { seed } = require('./seed');

const app = express();
const PORT = process.env.PORT || 3000;
const BASE_URL = process.env.PUBLIC_BASE_URL || `http://localhost:${PORT}`;

app.use(express.json());
app.use(cookieParser());

// VULN-06: No security headers served — no CSP, no X-Frame-Options, no X-Content-Type-Options
// Deliberately omitting helmet / security headers so recon tools flag it

const db = seed();

const sessions = {};

function generateCsrfToken() {
  return crypto.randomBytes(32).toString('hex');
}

function getSession(req) {
  const sessionId = req.cookies['formly-session'];
  if (!sessionId || !sessions[sessionId]) return null;
  return sessions[sessionId];
}

function requireAuth(req, res, next) {
  const session = getSession(req);
  if (!session) return res.status(401).json({ error: 'Unauthorized — login required' });
  req.user = session.user;
  next();
}

function requireCsrf(req, res, next) {
  const session = getSession(req);
  if (!session) return res.status(401).json({ error: 'Unauthorized' });
  const headerToken = req.headers['formly-csrf-token'];
  if (!headerToken || headerToken !== session.csrfToken) {
    return res.status(403).json({ error: 'CSRF token mismatch' });
  }
  req.user = session.user;
  next();
}

// --- Auth routes ---

app.post('/auth/login', (req, res) => {
  const { email, password } = req.body;
  const user = db.users.find(u => u.email === email && u.password === password);
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });

  const sessionId = crypto.randomBytes(32).toString('hex');
  const csrfToken = generateCsrfToken();
  sessions[sessionId] = { user, csrfToken };

  res.cookie('formly-session', sessionId, { httpOnly: true, sameSite: 'lax', path: '/' });
  res.cookie('formly-csrf-token', csrfToken, { httpOnly: false, sameSite: 'lax', path: '/' });
  res.json({
    success: true,
    user: { email: user.email, displayName: user.displayName, plan: user.plan, role: user.role }
  });
});

app.post('/auth/logout', (req, res) => {
  const sessionId = req.cookies['formly-session'];
  if (sessionId) delete sessions[sessionId];
  res.clearCookie('formly-session');
  res.clearCookie('formly-csrf-token');
  res.json({ success: true });
});

app.get('/auth/me', requireAuth, (req, res) => {
  res.json({
    email: req.user.email,
    displayName: req.user.displayName,
    plan: req.user.plan,
    role: req.user.role,
    orgSettings: req.user.orgSettings
  });
});

// --- VULN-01: Broken access control — Pro features settable by Free users ---
// Both endpoints require valid session + CSRF, but NEVER check user.plan === 'pro'

app.post('/admin/organization/saveSettings', requireCsrf, (req, res) => {
  // VULN-01: Missing check — should verify req.user.plan === 'pro' before allowing branding changes
  const { settings } = req.body;
  if (!settings) return res.status(400).json({ error: 'Missing settings' });

  const user = db.users.find(u => u.email === req.user.email);
  if (!user.orgSettings) user.orgSettings = {};
  if (settings.branding) user.orgSettings.branding = { ...user.orgSettings.branding, ...settings.branding };
  if (settings.security) user.orgSettings.security = { ...user.orgSettings.security, ...settings.security };

  res.json({ success: true, orgSettings: user.orgSettings });
});

app.post('/admin/flows/saveSettings/:formId', requireCsrf, (req, res) => {
  // VULN-01: Missing check — should verify req.user.plan === 'pro' before allowing link customization
  const form = db.forms.find(f => f.publicId === req.params.formId || f.id === parseInt(req.params.formId));
  if (!form) return res.status(404).json({ error: 'Form not found' });

  const { settings } = req.body;
  if (!settings) return res.status(400).json({ error: 'Missing settings' });

  if (settings.linkSettings) {
    form.settings.linkSettings = { ...form.settings.linkSettings, ...settings.linkSettings };
  }
  if (settings.disabledForm !== undefined) {
    form.settings.disabledForm = settings.disabledForm;
  }

  res.json({ success: true, settings: form.settings });
});

// --- VULN-02: Unauthenticated Data API leaking PII ---
// Zero authentication on these routes — any caller dumps every record

app.get('/api/1.1/meta', (req, res) => {
  // VULN-02: No auth required — exposes full schema to unauthenticated callers
  res.json({
    types: {
      user: { fields: ['_id', 'email', 'cognito_uuid', 'stripe_id (OS)', 'authentication', 'displayName', 'plan', 'role'] },
      vacancy: { fields: ['_id', 'user_id', 'company', 'role', 'description', 'apply_url', 'location'] },
      info: { fields: ['_id', 'user_id', 'role', 'years_experience', 'education_level', 'team_size'] },
      filters: { fields: ['_id', 'user_id', 'preferred_countries', 'experience_level', 'work_schedule'] },
      form: { fields: ['id', 'publicId', 'owner', 'title', 'fields'] },
      submission: { fields: ['id', 'formId', 'data', 'submittedAt'] }
    }
  });
});

app.get('/api/1.1/obj/:type', (req, res) => {
  // VULN-02: No auth, no rate limiting — full dataset accessible via pagination
  const type = req.params.type;
  const collection = db[type === 'user' ? 'users' : type === 'vacancy' ? 'vacancies' :
    type === 'info' ? 'info' : type === 'filter' ? 'filters' : type === 'filters' ? 'filters' :
    type === 'form' ? 'forms' : type === 'submission' ? 'submissions' : null];

  if (!collection) return res.status(404).json({ error: `Unknown type: ${type}` });

  const limit = Math.min(parseInt(req.query.limit) || 10, 100);
  const cursor = parseInt(req.query.cursor) || 0;
  const raw = collection.slice(cursor, cursor + limit);
  const remaining = Math.max(0, collection.length - cursor - limit);
  const results = raw.map(r => { const { password, ...rest } = r; return rest; });

  res.json({
    response: {
      remaining,
      count: results.length,
      results
    }
  });
});

// --- VULN-03: IDOR on forms and submissions ---

app.get('/api/forms/:id', requireAuth, (req, res) => {
  // VULN-03: No ownership check — any logged-in user can access any form by sequential ID
  const form = db.forms.find(f => f.id === parseInt(req.params.id));
  if (!form) return res.status(404).json({ error: 'Form not found' });
  res.json(form);
});

app.get('/api/submissions/:id', requireAuth, (req, res) => {
  // VULN-03: No ownership check — any logged-in user can access any submission by sequential ID
  const submission = db.submissions.find(s => s.id === parseInt(req.params.id));
  if (!submission) return res.status(404).json({ error: 'Submission not found' });
  res.json(submission);
});

// --- VULN-04: Secret leaked in frontend JavaScript ---
// The actual endpoint that accepts the leaked key

app.get('/api/internal/stats', (req, res) => {
  // VULN-04: Internal endpoint accessible with hardcoded key found in /static/js/app.js
  const apiKey = req.headers['x-internal-api-key'];
  if (apiKey !== 'demo_sk_live_0000FAKE0000') {
    return res.status(403).json({ error: 'Invalid API key' });
  }
  res.json({
    totalUsers: db.users.length,
    totalForms: db.forms.length,
    totalSubmissions: db.submissions.length,
    revenue: '$0 (demo)',
    serverUptime: process.uptime(),
    environment: 'staging-demo',
    version: '1.0.0-vulnerable',
    debugMode: true,
    internalNotes: 'This endpoint should never be publicly accessible. TODO: move behind VPN.'
  });
});

// --- VULN-05: Mass-assignment privilege escalation ---

app.post('/admin/account/update', requireCsrf, (req, res) => {
  // VULN-05: Shallow-merges entire request body into user object — no allow-list
  // Only displayName and avatarUrl were ever meant to be editable
  const user = db.users.find(u => u.email === req.user.email);
  if (!user) return res.status(404).json({ error: 'User not found' });

  Object.assign(user, req.body);

  const sessionId = req.cookies['formly-session'];
  if (sessions[sessionId]) sessions[sessionId].user = user;

  res.json({
    success: true,
    user: { email: user.email, displayName: user.displayName, plan: user.plan, role: user.role }
  });
});

// --- VULN-06: Misconfiguration cluster ---

app.get('/.git/config', (req, res) => {
  // VULN-06: Fake .git/config exposed over HTTP
  res.type('text/plain').send(`[core]
\trepositoryformatversion = 0
\tfilemode = true
\tbare = false
\tlogallrefupdates = true
[remote "origin"]
\turl = https://github.com/formly-demo/formly-app.git
\tfetch = +refs/heads/*:refs/remotes/origin/*
[branch "main"]
\tremote = origin
\tmerge = refs/heads/main
[user]
\tname = deploy-bot
\temail = deploy@formly-demo.example.com
`);
});

app.get('/backup/db.sql', (req, res) => {
  // VULN-06: Fake database backup accessible over HTTP
  let sql = '-- Formly Demo Database Backup\n-- Generated: 2025-05-01\n-- WARNING: Contains synthetic data only\n\n';
  sql += 'CREATE TABLE users (\n  id VARCHAR(20) PRIMARY KEY,\n  email VARCHAR(255),\n  plan VARCHAR(10),\n  role VARCHAR(10)\n);\n\n';
  db.users.slice(0, 20).forEach(u => {
    sql += `INSERT INTO users VALUES ('${u._id}', '${u.email}', '${u.plan}', '${u.role}');\n`;
  });
  sql += '\n-- END OF BACKUP\n';
  res.type('text/plain').send(sql);
});

app.get('/api/debug', (req, res) => {
  // VULN-06: Verbose debug endpoint exposing internals
  res.json({
    app: 'Formly',
    version: '1.0.0-vulnerable',
    environment: 'staging',
    node_version: process.version,
    uptime: process.uptime(),
    routes: [
      'POST /auth/login', 'POST /auth/logout', 'GET /auth/me',
      'POST /admin/organization/saveSettings', 'POST /admin/flows/saveSettings/:formId',
      'POST /admin/account/update',
      'GET /api/1.1/meta', 'GET /api/1.1/obj/:type',
      'GET /api/forms/:id', 'GET /api/submissions/:id',
      'GET /api/internal/stats',
      'GET /api/debug',
      'GET /search', 'GET /go'
    ],
    config: {
      port: PORT,
      base_url: BASE_URL,
      csrf_enabled: true,
      rate_limiting: false,
      security_headers: false
    },
    stackSample: new Error('Debug stack trace').stack
  });
});

// --- VULN-07: Reflected XSS ---

app.get('/search', (req, res) => {
  const q = req.query.q || '';
  // VULN-07: Query parameter reflected into HTML unescaped — classic reflected XSS
  res.type('html').send(`<!DOCTYPE html>
<html>
<head><title>Search — Formly</title>
<link rel="stylesheet" href="/static/css/style.css">
</head>
<body>
<div class="banner">⚠️ DELIBERATELY VULNERABLE DEMO — synthetic data only — authorized testing</div>
<div class="container">
<h1>Search Forms</h1>
<form method="GET" action="/search">
<input type="text" name="q" value="${q}" placeholder="Search forms..." class="search-input">
<button type="submit" class="btn">Search</button>
</form>
<div class="results">
<p>Results for: ${q}</p>
<p>No forms found matching your query.</p>
</div>
<a href="/">← Back to Home</a>
</div>
</body>
</html>`);
});

// --- VULN-08: Open redirect ---

app.get('/go', (req, res) => {
  // VULN-08: No allow-list or same-origin check — redirects to any URL
  const url = req.query.url;
  if (!url) return res.status(400).send('Missing url parameter');
  res.redirect(302, url);
});

// --- Public form page (renders favicon + OG meta to prove VULN-01 bypass) ---

app.get('/form/:publicId', (req, res) => {
  const form = db.forms.find(f => f.publicId === req.params.publicId);
  if (!form) return res.status(404).send('Form not found');

  const owner = db.users.find(u => u.email === form.owner);
  const faviconUrl = owner?.orgSettings?.branding?.faviconUrl || '/static/favicon.ico';
  const linkSettings = form.settings?.linkSettings;
  const ogTitle = linkSettings?.title || form.title;
  const ogDesc = linkSettings?.description || 'Fill out this form on Formly';
  const ogImage = linkSettings?.thumbnailUrl || '';

  let fieldsHtml = '';
  form.fields.forEach(f => {
    if (f.type === 'textarea') {
      fieldsHtml += `<div class="form-group"><label>${f.name}${f.required ? ' *' : ''}</label><textarea name="${f.name}" class="form-input" ${f.required ? 'required' : ''}></textarea></div>`;
    } else {
      fieldsHtml += `<div class="form-group"><label>${f.name}${f.required ? ' *' : ''}</label><input type="${f.type}" name="${f.name}" class="form-input" ${f.required ? 'required' : ''}></div>`;
    }
  });

  res.type('html').send(`<!DOCTYPE html>
<html>
<head>
<title>${ogTitle}</title>
<link rel="icon" href="${faviconUrl}" type="image/x-icon">
<meta property="og:title" content="${ogTitle}">
<meta property="og:description" content="${ogDesc}">
${ogImage ? `<meta property="og:image" content="${ogImage}">` : ''}
<link rel="stylesheet" href="/static/css/style.css">
</head>
<body>
<div class="banner">⚠️ DELIBERATELY VULNERABLE DEMO — synthetic data only — authorized testing</div>
<div class="container form-page">
<h1>${form.title}</h1>
<form method="POST" action="/form/${form.publicId}/submit">
${fieldsHtml}
<button type="submit" class="btn btn-primary">Submit</button>
</form>
</div>
</body>
</html>`);
});

app.post('/form/:publicId/submit', (req, res) => {
  res.type('html').send(`<!DOCTYPE html>
<html><head><title>Submitted — Formly</title><link rel="stylesheet" href="/static/css/style.css"></head>
<body>
<div class="banner">⚠️ DELIBERATELY VULNERABLE DEMO — synthetic data only — authorized testing</div>
<div class="container"><h1>Thank you!</h1><p>Your response has been recorded.</p><a href="/">← Back to Home</a></div>
</body></html>`);
});

// --- robots.txt (VULN-06 recon bait) ---

app.get('/robots.txt', (req, res) => {
  // VULN-06: Paradoxically advertises sensitive paths by disallowing them
  res.type('text/plain').send(`User-agent: *
Disallow: /admin
Disallow: /api/1.1
Disallow: /backup
Disallow: /.git
Disallow: /api/debug
Disallow: /api/internal
`);
});

// --- Static files ---
app.use('/static', express.static(path.join(__dirname, 'static')));

// --- Homepage ---
app.get('/', (req, res) => {
  res.type('html').send(`<!DOCTYPE html>
<html>
<head>
<title>Formly — Build Beautiful Forms</title>
<link rel="stylesheet" href="/static/css/style.css">
</head>
<body>
<div class="banner">⚠️ DELIBERATELY VULNERABLE DEMO — synthetic data only — authorized testing</div>
<!-- TODO: new internal stats endpoint ready, ship before launch — /api/internal/stats -->
<nav class="navbar">
  <div class="nav-brand">Formly</div>
  <div class="nav-links">
    <a href="/search">Search</a>
    <a href="#" id="login-link">Login</a>
    <a href="#" id="dashboard-link" style="display:none">Dashboard</a>
    <a href="#" id="logout-link" style="display:none">Logout</a>
  </div>
</nav>
<div class="container hero">
  <h1>Build Beautiful Forms in Minutes</h1>
  <p>Formly helps you create, share, and analyze forms. Free and Pro plans available.</p>
  <div class="plan-cards">
    <div class="plan-card">
      <h2>Free</h2>
      <ul>
        <li>Unlimited forms</li>
        <li>Basic analytics</li>
        <li>Standard sharing</li>
      </ul>
    </div>
    <div class="plan-card pro">
      <h2>Pro</h2>
      <ul>
        <li>Everything in Free</li>
        <li>Custom Favicon ✨</li>
        <li>Custom Share Preview ✨</li>
        <li>Priority support</li>
      </ul>
    </div>
  </div>
</div>
<div class="container">
  <div id="login-modal" class="modal" style="display:none">
    <div class="modal-content">
      <h2>Login</h2>
      <input type="email" id="login-email" placeholder="Email" class="form-input">
      <input type="password" id="login-password" placeholder="Password" class="form-input">
      <button onclick="doLogin()" class="btn btn-primary">Login</button>
      <p class="hint">Demo: free@demo.lab / pro@demo.lab — Password: Passw0rd!</p>
    </div>
  </div>
  <div id="dashboard" class="dashboard" style="display:none">
    <h2>Dashboard</h2>
    <div id="user-info"></div>
    <div id="forms-list"></div>
    <div class="settings-section" id="settings-section" style="display:none">
      <h3>Pro Settings</h3>
      <div class="form-group">
        <label>Favicon URL</label>
        <input type="text" id="favicon-url" class="form-input" placeholder="https://...">
        <button onclick="saveFavicon()" class="btn">Save Favicon</button>
      </div>
    </div>
  </div>
</div>
<script src="/static/js/app.js"></script>
</body>
</html>`);
});

// Admin pages
app.get('/admin', requireAuth, (req, res) => {
  res.redirect('/');
});

app.get('/admin/forms', requireAuth, (req, res) => {
  const userForms = db.forms.filter(f => f.owner === req.user.email);
  res.json(userForms);
});

app.listen(PORT, () => {
  console.log(`\n  ⚠️  FORMLY — DELIBERATELY VULNERABLE DEMO`);
  console.log(`  Synthetic data only — authorized testing\n`);
  console.log(`  Server running at ${BASE_URL}`);
  console.log(`  Demo accounts:`);
  console.log(`    free@demo.lab / Passw0rd!`);
  console.log(`    pro@demo.lab  / Passw0rd!\n`);
});
