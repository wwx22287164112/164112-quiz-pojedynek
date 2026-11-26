// GET /api/games/:id/turn: the next question of my turn, without the correct answer (PLAN section 6).
import { notFound, ok, unauthorized } from "@/lib/api/responses";
import { getCurrentPlayer } from "@/lib/auth/current";
import { GAME_NOT_FOUND, withGameErrors } from "@/lib/games/errors";
import { getTurn } from "@/lib/games/turn";
import { parseIdParam } from "@/lib/validation/id";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const player = await getCurrentPlayer();
  if (!player) return unauthorized();
  const id = await parseIdParam(params);
  if (id === null) return notFound(GAME_NOT_FOUND);
  return withGameErrors(async () => ok(await getTurn(player, id)));
}
