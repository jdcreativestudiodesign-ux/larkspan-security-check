import { json } from '../../../../lib/http.js';
import { currentStaff } from '../../../../lib/staff.js';
import { bookingsFor } from '../../../../lib/bookings-store.js';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  // Finding F8: booking requests hold personal details, so a login is required.
  const staff = currentStaff(request);
  if (!staff) return json({ error: 'Please log in.' }, 401);

  // Finding F9: each staff member sees only the requests assigned to them.
  return json({ name: staff.name, bookings: bookingsFor(staff.username) }, 200);
}
