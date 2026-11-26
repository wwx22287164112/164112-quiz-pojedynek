// Who is making the request, read from the signed cookies (PLAN section 3).
// Server only: route handlers and server components. Route handlers answer 401 themselves:
//   const player = await getCurrentPlayer();
//   if (!player) return unauthorized();
//   if (!(await isAdmin())) return unauthorized(NO_ADMIN_SESSION);
import { cookies } from "next/headers";
import type { Player } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { ADMIN_COOKIE, PLAYER_COOKIE, isAdminToken, verify } from "@/lib/auth/session";

/** The current player, or null when the cookie is missing, forged or points to no player. */
export async function getCurrentPlayer(): Promise<Player | null> {
  const cookieStore = await cookies();
  const playerId = Number(await verify(cookieStore.get(PLAYER_COOKIE)?.value));
  if (!Number.isInteger(playerId) || playerId <= 0) return null;
  return prisma.player.findUnique({ where: { id: playerId } });
}

/**
 * True if the request carries a valid admin cookie. Admin route handlers check it as a second
 * line of defence behind proxy.ts.
 */
export async function isAdmin(): Promise<boolean> {
  const cookieStore = await cookies();
  return isAdminToken(cookieStore.get(ADMIN_COOKIE)?.value);
}
