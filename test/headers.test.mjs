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

function directives(csp) {
  const map = new Map();
  for (const part of csp.split(';')) {
    const [name, ...values] = part.trim().split(/\s+/);
    if (name) map.set(name, values);
  }
  return map;
}

test('F1: home page sends a strict Content-Security-Policy', async () => {
  const res = await fetch(server.base + '/');
  const csp = res.headers.get('content-security-policy');
  assert.ok(csp, 'Content-Security-Policy header is missing');
  const d = directives(csp);
  assert.deepEqual(d.get('default-src'), ["'self'"]);
  assert.deepEqual(d.get('object-src'), ["'none'"]);
  assert.deepEqual(d.get('frame-ancestors'), ["'none'"]);
  assert.deepEqual(d.get('base-uri'), ["'self'"]);
  assert.deepEqual(d.get('form-action'), ["'self'"]);
  const scripts = d.get('script-src') ?? [];
  assert.ok(scripts.some((v) => /^'nonce-[A-Za-z0-9+/=]{16,}'$/.test(v)), 'script-src has no nonce');
  assert.ok(!csp.includes("'unsafe-inline'"), "CSP allows 'unsafe-inline'");
  assert.ok(!csp.includes("'unsafe-eval'"), "CSP allows 'unsafe-eval' in production");
});

test('F1: every script tag carries the nonce from the header', async () => {
  const res = await fetch(server.base + '/');
  const csp = res.headers.get('content-security-policy') ?? '';
  const nonce = /'nonce-([^']+)'/.exec(csp)?.[1];
  assert.ok(nonce, 'no nonce in CSP');
  const html = await res.text();
  const scripts = html.match(/<script\b[^>]*>/g) ?? [];
  assert.ok(scripts.length > 0, 'page has no script tags to check');
  for (const tag of scripts) {
    assert.ok(tag.includes(`nonce="${nonce}"`), `script without the nonce: ${tag.slice(0, 80)}`);
  }
});

test('F1: the nonce is different on every page view', async () => {
  const get = async () => /'nonce-([^']+)'/.exec((await fetch(server.base + '/')).headers.get('content-security-policy') ?? '')?.[1];
  const a = await get();
  const b = await get();
  assert.ok(a && b, 'nonce missing');
  assert.notEqual(a, b);
});

const expected = {
  'strict-transport-security': 'max-age=63072000; includeSubDomains',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'cross-origin-opener-policy': 'same-origin',
};

for (const path of ['/', '/api/booking', '/no-such-page']) {
  test(`F2: security headers are sent on ${path}`, async () => {
    const res = await fetch(server.base + path);
    for (const [name, value] of Object.entries(expected)) {
      assert.equal(res.headers.get(name), value, `${name} on ${path}`);
    }
  });
}

test('demo: the booking form shows the demo-only notice', async () => {
  const html = await (await fetch(server.base + '/')).text();
  assert.match(html, /Demo only: please don(?:'|&#x27;|&#39;)t enter real personal details\./);
});

test('F2: the server does not advertise its framework', async () => {
  const res = await fetch(server.base + '/');
  assert.equal(res.headers.get('x-powered-by'), null);
});
