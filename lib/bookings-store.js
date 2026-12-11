// Booking requests, kept in memory for the demo (cleared on restart).
// A real site would use a database. Each request is assigned to one staff
// member, and staff can only see their own (findings F8 and F9).

import { randomUUID } from 'node:crypto';

// Shared across route bundles (see lib/staff.js).
const shared = (globalThis.__larkspanBookings ??= { bookings: new Map(), next: 0, seeded: false });
const bookings = shared.bookings;

function add(entry) {
  const id = randomUUID();
  bookings.set(id, { id, createdAt: new Date().toISOString(), ...entry });
  return id;
}

// Made-up demo records.
if (!shared.seeded) {
  shared.seeded = true;
  add({ assignedTo: 'ana', name: 'Demo Patient One', email: 'one@example.com', preferredDate: '2027-01-12', reason: 'Knee pain after running.' });
  add({ assignedTo: 'ana', name: 'Demo Patient Two', email: 'two@example.com', preferredDate: '2027-01-14', reason: 'Stiff neck.' });
  add({ assignedTo: 'ben', name: 'Demo Patient Three', email: 'three@example.com', preferredDate: '2027-01-15', reason: 'Shoulder rehab after surgery.' });
}

const STAFF = ['ana', 'ben'];

export function saveBookingRequest(value) {
  // Share new requests between staff in turn.
  const assignedTo = STAFF[shared.next++ % STAFF.length];
  return add({ assignedTo, ...value });
}

export function bookingsFor(username) {
  return [...bookings.values()].filter((b) => b.assignedTo === username);
}

export function bookingFor(username, id) {
  const b = bookings.get(String(id));
  return b && b.assignedTo === username ? b : null;
}
