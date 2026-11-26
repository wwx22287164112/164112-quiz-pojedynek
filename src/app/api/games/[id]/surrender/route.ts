// POST /api/games/:id/surrender: a participant gives up, the opponent wins (PLAN section 6).
import { notFound, ok, unauthorized } from "@/lib/api/responses";
import { getCurrentPlayer } from "@/lib/auth/current";
import { GAME_NOT_FOUND, withGameErrors } from "@/lib/games/errors";
import { surrenderGame } from "@/lib/games/service";
import { parseIdParam } from "@/lib/validation/id";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const player = await getCurrentPlayer();
  if (!player) return unauthorized();
  const id = await parseIdParam(params);
  if (id === null) return notFound(GAME_NOT_FOUND);
  return withGameErrors(async () => ok(await surrenderGame(player, id)));
}
