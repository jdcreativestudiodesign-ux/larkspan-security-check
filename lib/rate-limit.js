// A small fixed-window rate limit for the booking API (finding F6).
// Kept in memory, which suits one server. A site running on several
// servers would keep the counts in a shared store instead.

const WINDOW_MS = 60 * 1000;
export const LIMIT_PER_WINDOW = 5;

const hits = new Map();

export function clientKey(request) {
  // On Vercel, x-forwarded-for is set by the platform. Elsewhere, set it
  // at your own proxy, or this key can be spoofed.
  const forwarded = request.headers.get('x-forwarded-for') ?? '';
  return forwarded.split(',')[0].trim() || 'unknown';
}

export function checkRateLimit(key, now = Date.now()) {
  const entry = hits.get(key);
  if (!entry || now - entry.start >= WINDOW_MS) {
    hits.set(key, { start: now, count: 1 });
    return { allowed: true };
  }
  entry.count += 1;
  if (entry.count > LIMIT_PER_WINDOW) {
    return { allowed: false, retryAfterSeconds: Math.ceil((entry.start + WINDOW_MS - now) / 1000) };
  }
  return { allowed: true };
}

// Drop old entries so the map can't grow without limit.
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of hits) {
    if (now - entry.start >= WINDOW_MS) hits.delete(key);
  }
}, WINDOW_MS).unref();
