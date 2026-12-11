// Server-side checks for the booking-request form (finding F5).
// The browser form has its own checks, but anyone can post to the API
// directly, so the server checks everything again.

const EMAIL = /^[^\s@<>]{1,64}@[^\s@<>]{1,190}\.[A-Za-z]{2,24}$/;
const PHONE = /^[+0-9 ()-]{7,20}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

function isPlainText(value) {
  // No angle brackets and no control characters (newlines allowed).
  return !/[<>\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value);
}

export function validateBooking(input, now = new Date()) {
  const errors = {};
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, errors: { form: 'Please fill in the form.' } };
  }

  const allowed = new Set(['name', 'email', 'phone', 'preferredDate', 'reason', 'consent', 'website']);
  for (const key of Object.keys(input)) {
    if (!allowed.has(key)) errors.form = 'Unexpected field.';
  }

  const text = (v) => (typeof v === 'string' ? v.trim() : '');
  const name = text(input.name);
  const email = text(input.email);
  const phone = text(input.phone);
  const preferredDate = text(input.preferredDate);
  const reason = text(input.reason);

  if (name.length < 2 || name.length > 80 || !isPlainText(name)) {
    errors.name = 'Please enter your name (2 to 80 characters).';
  }
  if (!EMAIL.test(email)) errors.email = 'Please enter a valid email address.';
  if (phone && !PHONE.test(phone)) errors.phone = 'Please enter a valid phone number.';

  if (!DATE.test(preferredDate)) {
    errors.preferredDate = 'Please choose a date.';
  } else {
    const day = Date.parse(`${preferredDate}T00:00:00Z`);
    const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    if (Number.isNaN(day) || day < today || day > today + 90 * DAY_MS) {
      errors.preferredDate = 'Please choose a date within the next 90 days.';
    }
  }

  if (reason.length > 500 || !isPlainText(reason)) {
    errors.reason = 'Please keep this to 500 characters of plain text.';
  }
  if (input.consent !== true) errors.consent = 'Please agree to be contacted.';

  // Honeypot: a hidden field people never fill in, but simple bots do.
  if (text(input.website) !== '') errors.form = 'Request not accepted.';

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { name, email, phone, preferredDate, reason } };
}
