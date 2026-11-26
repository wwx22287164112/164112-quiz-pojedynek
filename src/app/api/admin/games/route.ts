// GET /api/admin/games?status=&page=: all games, newest first, paged (PLAN section 7).
import { ok, unauthorized, validationError } from "@/lib/api/responses";
import { isAdmin } from "@/lib/auth/current";
import { NO_ADMIN_SESSION } from "@/lib/auth/session";
import { listAdminGames } from "@/lib/games/admin";
import { parseAdminGamesQuery } from "@/lib/validation/admin-games";

export async function GET(request: Request) {
  if (!(await isAdmin())) return unauthorized(NO_ADMIN_SESSION);

  const parsed = parseAdminGamesQuery(new URL(request.url));
  if (!parsed.success) return validationError(parsed.error);
  return ok(await listAdminGames(parsed.data));
}
