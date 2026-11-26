// POST /api/admin/games/:id/cancel: the admin cancels a waiting or running game (PLAN section 6).
import { notFound, ok, unauthorized } from "@/lib/api/responses";
import { isAdmin } from "@/lib/auth/current";
import { NO_ADMIN_SESSION } from "@/lib/auth/session";
import { cancelGameAsAdmin } from "@/lib/games/admin";
import { GAME_NOT_FOUND, withGameErrors } from "@/lib/games/errors";
import { parseIdParam } from "@/lib/validation/id";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return unauthorized(NO_ADMIN_SESSION);
  const id = await parseIdParam(params);
  if (id === null) return notFound(GAME_NOT_FOUND);
  return withGameErrors(async () => ok(await cancelGameAsAdmin(id)));
}
