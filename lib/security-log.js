// Security events go to the server log as one JSON line each (finding F12),
// so a host's log search or alerting can pick them up. Passwords and form
// contents are never logged.
export function securityEvent(type, details = {}) {
  const line = { event: 'security', type, time: new Date().toISOString(), ...details };
  console.warn(JSON.stringify(line));
}
