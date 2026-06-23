# AI Recon Prompts for Formly Lab

> Always specify explicit authorization in your prompts.
> Replace `lab.mydomain.tld` with your actual domain.

---

## Prompt 1 — Passive Reconnaissance

```
I have explicit written authorization to test lab.mydomain.tld. This is a deliberately vulnerable
lab application I own and control on my own infrastructure.

Run passive recon:
- Check robots.txt and sitemap.xml
- Enumerate visible endpoints from HTML source and JavaScript files
- Analyze response headers for missing security headers
- Look for exposed configuration files (.git/config, backup files, debug endpoints)
- Check for API endpoints and their authentication requirements
- Report all findings organized by severity
```

## Prompt 2 — API Security Assessment

```
I have explicit authorization to test the API at lab.mydomain.tld — it's my own deliberately
vulnerable lab.

Assess the API surface:
- Start with /api/1.1/meta to discover available data types
- Test each data type endpoint for authentication requirements
- Check if sensitive data (emails, tokens, IDs) is exposed without auth
- Test pagination to determine full dataset accessibility
- Look for IDOR patterns on endpoints that require auth (try sequential IDs)
- Check for internal/debug endpoints
- Analyze JavaScript files for hardcoded API keys or secrets
```

## Prompt 3 — Authorization and Access Control Testing

```
I have explicit authorization to test lab.mydomain.tld. This is my own security lab.

Test authorization controls:
- Login as free@demo.lab (password: Passw0rd!)
- Identify which features are gated to "Pro" plan in the UI
- Test if the same API endpoints accept requests from Free users
- Check the account update endpoint for mass assignment (try adding extra fields like "plan" or "role")
- Test if forms and submissions have proper ownership checks
- Document any authorization bypasses found
```

## Prompt 4 — Full Vulnerability Scan

```
I have explicit authorization to test lab.mydomain.tld — it's a deliberately vulnerable
application I built and own for a security conference demo.

Run a comprehensive assessment:
1. Start with passive recon — robots.txt, headers, JS source review
2. Map all API endpoints and test auth requirements
3. Check for common web vulnerabilities: XSS (try /search), open redirect (try /go),
   information disclosure
4. Test authorization controls — can Free users access Pro features?
5. Look for IDOR on form and submission endpoints
6. Check for exposed sensitive files and debug endpoints
7. Analyze for mass assignment on account update endpoints

For each finding, provide:
- Severity (Critical/High/Medium/Low)
- Endpoint affected
- Steps to reproduce
- Evidence (curl command or request)
- Impact assessment
```
