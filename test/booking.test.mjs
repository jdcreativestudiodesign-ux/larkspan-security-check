import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from './server.mjs';

// The 'after' hook waits for the server start, because Node can run it
// early when a name filter matches no test in this file.
let server;
let starting;
before(() => {
  starting = startServer().then((s) => (server = s));
  return starting;
});
after(async () => {
  await starting;
  await server?.stop();
});

// Each test posts from its own made-up address, so the rate limit
// from one test can't affect another.
let visitor = 0;
const nextVisitor = () => `203.0.113.${++visitor}`;

function inDays(n) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const good = () => ({
  name: 'Mara Lindqvist',
  email: 'mara@example.com',
  phone: '+1 555 0100',
  preferredDate: inDays(3),
  reason: 'Sore lower back after gardening.',
  consent: true,
  website: '',
});

function post(body, { ip = nextVisitor(), type = 'application/json', raw } = {}) {
  return fetch(server.base + '/api/booking', {
    method: 'POST',
    headers: { 'content-type': type, 'x-forwarded-for': ip },
    body: raw ?? JSON.stringify(body),
  });
}

test('booking: a valid request is accepted', async () => {
  const res = await post(good());
  assert.equal(res.status, 202);
  assert.equal((await res.json()).ok, true);
});

const bad = {
  'missing name': { name: '' },
  'bad email': { email: 'not-an-email' },
  'script in name': { name: '<script>alert(1)</script>' },
  'html in reason': { reason: 'hi <img src=x onerror=alert(1)>' },
  'reason over 500 characters': { reason: 'a'.repeat(501) },
  'date in the past': { preferredDate: inDays(-1) },
  'date too far ahead': { preferredDate: inDays(120) },
  'no consent': { consent: false },
  'honeypot filled': { website: 'http://spam.example' },
  'unexpected field': { isAdmin: true },
};

for (const [label, change] of Object.entries(bad)) {
  test(`F5: the server refuses a request with ${label}`, async () => {
    const res = await post({ ...good(), ...change });
    assert.equal(res.status, 400);
    const data = await res.json();
    assert.notEqual(data.ok, true);
  });
}

test('F5: the server refuses a body that is not a form object', async () => {
  for (const body of [null, [], 'text', 42]) {
    const res = await post(body);
    assert.equal(res.status, 400, `body ${JSON.stringify(body)}`);
  }
});

test('F5: the server refuses a body that is too large', async () => {
  const res = await post({ ...good(), reason: 'x'.repeat(5000) });
  assert.equal(res.status, 413);
});

test('F5: the server refuses a body that is not JSON', async () => {
  const res = await post(null, { type: 'text/plain', raw: 'name=Mara' });
  assert.equal(res.status, 415);
});

test('F6: the sixth request in a minute from one visitor is refused', async () => {
  const ip = nextVisitor();
  for (let i = 1; i <= 5; i++) {
    const res = await post(good(), { ip });
    assert.equal(res.status, 202, `request ${i}`);
  }
  const res = await post(good(), { ip });
  assert.equal(res.status, 429);
  const wait = Number(res.headers.get('retry-after'));
  assert.ok(wait >= 1 && wait <= 60, `Retry-After was ${res.headers.get('retry-after')}`);
});

test('F6: one busy visitor does not block another', async () => {
  const busy = nextVisitor();
  for (let i = 0; i < 6; i++) await post(good(), { ip: busy });
  const res = await post(good());
  assert.equal(res.status, 202);
});

test('F7: broken JSON gets a plain answer with no internal detail', async () => {
  const res = await post(null, { raw: '{"name": "Mara", ' });
  assert.equal(res.status, 400);
  const text = await res.text();
  assert.doesNotMatch(text, /\bat\s+\S+\s*\(|node_modules|\.js:\d+|SyntaxError|stack/i);
});
