import { validateBooking } from '../../../lib/validate.js';
import { checkRateLimit, clientKey } from '../../../lib/rate-limit.js';
import { saveBookingRequest } from '../../../lib/bookings-store.js';

const MAX_BODY_BYTES = 4096;

function json(body, status, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extraHeaders },
  });
}

export async function POST(request) {
  const ref = crypto.randomUUID().slice(0, 8);
  try {
    // Finding F6: limit how often one visitor can post.
    const limit = checkRateLimit(clientKey(request));
    if (!limit.allowed) {
      return json({ error: 'Too many requests. Please try again shortly.' }, 429, {
        'Retry-After': String(limit.retryAfterSeconds),
      });
    }

    if (!(request.headers.get('content-type') ?? '').startsWith('application/json')) {
      return json({ error: 'Please send the form as JSON.' }, 415);
    }

    const text = await request.text();
    if (Buffer.byteLength(text, 'utf8') > MAX_BODY_BYTES) {
      return json({ error: 'The form is too large.' }, 413);
    }

    // Finding F7: bad JSON gets a plain answer, not a crash report.
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      return json({ error: 'The form could not be read.' }, 400);
    }

    // Finding F5: check everything on the server.
    const result = validateBooking(body);
    if (!result.ok) return json({ error: 'Please check the form.', fields: result.errors }, 400);

    // Demo: kept in memory for the staff page. A real site would save to its booking system.
    saveBookingRequest(result.value);
    return json({ ok: true, message: 'Thanks. The clinic will contact you to confirm a time.' }, 202);
  } catch (error) {
    // Finding F7: log the detail on the server, show the visitor a reference only.
    console.error(`[booking] ref=${ref}`, error);
    return json({ error: 'Something went wrong. Please call the clinic.', ref }, 500);
  }
}
