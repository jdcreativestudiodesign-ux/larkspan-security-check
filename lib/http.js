export function json(body, status, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extraHeaders },
  });
}

export const MAX_BODY_BYTES = 4096;

// Reads a small JSON body. Returns { body } or { error: Response }.
export async function readJson(request) {
  if (!(request.headers.get('content-type') ?? '').startsWith('application/json')) {
    return { error: json({ error: 'Please send the form as JSON.' }, 415) };
  }
  const text = await request.text();
  if (Buffer.byteLength(text, 'utf8') > MAX_BODY_BYTES) {
    return { error: json({ error: 'The form is too large.' }, 413) };
  }
  try {
    return { body: JSON.parse(text) };
  } catch {
    return { error: json({ error: 'The form could not be read.' }, 400) };
  }
}
