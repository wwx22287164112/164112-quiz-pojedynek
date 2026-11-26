// Lazy expiry (PLAN section 6): no cron and no background jobs. Every read or action on games
// first calls expireDueGames, which ends the games whose time is up:
// - a lobby ("waiting") LOBBY_EXPIRY_MINUTES after createdAt -> expired, lobby_timeout, no winner;
// - a running game ("in_progress") GAME_EXPIRY_HOURS after lastActivityAt -> the mode decides
//   (onInactivityTimeout; duel: expired, turn_timeout, walkover for the player without the turn).
import type { Game, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { getGameMode } from "@/lib/game-modes";
import type { Db } from "@/lib/game-modes/types";
import { endGameData } from "./status";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

function lobbyExpiryMs() {
  return Number(process.env.LOBBY_EXPIRY_MINUTES ?? 15) * MINUTE_MS;
}

function gameExpiryMs() {
  return Number(process.env.GAME_EXPIRY_HOURS ?? 72) * HOUR_MS;
}

/** When the game will expire if nothing happens; null for a game that already ended. */
export function expiresAt(game: Pick<Game, "status" | "createdAt" | "lastActivityAt">): Date | null {
  if (game.status === "waiting") return new Date(game.createdAt.getTime() + lobbyExpiryMs());
  if (game.status === "in_progress") return new Date(game.lastActivityAt.getTime() + gameExpiryMs());
  return null;
}

/** Seconds left until the game expires (0 at the earliest); null for a game that already ended. */
export function secondsToExpiry(game: Pick<Game, "status" | "createdAt" | "lastActivityAt">): number | null {
  const at = expiresAt(game);
  return at === null ? null : Math.max(0, Math.ceil((at.getTime() - Date.now()) / 1000));
}

/**
 * Expires the games matching `where` (all games by default) whose time is up.
 * Call it before reading games, e.g. expireDueGames({ id }) or expireDueGames({ players: ... }).
 */
export async function expireDueGames(where: Prisma.GameWhereInput = {}, db: Db = prisma): Promise<void> {
  const now = Date.now();

  // lobbies: the status condition protects against an opponent joining at the same moment
  await db.game.updateMany({
    where: { AND: [where, { status: "waiting", createdAt: { lt: new Date(now - lobbyExpiryMs()) } }] },
    data: endGameData("expired", "lobby_timeout"),
  });

  // running games: what happens depends on the game mode
  const stale = await db.game.findMany({
    where: { AND: [where, { status: "in_progress", lastActivityAt: { lt: new Date(now - gameExpiryMs()) } }] },
    include: { players: { orderBy: { seat: "asc" } } },
  });
  for (const game of stale) await getGameMode(game.mode).onInactivityTimeout(game, db);
}
