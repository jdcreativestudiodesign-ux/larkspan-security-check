import { json, readJson } from '../../../../lib/http.js';
import { clientKey } from '../../../../lib/rate-limit.js';
import { securityEvent } from '../../../../lib/security-log.js';
import {
  staffLoginEnabled,
  checkPassword,
  createSession,
  sessionCookie,
  loginBlocked,
  recordLoginFailure,
  clearLoginFailures,
} from '../../../../lib/staff.js';

export async function POST(request) {
  const ref = crypto.randomUUID().slice(0, 8);
  try {
    if (!staffLoginEnabled()) return json({ error: 'Staff login is not set up.' }, 503);

    const { body, error } = await readJson(request);
    if (error) return error;

    const username = typeof body?.username === 'string' ? body.username.trim().slice(0, 40) : '';
    const password = typeof body?.password === 'string' ? body.password.slice(0, 200) : '';
    const ip = clientKey(request);

    // Finding F11: stop guessing after a few wrong tries.
    const blocked = loginBlocked(username, ip);
    if (blocked) {
      securityEvent('login_blocked', { username, ip, ref });
      return json({ error: 'Too many attempts. Please try again later.' }, 429, {
        'Retry-After': String(blocked.retryAfterSeconds),
      });
    }

    const user = checkPassword(username, password);
    if (!user) {
      recordLoginFailure(username, ip);
      // Finding F12: failed logins are logged (never the password).
      securityEvent('login_failed', { username, ip, ref });
      // Same answer whether the username or the password was wrong.
      return json({ error: 'Wrong username or password.' }, 401);
    }

    clearLoginFailures(username, ip);
    const token = createSession(user);
    securityEvent('login_ok', { username: user.username, ip, ref });
    return json({ ok: true, name: user.name }, 200, { 'Set-Cookie': sessionCookie(token) });
  } catch (err) {
    console.error(`[staff-login] ref=${ref}`, err);
    return json({ error: 'Something went wrong.', ref }, 500);
  }
}
