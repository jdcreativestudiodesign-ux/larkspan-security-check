import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

// F3: DOMPurify 3.1.2 had published advisories (npm audit: 1 high).
// The published advisories cover versions up to 3.4.18. 3.5.1 was the newest
// version on 2026-12-10, and npm audit reported it clean that day.
// CI also runs `npm audit` on every push, to catch advisories published later.
const MIN_DOMPURIFY = [3, 5, 1];

function parse(v) {
  return v.split('-')[0].split('.').map(Number);
}
function atLeast(v, min) {
  for (let i = 0; i < 3; i++) {
    if (v[i] !== min[i]) return v[i] > min[i];
  }
  return true;
}

test('F3: the installed DOMPurify is at or above the fixed version', () => {
  const installed = JSON.parse(readFileSync('node_modules/dompurify/package.json', 'utf8')).version;
  assert.ok(atLeast(parse(installed), MIN_DOMPURIFY), `DOMPurify ${installed} is below ${MIN_DOMPURIFY.join('.')}`);
});

test('F3: package.json pins exact versions', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  for (const [name, range] of Object.entries(pkg.dependencies)) {
    assert.match(range, /^\d+\.\d+\.\d+$/, `${name} is not pinned: ${range}`);
  }
});

// F4: a secret key was committed in the source. gitleaks scans the
// working folder; it must find nothing.
test('F4: gitleaks finds no secrets in the project', () => {
  const run = spawnSync('gitleaks', ['dir', '.', '--no-banner', '--redact', '--log-level', 'error'], { encoding: 'utf8' });
  if (run.error?.code === 'ENOENT') {
    assert.fail('gitleaks is not installed. On a Mac: brew install gitleaks');
  }
  assert.equal(run.status, 0, `gitleaks found secrets:\n${run.stdout}${run.stderr}`);
});

// F13: CI actions pinned to exact commits, so a moved tag can't change what runs.
test('F13: every GitHub Action in CI is pinned to a full commit SHA', () => {
  const ci = readFileSync('.github/workflows/ci.yml', 'utf8');
  const uses = [...ci.matchAll(/^\s*-?\s*uses:\s*(\S+)/gm)].map((m) => m[1]);
  assert.ok(uses.length > 0, 'no actions found');
  for (const u of uses) assert.match(u, /@[0-9a-f]{40}$/, `${u} is not pinned to a commit`);
});
