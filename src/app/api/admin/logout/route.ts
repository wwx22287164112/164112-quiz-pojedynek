// POST /api/admin/logout -> removes the admin cookie.
import { ok, unauthorized } from "@/lib/api/responses";
import { isAdmin } from "@/lib/auth/current";
import { ADMIN_COOKIE, NO_ADMIN_SESSION } from "@/lib/auth/session";

export async function POST() {
  if (!(await isAdmin())) return unauthorized(NO_ADMIN_SESSION);

  const response = ok({ admin: false });
  response.cookies.delete({ name: ADMIN_COOKIE, path: "/" });
  return response;
}
