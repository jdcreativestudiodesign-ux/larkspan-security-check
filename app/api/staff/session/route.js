import { json } from '../../../../lib/http.js';
import { currentStaff } from '../../../../lib/staff.js';

export const dynamic = 'force-dynamic';

// Tells the staff page whether someone is logged in, without an error
// status when they are not.
export async function GET(request) {
  const staff = currentStaff(request);
  return json(staff ? { loggedIn: true, name: staff.name } : { loggedIn: false }, 200);
}
