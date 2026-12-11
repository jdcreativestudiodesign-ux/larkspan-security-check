// Staff accounts, sessions and the login attempt limit.
//
// Demo only: two staff accounts whose passwords come from environment
// settings (STAFF_ANA_PASSWORD, STAFF_BEN_PASSWORD). No password is stored
// in this repo. With neither set, staff login is switched off.

import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = '__Host-larkspan_session';
const SESSION_TTL_MS = 60 * 60 * 1000; // 1 hour
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_FAILURE_LIMIT = 5;

const ACCOUNTS = [
  { username: 'ana', name: 'Ana', envVar: 'STAFF_ANA_PASSWORD' },
  { username: 'ben', name: 'Ben', envVar: 'STAFF_BEN_PASSWORD' },
];

function hashPassword(password, salt) {
  return scryptSync(password, salt, 32);
}

// Hash each password once at start-up; keep only salt and hash in memory.
// Kept on globalThis because Next.js may bundle this file once per route,
// and every route must see the same accounts, sessions and counts.
const shared = (globalThis.__larkspanStaff ??= { users: null, sessions: new Map(), failures: new Map() });
const users = (shared.users ??= new Map());
if (users.size === 0) for (const a of ACCOUNTS) {
  const password = process.env[a.envVar];
  if (password && password.length >= 12) {
    const salt = randomBytes(16);
    users.set(a.username, { username: a.username, name: a.name, salt, hash: hashPassword(password, salt) });
  }
}
// Used for unknown usernames, so a wrong username takes as long as a wrong password.
const dummy = { salt: randomBytes(16), hash: randomBytes(32) };

export function staffLoginEnabled() {
  return users.size > 0;
}

export function checkPassword(username, password) {
  const user = users.get(String(username));
  const record = user ?? dummy;
  const attempt = hashPassword(String(password), record.salt);
  const match = timingSafeEqual(attempt, record.hash);
  return user && match ? user : null;
}

// ---- Sessions (server-side; the cookie holds only a random token) ----

const sessions = shared.sessions;

export function createSession(user) {
  const token = randomBytes(32).toString('base64url');
  sessions.set(token, { username: user.username, name: user.name, expires: Date.now() + SESSION_TTL_MS });
  return token;
}

export function endSession(token) {
  if (token) sessions.delete(token);
}

function readCookie(request, name) {
  const header = request.headers.get('cookie') ?? '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

export function sessionToken(request) {
  return readCookie(request, SESSION_COOKIE);
}

export function currentStaff(request) {
  const token = sessionToken(request);
  if (!token) return null;
  const s = sessions.get(token);
  if (!s) return null;
  if (s.expires < Date.now()) {
    sessions.delete(token);
    return null;
  }
  return s;
}

// Finding F10: the session cookie can't be read by page scripts, is only
// sent over HTTPS, and isn't sent on cross-site form posts.
export function sessionCookie(token) {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_TTL_MS / 1000}`;
}

export function clearedSessionCookie() {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}

// ---- Login attempt limit (finding F11) ----

const failures = shared.failures;

function failureKey(username, ip) {
  return `${String(username).toLowerCase()}|${ip}`;
}

export function loginBlocked(username, ip, now = Date.now()) {
  const f = failures.get(failureKey(username, ip));
  if (!f || now - f.start >= LOGIN_WINDOW_MS) return null;
  if (f.count >= LOGIN_FAILURE_LIMIT) {
    return { retryAfterSeconds: Math.ceil((f.start + LOGIN_WINDOW_MS - now) / 1000) };
  }
  return null;
}

export function recordLoginFailure(username, ip, now = Date.now()) {
  const key = failureKey(username, ip);
  const f = failures.get(key);
  if (!f || now - f.start >= LOGIN_WINDOW_MS) failures.set(key, { start: now, count: 1 });
  else f.count += 1;
}

export function clearLoginFailures(username, ip) {
  failures.delete(failureKey(username, ip));
}

if (!shared.sweeper) shared.sweeper = setInterval(() => {
  const now = Date.now();
  for (const [token, s] of sessions) if (s.expires < now) sessions.delete(token);
  for (const [key, f] of failures) if (now - f.start >= LOGIN_WINDOW_MS) failures.delete(key);
}, 60 * 1000).unref();
