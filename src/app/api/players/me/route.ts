// GET /api/players/me: the player from the cookie, 401 without a valid cookie (PLAN section 7).
import { ok, unauthorized } from "@/lib/api/responses";
import { getCurrentPlayer } from "@/lib/auth/current";

export async function GET() {
  const player = await getCurrentPlayer();
  if (!player) return unauthorized();
  return ok({ id: player.id, nick: player.nick });
}
