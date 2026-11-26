// POST /api/games/join: join a waiting game by its code { code } (PLAN sections 6, 7).
import { ok, readJson, unauthorized, validationError } from "@/lib/api/responses";
import { getCurrentPlayer } from "@/lib/auth/current";
import { withGameErrors } from "@/lib/games/errors";
import { joinGame } from "@/lib/games/service";
import { joinGameSchema } from "@/lib/validation/game";

export async function POST(request: Request) {
  const player = await getCurrentPlayer();
  if (!player) return unauthorized();
  const parsed = joinGameSchema.safeParse(await readJson(request));
  if (!parsed.success) return validationError(parsed.error);
  return withGameErrors(async () => ok(await joinGame(player, parsed.data.code)));
}
