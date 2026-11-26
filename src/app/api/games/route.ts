// GET /api/games: my games; POST /api/games: new game { mode, categoryId | null } (PLAN section 7).
import { created, ok, readJson, unauthorized, validationError } from "@/lib/api/responses";
import { getCurrentPlayer } from "@/lib/auth/current";
import { withGameErrors } from "@/lib/games/errors";
import { createGame, listMyGames } from "@/lib/games/service";
import { createGameSchema } from "@/lib/validation/game";

export async function GET() {
  const player = await getCurrentPlayer();
  if (!player) return unauthorized();
  return ok(await listMyGames(player));
}

export async function POST(request: Request) {
  const player = await getCurrentPlayer();
  if (!player) return unauthorized();
  const parsed = createGameSchema.safeParse(await readJson(request));
  if (!parsed.success) return validationError(parsed.error);
  return withGameErrors(async () => created(await createGame(player, parsed.data)));
}
