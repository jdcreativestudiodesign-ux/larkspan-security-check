import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { startServer } from './server.mjs';

// Fresh random passwords for each run, passed to the server as settings.
// No password is stored in this repo.
const pw = { ana: randomBytes(18).toString('base64url'), ben: randomBytes(18).toString('base64url') };

let server;
let starting;
before(() => {
  starting = startServer({ STAFF_ANA_PASSWORD: pw.ana, STAFF_BEN_PASSWORD: pw.ben }).then((s) => (server = s));
  return starting;
});
after(async () => {
  await starting;
  await server?.stop();
});

let visitor = 0;
const nextVisitor = () => `198.51.100.${++visitor}`;

function login(username, password, ip = nextVisitor()) {
  return fetch(server.base + '/api/staff/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify({ username, password }),
  });
}

async function sessionFor(username) {
  const res = await login(username, pw[username]);
  assert.equal(res.status, 200, `login as ${username}`);
  const cookie = res.headers.get('set-cookie') ?? '';
  return cookie.split(';')[0];
}

function get(path, cookie) {
  return fetch(server.base + path, { headers: cookie ? { cookie } : {} });
}

test('staff: the right password logs in and shows that person\'s requests', async () => {
  const cookie = await sessionFor('ana');
  const res = await get('/api/staff/bookings', cookie);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.name, 'Ana');
  assert.ok(data.bookings.length >= 1);
});

test('F8: the bookings list needs a login', async () => {
  const res = await get('/api/staff/bookings');
  assert.equal(res.status, 401);
  const text = await res.text();
  assert.doesNotMatch(text, /@example\.com/);
});

test('F8: a single booking needs a login', async () => {
  const cookie = await sessionFor('ana');
  const { bookings } = await (await get('/api/staff/bookings', cookie)).json();
  const res = await get(`/api/staff/bookings/${bookings[0].id}`);
  assert.equal(res.status, 401);
});

test('F8: a made-up session cookie is refused', async () => {
  const res = await get('/api/staff/bookings', `__Host-larkspan_session=${randomBytes(32).toString('base64url')}`);
  assert.equal(res.status, 401);
});

test("F9: one staff member cannot open another's booking by changing the ID", async () => {
  const ana = await sessionFor('ana');
  const ben = await sessionFor('ben');
  const benList = (await (await get('/api/staff/bookings', ben)).json()).bookings;
  assert.ok(benList.length >= 1, 'Ben has a booking to test with');
  const res = await get(`/api/staff/bookings/${benList[0].id}`, ana);
  assert.equal(res.status, 404);
  const own = await get(`/api/staff/bookings/${benList[0].id}`, ben);
  assert.equal(own.status, 200);
});

test("F9: the list shows only the logged-in person's requests", async () => {
  const ana = await sessionFor('ana');
  const ben = await sessionFor('ben');
  const anaIds = new Set((await (await get('/api/staff/bookings', ana)).json()).bookings.map((b) => b.id));
  const benIds = (await (await get('/api/staff/bookings', ben)).json()).bookings.map((b) => b.id);
  for (const id of benIds) assert.ok(!anaIds.has(id), `Ana can see Ben's booking ${id}`);
});

test('F10: the session cookie is HttpOnly, Secure, SameSite=Strict and short-lived', async () => {
  const res = await login('ana', pw.ana);
  const cookie = res.headers.get('set-cookie') ?? '';
  assert.match(cookie, /^__Host-larkspan_session=[A-Za-z0-9_-]{40,};/);
  assert.match(cookie, /;\s*HttpOnly/i);
  assert.match(cookie, /;\s*Secure/i);
  assert.match(cookie, /;\s*SameSite=Strict/i);
  assert.match(cookie, /;\s*Path=\//i);
  const maxAge = Number(/Max-Age=(\d+)/i.exec(cookie)?.[1]);
  assert.ok(maxAge > 0 && maxAge <= 8 * 3600, `Max-Age ${maxAge}`);
});

test('F10: logging out ends the session on the server', async () => {
  const cookie = await sessionFor('ana');
  assert.equal((await get('/api/staff/bookings', cookie)).status, 200);
  await fetch(server.base + '/api/staff/logout', { method: 'POST', headers: { cookie } });
  assert.equal((await get('/api/staff/bookings', cookie)).status, 401);
});

test('F11: wrong username and wrong password get the same answer', async () => {
  const a = await login('ana', 'wrong-password-123');
  const b = await login('nobody', 'wrong-password-123');
  assert.equal(a.status, 401);
  assert.equal(b.status, 401);
  assert.deepEqual(await a.json(), await b.json());
});

test('F11: logins stop after five wrong passwords', async () => {
  const ip = nextVisitor();
  for (let i = 1; i <= 5; i++) {
    assert.equal((await login('ben', `wrong-${i}-password`, ip)).status, 401, `try ${i}`);
  }
  const blocked = await login('ben', pw.ben, ip);
  assert.equal(blocked.status, 429, 'even the right password is refused while blocked');
  assert.ok(Number(blocked.headers.get('retry-after')) > 0);
});

test('F12: failed and blocked logins are logged, without the password', async () => {
  const ip = nextVisitor();
  const secretTry = `not-the-password-${randomBytes(6).toString('hex')}`;
  for (let i = 0; i < 6; i++) await login('ana', secretTry, ip);
  await new Promise((r) => setTimeout(r, 200));
  const lines = server
    .log()
    .split('\n')
    .filter((l) => l.includes('"event":"security"'))
    .map((l) => JSON.parse(l.slice(l.indexOf('{'))));
  assert.ok(lines.some((e) => e.type === 'login_failed' && e.username === 'ana' && e.ip === ip), 'no login_failed event');
  assert.ok(lines.some((e) => e.type === 'login_blocked' && e.ip === ip), 'no login_blocked event');
  assert.ok(!server.log().includes(secretTry), 'a password attempt was written to the log');
});

test('staff: the session check answers without an error status', async () => {
  const out = await get('/api/staff/session');
  assert.equal(out.status, 200);
  assert.deepEqual(await out.json(), { loggedIn: false });
  const cookie = await sessionFor('ben');
  const inside = await (await get('/api/staff/session', cookie)).json();
  assert.deepEqual(inside, { loggedIn: true, name: 'Ben' });
});
