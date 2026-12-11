import { json } from '../../../../../lib/http.js';
import { currentStaff } from '../../../../../lib/staff.js';
import { bookingFor } from '../../../../../lib/bookings-store.js';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  const staff = currentStaff(request);
  if (!staff) return json({ error: 'Please log in.' }, 401);

  const { id } = await params;
  // Finding F9: look the record up within this staff member's own requests,
  // so changing the ID in the address can't open someone else's. A record
  // that exists but isn't theirs gets the same "not found" answer.
  const booking = bookingFor(staff.username, id);
  if (!booking) return json({ error: 'Not found.' }, 404);
  return json({ booking }, 200);
}
