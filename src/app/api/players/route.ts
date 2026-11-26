// POST /api/players: create a player from a nick and set the signed "player" cookie (PLAN sections 3, 7).
import { cookies } from "next/headers";
import { isUniqueViolation, prisma } from "@/lib/db";
import { conflict, created, readJson, validationError } from "@/lib/api/responses";
import { cookieOptions, PLAYER_COOKIE, PLAYER_COOKIE_MAX_AGE, sign } from "@/lib/auth/session";
import { playerSchema } from "@/lib/validation/player";

export async function POST(request: Request) {
  const parsed = playerSchema.safeParse(await readJson(request));
  if (!parsed.success) return validationError(parsed.error);
  const { nick } = parsed.data;

  // uniqueness ignores letter case: we save the lower-cased nick too, and nickNormalized is @unique,
  // so the database rejects a taken nick (also when two players send it at the same moment)
  const nickNormalized = nick.toLowerCase();
  let player;
  try {
    player = await prisma.player.create({ data: { nick, nickNormalized } });
  } catch (e) {
    if (isUniqueViolation(e)) return conflict("Ten nick jest już zajęty");
    throw e;
  }

  const cookieStore = await cookies();
  cookieStore.set(PLAYER_COOKIE, await sign(String(player.id)), {
    ...cookieOptions,
    maxAge: PLAYER_COOKIE_MAX_AGE,
  });
  return created({ id: player.id, nick: player.nick });
}
