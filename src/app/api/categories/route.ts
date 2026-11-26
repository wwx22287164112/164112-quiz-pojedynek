// GET /api/categories: active categories with their number of active questions, for "Nowa gra" (PLAN section 7).
import { ok, unauthorized } from "@/lib/api/responses";
import { getCurrentPlayer } from "@/lib/auth/current";
import { listCategoriesForNewGame } from "@/lib/games/questions";

export async function GET() {
  const player = await getCurrentPlayer();
  if (!player) return unauthorized();
  return ok(await listCategoriesForNewGame());
}
