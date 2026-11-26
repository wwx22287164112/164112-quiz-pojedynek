// GET /api/games/:id: game details for a participant (PLAN section 7).
import { notFound, ok, unauthorized } from "@/lib/api/responses";
import { getCurrentPlayer } from "@/lib/auth/current";
import { GAME_NOT_FOUND, withGameErrors } from "@/lib/games/errors";
import { getGame } from "@/lib/games/service";
import { parseIdParam } from "@/lib/validation/id";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const player = await getCurrentPlayer();
  if (!player) return unauthorized();
  const id = await parseIdParam(params);
  if (id === null) return notFound(GAME_NOT_FOUND);
  return withGameErrors(async () => ok(await getGame(player, id)));
}
