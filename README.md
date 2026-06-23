# Formly — Deliberately Vulnerable SaaS Lab

> **⚠️ WARNING: This application is INTENTIONALLY VULNERABLE.**
> It is designed for authorized security testing and conference demonstrations only.
> All data is 100% synthetic. Do not deploy on the public internet without understanding the risks.

## What Is This?

Formly is a deliberately vulnerable form-builder SaaS, similar in spirit to DVWA or OWASP Juice Shop. It's built for a security conference talk on **"Use of AI in Offensive Security and Bug Bounty"** to demonstrate how AI-driven recon and exploit development work against realistic targets.

The app contains **8 planted vulnerabilities** spanning broken access control, data exposure, XSS, IDOR, mass assignment, misconfigurations, and more.

## Quick Start

### Local (Node.js)

```bash
npm install
npm start
```

Open `http://localhost:3000`

### Docker

```bash
docker compose up --build
```

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | Server port |
| `PUBLIC_BASE_URL` | `http://localhost:3000` | Public URL (for OG meta, redirects) |

### Deploy Behind Reverse Proxy (TLS)

The app listens on HTTP. For HTTPS, place it behind nginx/Caddy/Traefik:

```nginx
server {
    listen 443 ssl;
    server_name lab.yourdomain.tld;
    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## Demo Accounts

| Email | Password | Plan |
|-------|----------|------|
| `free@demo.lab` | `Passw0rd!` | Free |
| `pro@demo.lab` | `Passw0rd!` | Pro |

## Demo Script — Walking Through Each Bug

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

## Files

| File | Purpose |
|------|---------|
| `server.js` | Express app with all 8 vulnerabilities |
| `seed.js` | Synthetic data generator |
| `static/` | Frontend HTML/CSS/JS |
| `Dockerfile` | Container build |
| `docker-compose.yml` | One-command deployment |
| `SECURITY_ANSWER_KEY.md` | Full answer key (gitignored) |
| `recon-prompts.md` | AI recon prompt examples |
| `exploit-tool.html` | One-click VULN-01 PoC |
