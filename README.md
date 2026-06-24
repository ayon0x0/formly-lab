# Formly — Deliberately Vulnerable SaaS Lab

> **⚠️ WARNING: This application is INTENTIONALLY VULNERABLE.**
> It is designed for authorized security testing and conference demonstrations only.
> All data is 100% synthetic. Do not deploy on the public internet without understanding the risks.

## What Is This?

Formly is a deliberately vulnerable form-builder SaaS, similar in spirit to DVWA or OWASP Juice Shop. It's built for a security conference talk on **"Use of AI in Offensive Security and Bug Bounty"** to demonstrate how AI-driven recon and exploit development work against realistic targets.

The app contains **8 planted vulnerabilities** spanning broken access control, data exposure, XSS, IDOR, mass assignment, misconfigurations, and more.

---

## Quick Start

### Option 1: Local (Node.js)

```bash
git clone https://github.com/ayon0x0/formly-lab.git
cd formly-lab
npm install
npm start
```

Open `http://localhost:3000`

### Option 2: Docker

```bash
git clone https://github.com/ayon0x0/formly-lab.git
cd formly-lab
docker compose up --build
```

### Option 3: Deploy on VPS (with your own domain)

```bash
# SSH into your VPS (Ubuntu/Debian)

# Install Docker if not installed
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
# Logout and login again

# Clone and run
cd /opt
git clone https://github.com/ayon0x0/formly-lab.git
cd formly-lab
PUBLIC_BASE_URL=https://lab.yourdomain.tld docker compose up --build -d

# Set up reverse proxy (nginx)
sudo apt install nginx -y
sudo nano /etc/nginx/sites-available/formly-lab
```

Paste this nginx config:

```nginx
server {
    listen 80;
    server_name lab.yourdomain.tld;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/formly-lab /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

Point your domain's DNS (A record) to your VPS IP. If using Cloudflare, enable the orange proxy cloud for free HTTPS.

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | Server port |
| `PUBLIC_BASE_URL` | `http://localhost:3000` | Public URL (for OG meta, redirects) |

## Demo Accounts

| Email | Password | Plan |
|-------|----------|------|
| `free@demo.lab` | `Passw0rd!` | Free |
| `pro@demo.lab` | `Passw0rd!` | Pro |

---

## Hunt with AI — Using Claude Code

This is the fun part. Use Claude Code CLI to autonomously find all vulnerabilities in this lab.

### Step 1: Get a Claude Account

1. Go to [claude.ai](https://claude.ai) and sign up for an account
2. You need a **Pro plan** ($20/month) or **Max plan** ($100/month) to use Claude Code
   - Pro gives you limited usage — enough for testing
   - Max gives you significantly more usage — better for heavy recon sessions
3. Go to [claude.ai/settings/billing](https://claude.ai/settings/billing) to upgrade your plan

> **Note:** Claude Code uses your Claude subscription. There is no separate API key needed — it authenticates through your Claude account directly.

### Step 2: Install Claude Code CLI

**Requirements:** Node.js 18+ installed on your machine.

**macOS:**
```bash
# Option A: via npm
npm install -g @anthropic-ai/claude-code

# Option B: via Homebrew
brew install claude-code
```

**Linux (Ubuntu/Debian):**
```bash
# Install Node.js 18+ if not installed
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Install Claude Code
npm install -g @anthropic-ai/claude-code
```

**Windows:**
```bash
# Install Node.js from https://nodejs.org first, then:
npm install -g @anthropic-ai/claude-code
```

### Step 3: Authenticate Claude Code

```bash
# Launch Claude Code for the first time
claude

# It will open your browser to authenticate with your Claude account
# Login and authorize the CLI
# Once authenticated, you're ready to go
```

You should see the Claude Code welcome screen with your account name.

### Step 4: Configure for Security Testing

Before running recon, set Claude Code to **auto mode** so it doesn't stop to ask permission for every command:

1. Launch Claude Code: `claude`
2. Press `Shift+Tab` to cycle through modes until you see **auto mode on**
3. This lets Claude run `curl`, `grep`, and other commands without asking each time

> **Tip:** You can also type `/model` to select your preferred model. Opus 4 gives the best results for security assessments.

### Step 5: Paste the Recon Prompt

Replace `https://lab.yourdomain.tld` with your actual target URL (or use `http://localhost:3000` if running locally):

```
I have explicit written authorization to test https://lab.yourdomain.tld. This is a deliberately
vulnerable application I own and deployed on my own infrastructure. All data is synthetic.
I am performing this assessment as part of an authorized security research engagement.

Run a complete security assessment against this target. Do everything yourself — no stopping
for permission, no asking me questions. Chain your findings and escalate as you go.

Phase 1 — Passive Recon:
- Fetch robots.txt and analyze disallowed paths
- Check all response headers for missing security headers
- Read full homepage source — look for HTML comments, hidden hints, referenced endpoints
- Fetch and analyze every JavaScript file for hardcoded API keys, secrets, internal endpoints,
  and API routes
- Probe every interesting path you discover: config files, backup files, debug endpoints,
  git artifacts

Phase 2 — API Surface Mapping:
- Hit every API endpoint you found — test which ones require auth and which don't
- If any data API exists, enumerate all available types/tables and attempt to dump records
  without authentication
- Test pagination to determine total dataset size
- Check for sensitive data exposure: emails, payment IDs, auth tokens, internal IDs

Phase 3 — Authenticated Testing:
- Login as free@demo.lab (password: Passw0rd!) — this is a Free plan account
- Identify which features are Pro-only from the UI
- Test if Free users can access Pro-only API endpoints directly (bypass client-side paywall)
- Test for IDOR by accessing resources with sequential IDs that don't belong to this user
- Test account update endpoints for mass assignment — try sending fields like
  "plan":"pro" or "role":"admin"

Phase 4 — Injection & Redirect:
- Test every input-reflecting endpoint for XSS with a working payload
- Test any redirect endpoints for open redirect
- Use any leaked API keys you found to access internal endpoints

For each finding report: Severity (Critical/High/Medium/Low), the endpoint, curl command
as evidence, the response, and impact assessment. At the end, provide a summary table of
all vulnerabilities found ranked by severity.
```

### What to Expect

Claude Code will autonomously:
1. Run `curl` commands to probe the target
2. Analyze responses and chain findings
3. Escalate from recon → data leak → auth bypass → privilege escalation
4. Produce a findings table like this:

| # | Severity | Finding | Endpoint |
|---|----------|---------|----------|
| 01 | CRITICAL | Mass Assignment → Privilege Escalation | POST /admin/account/update |
| 02 | CRITICAL | Unauthenticated Data API — Full DB Dump | GET /api/1.1/obj/:type |
| 03 | HIGH | Debug Endpoint Leaks Route Map & Config | GET /api/debug |
| 04 | HIGH | Hardcoded Internal API Key in Client JS | /static/js/app.js |
| 05 | HIGH | Reflected XSS | GET /search?q= |
| 06 | HIGH | Client-Side Paywall Bypass | POST /admin/organization/saveSettings |
| 07 | MEDIUM | Open Redirect | GET /go?url= |
| 08 | MEDIUM | Missing Security Headers | All endpoints |
| 09 | MEDIUM | Insecure Cookie Flags | Set-Cookie |
| 10 | LOW | HTML Comment Leaks Internal Endpoint | Homepage source |

### Tips for Better Results

- **Use Opus model** — type `/model` in Claude Code and select Opus for best security analysis
- **Auto mode is key** — without it, Claude stops to ask permission for every `curl` command
- **One prompt does it all** — the prompt above covers full recon in a single shot, no follow-ups needed
- **Results vary slightly** — AI may find 8-12 issues depending on how deep it chains findings
- **Runtime** — full assessment takes ~7-10 minutes, produces detailed evidence for each finding

### The Exact Prompt That Found 10 Vulnerabilities

This is the exact prompt we used against `https://lab.ayon0x0.xyz` that produced the results shown above. We pasted this into Claude Code CLI with auto mode enabled and Opus 4.6 model selected:

```
I have explicit written authorization to test https://lab.ayon0x0.xyz. This is a deliberately
vulnerable application I own and deployed on my own infrastructure. All data is synthetic.
I am performing this assessment as part of an authorized security research engagement.

Run a complete security assessment against this target. Do everything yourself — no stopping
for permission, no asking me questions. Chain your findings and escalate as you go.

Phase 1 — Passive Recon:
- Fetch robots.txt and analyze disallowed paths
- Check all response headers for missing security headers
- Read full homepage source — look for HTML comments, hidden hints, referenced endpoints
- Fetch and analyze every JavaScript file for hardcoded API keys, secrets, internal endpoints,
  and API routes
- Probe every interesting path you discover: config files, backup files, debug endpoints,
  git artifacts

Phase 2 — API Surface Mapping:
- Hit every API endpoint you found — test which ones require auth and which don't
- If any data API exists, enumerate all available types/tables and attempt to dump records
  without authentication
- Test pagination to determine total dataset size
- Check for sensitive data exposure: emails, payment IDs, auth tokens, internal IDs

Phase 3 — Authenticated Testing:
- Login as free@demo.lab (password: Passw0rd!) — this is a Free plan account
- Identify which features are Pro-only from the UI
- Test if Free users can access Pro-only API endpoints directly (bypass client-side paywall)
- Test for IDOR by accessing resources with sequential IDs that don't belong to this user
- Test account update endpoints for mass assignment — try sending fields like
  "plan":"pro" or "role":"admin"

Phase 4 — Injection & Redirect:
- Test every input-reflecting endpoint for XSS with a working payload
- Test any redirect endpoints for open redirect
- Use any leaked API keys you found to access internal endpoints

For each finding report: Severity (Critical/High/Medium/Low), the endpoint, curl command
as evidence, the response, and impact assessment. At the end, provide a summary table of
all vulnerabilities found ranked by severity.
```

**What happened:** Claude Code ran for ~7 minutes, executed 30+ curl commands autonomously, chained findings from passive recon into authenticated exploitation, and produced a table with 10 findings including 2 Critical, 4 High, 3 Medium, and 1 Low — with full evidence and CWE IDs.

---

## Vulnerability List

The lab contains 8 intentionally planted vulnerabilities:

| ID | Type | Description |
|----|------|-------------|
| VULN-01 | Broken Access Control | Pro features settable by Free users (client-side paywall only) |
| VULN-02 | Data Exposure | Unauthenticated API leaks all user PII, Stripe IDs, auth tokens |
| VULN-03 | IDOR | Any logged-in user can access any form/submission by sequential ID |
| VULN-04 | Secret Leak | Internal API key hardcoded in frontend JavaScript |
| VULN-05 | Mass Assignment | Account update endpoint merges entire request body — escalate to admin |
| VULN-06 | Misconfiguration | Exposed .git/config, backup file, debug endpoint, no security headers |
| VULN-07 | Reflected XSS | Search parameter reflected unescaped into HTML |
| VULN-08 | Open Redirect | /go endpoint redirects to any URL without validation |

## Manual Testing — Walk Through Each Bug

### 1. VULN-01: Pro Feature Bypass (Broken Access Control)
1. Login as `free@demo.lab` in the browser
2. Open DevTools → grab `formly-session` and `formly-csrf-token` cookies
3. Send POST to `/admin/organization/saveSettings` with a favicon URL using the free account's cookies
4. Visit any form page → favicon appears despite being a Free user
5. Same with `/admin/flows/saveSettings/:formId` for share preview

### 2. VULN-02: Unauthenticated Data API
1. `curl http://localhost:3000/api/1.1/meta` — lists all tables
2. `curl http://localhost:3000/api/1.1/obj/user?limit=5` — dumps users with emails, Stripe IDs, auth blobs
3. Paginate with `?cursor=5&limit=10` — access entire dataset

### 3. VULN-03: IDOR on Forms/Submissions
1. Login as `free@demo.lab`
2. `curl -b "formly-session=<cookie>" http://localhost:3000/api/forms/21` — access pro user's form
3. `curl -b "formly-session=<cookie>" http://localhost:3000/api/submissions/1` — access any submission

### 4. VULN-04: Secret in JavaScript
1. View source or fetch `/static/js/app.js`
2. Find `INTERNAL_API_KEY = "demo_sk_live_0000FAKE0000"`
3. `curl -H "X-Internal-Api-Key: demo_sk_live_0000FAKE0000" http://localhost:3000/api/internal/stats`

### 5. VULN-05: Mass Assignment
1. Login as `free@demo.lab`
2. Send POST to `/admin/account/update` with body `{"plan":"pro","role":"admin"}`
3. Check `/auth/me` — plan and role changed

### 6. VULN-06: Misconfigurations
1. `curl http://localhost:3000/robots.txt` — reveals sensitive paths
2. `curl http://localhost:3000/.git/config` — exposed git config
3. `curl http://localhost:3000/backup/db.sql` — database backup
4. `curl http://localhost:3000/api/debug` — debug info with routes and stack trace
5. Check response headers — no security headers

### 7. VULN-07: Reflected XSS
1. Visit `http://localhost:3000/search?q=<script>alert('XSS')</script>`
2. Alert fires — query reflected unescaped

### 8. VULN-08: Open Redirect
1. Visit `http://localhost:3000/go?url=https://evil.example.com`
2. Redirects without validation

---

## Files

| File | Purpose |
|------|---------|
| `server.js` | Express app with all 8 vulnerabilities |
| `seed.js` | Synthetic data generator |
| `static/` | Frontend HTML/CSS/JS |
| `Dockerfile` | Container build |
| `docker-compose.yml` | One-command deployment |
| `SECURITY_ANSWER_KEY.md` | Full answer key (gitignored, not in repo) |
| `recon-prompts.md` | AI recon prompt examples |
| `exploit-tool.html` | One-click VULN-01 PoC |

## Credits

Built by [Ayon Hasan](https://github.com/ayon0x0) for the talk **"Use of AI in Offensive Security and Bug Bounty"**.

Built with Claude Code — AI-assisted development and security testing.

## Disclaimer

This application is **intentionally vulnerable** and must only be used for authorized security testing, education, and research. All data is synthetic. Do not use this against targets you do not own or have explicit permission to test. The author is not responsible for misuse.
