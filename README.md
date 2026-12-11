# Larkspan Physio: website security check

[![ci](https://github.com/jdcreativestudiodesign-ux/larkspan-security-check/actions/workflows/ci.yml/badge.svg)](https://github.com/jdcreativestudiodesign-ux/larkspan-security-check/actions/workflows/ci.yml)

**Portfolio demo.** Larkspan Physio is an invented clinic, and this is an example scenario, not a real client's results.

A small clinic site lets patients request appointments and lets staff read those requests. Nobody had checked it for security. This check found 13 problems, fixed each one, and added tests that prove the fixes. Every test is also checked the other way round: put the problem back, and its test must fail.

**Proof:** 41 tests pass on Node 22 and Node 26. 19 of 19 planted problems are caught (one per fix, plus one for the demo notice on the form). Dependency scan and secrets scan are clean. Full report: [docs/security-check-report.pdf](docs/security-check-report.pdf).

**Live demo:** https://larkspan-security-check.vercel.app (the public page, form and security headers; staff login is off on the live site).

![The Larkspan Physio demo page: an appointment request form and a short FAQ](docs/screenshot-home.png)

Excerpt of real output from `npm test` and `npm run controls` (build workspace, Node 26.15.0, Next.js 16.5.1):

```
✔ F8: the bookings list needs a login (7.818395ms)
✔ F9: one staff member cannot open another's booking by changing the ID (107.861771ms)
✔ F11: logins stop after five wrong passwords (227.819789ms)
ℹ tests 41
ℹ pass 41
ℹ fail 0

C10 (F8) Show the bookings list without a login ... CAUGHT: caught by "F8: the bookings list needs a login"
19 of 19 planted problems caught.
PASS
```

## What was found and fixed

| # | Finding | Severity | OWASP 2025 | Fix |
|---|---|---|---|---|
| F8 | Patients' booking requests could be read without logging in | Critical | A01 | Staff session required on every staff data route |
| F9 | Staff could open other staff members' records by changing the ID | High | A01 | Records looked up within the person's own requests |
| F3 | DOMPurify 3.1.2, with a published high-severity advisory | High | A03 | Updated to 3.5.1, versions pinned, `npm audit` in CI |
| F4 | A payment API key written into the source code | High | A04 | Key removed; gitleaks scan in every test run |
| F1 | No Content-Security-Policy | Medium | A02 | Strict policy, fresh nonce per page view (`proxy.js`) |
| F2 | Missing security headers; server named its framework | Medium | A02 | Six headers on every response, `X-Powered-By` off |
| F5 | The booking API trusted the browser's form checks | Medium | A05 | Every field checked on the server, size limit, bot trap |
| F6 | No limit on how often the form could be sent | Medium | A06 | 5 requests per minute per visitor |
| F10 | Weak session cookie; logout didn't end the session | Medium | A07 | `__Host-`, HttpOnly, Secure, SameSite=Strict, 1 hour; server-side logout |
| F11 | Unlimited password guesses; login revealed real usernames | Medium | A07 | 5 tries per 15 minutes; one answer for any wrong login |
| F7 | A broken request showed the server's crash details | Low | A10 | Plain message for visitors, details in the server log |
| F12 | Failed logins were not logged | Low | A09 | Login events logged as JSON lines, never the password |
| F13 | CI used movable version tags for GitHub Actions | Low | A08 | Actions pinned to full commit SHAs |

Severity is a practical rating for a small business site, not a formal score. The report has each finding's reproduction steps, business impact and proving tests.

## Run it

Needs Node 22 or later and [gitleaks](https://github.com/gitleaks/gitleaks) (on a Mac: `brew install gitleaks`).

```
npm ci
npm test
```

Expected at the end: tests 41, pass 41, fail 0.

Planted-problem check (rebuilds the site for most steps, so it takes a while):

```
npm run controls
```

Expected last lines: `19 of 19 planted problems caught.` and `PASS`.

Other checks:

```
npm run scan:deps      # npm audit, expected: found 0 vulnerabilities
npm run scan:secrets   # gitleaks, expected: no leaks found
```

## Trying the staff page

Staff login is off unless passwords are set. To try it locally, choose your own passwords (12 characters or more) and start the site with them:

```
npm run build && STAFF_ANA_PASSWORD='your-own-password-1' STAFF_BEN_PASSWORD='your-own-password-2' npm start
```

The variable names are also listed in `.env.example`.

Then open http://localhost:3000/staff and log in as `ana` or `ben`. The tests make new random passwords on every run; no password is stored in this repo.

## What this check is and is not

This is a focused security check of one small site: its headers, dependencies, source code, form, staff login and record access. It is not a penetration test or a formal audit, and passing it does not mean the site cannot be attacked. Hosting, DNS, email and HTTPS certificates were not in scope. A site that handles payments or health records at scale should also get an independent professional review.

Notes:
- Hosting assumption: the form's rate limit and the login attempt limit identify a visitor by the `X-Forwarded-For` header. Vercel sets that header itself. On any other host, the host's own proxy must set it, or a visitor can fake it and get around both limits.
- Bookings, sessions and rate-limit counts are kept in memory, which suits a one-server demo. On Vercel, or any host that runs several copies of the server at once, each copy keeps its own memory: the limits count per copy and a staff session works only on the copy that made it. A real site keeps these in a database and a shared store. On a live demo, leave staff login off.
- The planted key in control C6 is made up at run time and never stored in this repo.
- No booking is sent anywhere: the form is a demo.

## Layout

```
app/                  clinic page, booking form, FAQ, staff page, API routes
lib/                  form checks, rate limit, staff login and sessions, bookings store, security log
proxy.js              Content-Security-Policy with a per-request nonce
next.config.mjs       security headers
test/                 node:test suites (headers, booking API, staff, supply chain)
scripts/controls.mjs  puts each problem back and checks its test fails
docs/                 the full security check report (PDF) and the page screenshot
.gitleaks.toml        secrets-scan settings
```

All rights reserved: see LICENSE.
