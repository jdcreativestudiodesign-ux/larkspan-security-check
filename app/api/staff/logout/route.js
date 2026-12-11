import { json } from '../../../../lib/http.js';
import { endSession, sessionToken, clearedSessionCookie } from '../../../../lib/staff.js';

export async function POST(request) {
  // Finding F10: logging out ends the session on the server, not just in the browser.
  endSession(sessionToken(request));
  return json({ ok: true }, 200, { 'Set-Cookie': clearedSessionCookie() });
}
