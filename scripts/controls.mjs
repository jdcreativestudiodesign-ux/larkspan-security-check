// Planted-bug controls: for each fix, put the original problem back,
// run the tests, and check that the named test now FAILS. Then restore
// the fix. A control "passes" only when its test catches the problem.
//
// Run: npm run controls   (takes a few minutes: most controls rebuild the site)

import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, renameSync, rmSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function edit(file, find, replace) {
  return { file, find, replace };
}

function fakeStripeStyleKey() {
  // Built at run time so no key-shaped text is ever stored in this repo.
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = randomBytes(24);
  return ['sk', 'live', Array.from(bytes, (b) => chars[b % chars.length]).join('')].join('_');
}

const controls = [
  {
    id: 'C1',
    finding: 'F1',
    what: 'Remove the Content-Security-Policy (no proxy.js)',
    rename: ['proxy.js', 'proxy.js.off'],
    build: true,
    expectFail: 'F1: home page sends a strict Content-Security-Policy',
  },
  {
    id: 'C2',
    finding: 'F1',
    what: "Weaken the CSP with 'unsafe-inline'",
    edits: [edit('proxy.js', "script-src 'self' 'nonce-${nonce}'", "script-src 'self' 'unsafe-inline' 'nonce-${nonce}'")],
    build: true,
    expectFail: 'F1: home page sends a strict Content-Security-Policy',
  },
  {
    id: 'C3',
    finding: 'F2',
    what: 'Remove the security headers',
    edits: [edit('next.config.mjs', 'return [{ source: \'/:path*\', headers: securityHeaders }];', 'return [];')],
    build: true,
    expectFail: 'F2: security headers are sent on /',
  },
  {
    id: 'C4',
    finding: 'F2',
    what: 'Advertise the framework again (X-Powered-By)',
    edits: [edit('next.config.mjs', 'poweredByHeader: false,', 'poweredByHeader: true,')],
    build: true,
    expectFail: 'F2: the server does not advertise its framework',
  },
  {
    id: 'C5',
    finding: 'F3',
    what: 'Go back to DOMPurify 3.1.2',
    install: 'dompurify@3.1.2',
    build: false,
    expectFail: 'F3: the installed DOMPurify is at or above the fixed version',
    alsoExpectAuditFail: true,
  },
  {
    id: 'C6',
    finding: 'F4',
    what: 'Commit a payment key in the source (fake key made at run time)',
    create: ['lib/config.js', () => `export const PAYMENTS_KEY = '${fakeStripeStyleKey()}';\n`],
    build: false,
    expectFail: 'F4: gitleaks finds no secrets in the project',
  },
  {
    id: 'C7',
    finding: 'F5',
    what: 'Trust the browser: skip server-side checks',
    edits: [
      edit(
        'app/api/booking/route.js',
        "if (!result.ok) return json({ error: 'Please check the form.', fields: result.errors }, 400);",
        '// (checks removed)',
      ),
    ],
    build: true,
    expectFail: 'F5: the server refuses a request with script in name',
  },
  {
    id: 'C8',
    finding: 'F6',
    what: 'Remove the rate limit',
    edits: [edit('app/api/booking/route.js', 'if (!limit.allowed) {', 'if (false && !limit.allowed) {')],
    build: true,
    expectFail: 'F6: the sixth request in a minute from one visitor is refused',
  },
  {
    id: 'C9',
    finding: 'F7',
    what: 'Send the crash detail to the visitor',
    edits: [
      edit(
        'app/api/booking/route.js',
        "    let body;\n    try {\n      body = JSON.parse(text);\n    } catch {\n      return json({ error: 'The form could not be read.' }, 400);\n    }",
        '    const body = JSON.parse(text);',
      ),
      edit(
        'app/api/booking/route.js',
        "return json({ error: 'Something went wrong. Please call the clinic.', ref }, 500);",
        'return json({ error: String(error), stack: error.stack }, 400);',
      ),
    ],
    build: true,
    expectFail: 'F7: broken JSON gets a plain answer with no internal detail',
  },
  {
    id: 'C10',
    finding: 'F8',
    what: 'Show the bookings list without a login',
    edits: [
      edit(
        'app/api/staff/bookings/route.js',
        "  const staff = currentStaff(request);\n  if (!staff) return json({ error: 'Please log in.' }, 401);",
        "  const staff = currentStaff(request) ?? { name: 'Guest', username: 'ana' };",
      ),
    ],
    build: true,
    expectFail: 'F8: the bookings list needs a login',
  },
  {
    id: 'C11',
    finding: 'F9',
    what: 'Open any booking by ID, whoever it belongs to',
    edits: [edit('lib/bookings-store.js', 'return b && b.assignedTo === username ? b : null;', 'return b ?? null;')],
    build: true,
    expectFail: "F9: one staff member cannot open another's booking by changing the ID",
  },
  {
    id: 'C12',
    finding: 'F9',
    what: "List everyone's bookings for every staff member",
    edits: [edit('lib/bookings-store.js', '.filter((b) => b.assignedTo === username)', '.filter(() => true)')],
    build: true,
    expectFail: "F9: the list shows only the logged-in person's requests",
  },
  {
    id: 'C13',
    finding: 'F10',
    what: 'Drop the safety settings from the session cookie',
    edits: [
      edit(
        'lib/staff.js',
        'return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_TTL_MS / 1000}`;',
        'return `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${SESSION_TTL_MS / 1000}`;',
      ),
    ],
    build: true,
    expectFail: 'F10: the session cookie is HttpOnly, Secure, SameSite=Strict and short-lived',
  },
  {
    id: 'C14',
    finding: 'F10',
    what: 'Log out in the browser only (session stays valid on the server)',
    edits: [edit('lib/staff.js', '  if (token) sessions.delete(token);', '  // (server-side logout removed)')],
    build: true,
    expectFail: 'F10: logging out ends the session on the server',
  },
  {
    id: 'C15',
    finding: 'F11',
    what: 'Remove the login attempt limit',
    edits: [edit('app/api/staff/login/route.js', '    if (blocked) {', '    if (false && blocked) {')],
    build: true,
    expectFail: 'F11: logins stop after five wrong passwords',
  },
  {
    id: 'C16',
    finding: 'F11',
    what: 'Say whether the username exists',
    edits: [
      edit(
        'app/api/staff/login/route.js',
        "return json({ error: 'Wrong username or password.' }, 401);",
        "return json({ error: ['ana', 'ben'].includes(username) ? 'Wrong password.' : 'No such user.' }, 401);",
      ),
    ],
    build: true,
    expectFail: 'F11: wrong username and wrong password get the same answer',
  },
  {
    id: 'C17',
    finding: 'F12',
    what: 'Stop logging failed logins',
    edits: [edit('app/api/staff/login/route.js', "      securityEvent('login_failed', { username, ip, ref });", '      // (logging removed)')],
    build: true,
    expectFail: 'F12: failed and blocked logins are logged, without the password',
  },
  {
    id: 'C18',
    finding: 'F13',
    what: 'Use a movable version tag for a GitHub Action',
    edits: [
      edit(
        '.github/workflows/ci.yml',
        'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1',
        'actions/checkout@v7',
      ),
    ],
    build: false,
    expectFail: 'F13: every GitHub Action in CI is pinned to a full commit SHA',
  },
  {
    id: 'C19',
    finding: 'demo',
    what: 'Remove the demo-only notice from the booking form',
    edits: [edit('app/page.jsx', '          <p className="demo-note">Demo only: please don\'t enter real personal details.</p>\n', '')],
    build: true,
    expectFail: 'demo: the booking form shows the demo-only notice',
  },
];

function run(cmd, args) {
  // A 5-minute cap, so a stuck step stops the run instead of hanging it.
  return spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 5 * 60 * 1000 });
}

function build() {
  const r = run(npm, ['run', 'build']);
  if (r.status !== 0) throw new Error(`build failed:\n${r.stdout}\n${r.stderr}`);
}

function runTests(namePattern) {
  const args = ['--test', '--test-reporter=tap'];
  if (namePattern) args.push(`--test-name-pattern=${namePattern.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}`);
  args.push(...['test/booking.test.mjs', 'test/headers.test.mjs', 'test/staff.test.mjs', 'test/supply-chain.test.mjs']);
  return run(process.execPath, args);
}

function failedNames(tap) {
  return tap
    .split('\n')
    .filter((l) => /^\s*not ok \d+ - /.test(l))
    .map((l) => l.replace(/^\s*not ok \d+ - /, '').trim());
}

const saved = new Map();
function backup(file) {
  if (!saved.has(file)) saved.set(file, existsSync(file) ? readFileSync(file) : null);
}
function restoreAll() {
  for (const [file, content] of saved) {
    if (content === null) rmSync(file, { force: true });
    else writeFileSync(file, content);
  }
  saved.clear();
}

function apply(c) {
  for (const e of c.edits ?? []) {
    backup(e.file);
    const src = readFileSync(e.file, 'utf8');
    const count = src.split(e.find).length - 1;
    if (count !== 1) throw new Error(`${c.id}: expected the text once in ${e.file}, found it ${count} times`);
    writeFileSync(e.file, src.replace(e.find, e.replace));
  }
  if (c.rename) {
    const [from, to] = c.rename;
    renameSync(from, to);
  }
  if (c.create) {
    const [file, make] = c.create;
    backup(file);
    writeFileSync(file, make());
  }
  if (c.install) {
    backup('package.json');
    backup('package-lock.json');
    const r = run(npm, ['install', '--save-exact', '--no-audit', '--no-fund', c.install]);
    if (r.status !== 0) throw new Error(`${c.id}: install failed\n${r.stderr}`);
  }
}

function undo(c) {
  if (c.rename) {
    const [from, to] = c.rename;
    if (existsSync(to)) renameSync(to, from);
  }
  restoreAll();
  if (c.install) {
    const r = run(npm, ['ci', '--no-audit', '--no-fund']);
    if (r.status !== 0) throw new Error(`${c.id}: npm ci failed while restoring\n${r.stderr}`);
  }
}

// If the run is stopped part-way, put the fixes back before exiting.
let current = null;
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    if (current) undo(current);
    process.exit(1);
  });
}

// Baseline: the fixed site must pass every test first.
console.log('Baseline: build and run every test on the fixed site...');
build();
const baseline = runTests();
const baseFails = failedNames(baseline.stdout);
if (baseline.status !== 0 || baseFails.length > 0) {
  console.error('STOP: baseline has failing tests:\n' + baseFails.join('\n') + '\n' + baseline.stderr);
  process.exit(1);
}
console.log('Baseline: all tests pass.\n');

let caught = 0;
const results = [];
for (const c of controls) {
  process.stdout.write(`${c.id} (${c.finding}) ${c.what} ... `);
  let ok = false;
  let note = '';
  try {
    current = c;
    apply(c);
    if (c.build) build();
    const r = runTests(c.expectFail);
    const fails = failedNames(r.stdout);
    ok = r.status !== 0 && fails.includes(c.expectFail);
    note = ok ? `caught by "${c.expectFail}"` : `NOT caught (failing: ${fails.join('; ') || 'none'})`;
    if (ok && c.alsoExpectAuditFail) {
      const audit = run(npm, ['audit', '--omit=dev']);
      if (audit.status === 0) {
        ok = false;
        note += '; npm audit did NOT flag it';
      } else {
        note += '; npm audit also flags it';
      }
    }
  } catch (err) {
    note = `ERROR ${err.message}`;
  } finally {
    undo(c);
    current = null;
  }
  if (ok) caught++;
  results.push({ id: c.id, ok });
  console.log(ok ? `CAUGHT: ${note}` : `MISSED: ${note}`);
}

// Rebuild the fixed site so the folder is left as it was.
build();
console.log(`\n${caught} of ${controls.length} planted problems caught.`);
if (caught === controls.length) {
  console.log('PASS');
} else {
  console.log('STOP: some planted problems were not caught');
  process.exit(1);
}
