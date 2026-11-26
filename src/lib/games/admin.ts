// Admin view of all games (PLAN sections 6, 7): paged list with a status filter and cancelling.
// Kept apart from service.ts, which serves the player's own games.
import type { Prisma } from "@/generated/prisma/client";
import type { Paged } from "@/lib/api/responses";
import { prisma } from "@/lib/db";
import { getGameMode } from "@/lib/game-modes";
import type { AdminGamesQuery } from "@/lib/validation/admin-games";
import { MIXED_CATEGORY_NAME } from "@/lib/validation/game";
import { GAME_NOT_FOUND, GameError } from "./errors";
import { expireDueGames } from "./expiry";
import { ACTIVE_STATUSES, endGameData, type GameStatus } from "./status";

export const ADMIN_GAMES_PAGE_SIZE = 10;

const adminGameInclude = {
  category: true,
  players: { orderBy: { seat: "asc" }, include: { player: true } },
} satisfies Prisma.GameInclude;

type AdminLoadedGame = Prisma.GameGetPayload<{ include: typeof adminGameInclude }>;

/** One row of the /admin/gry table. The admin sees scores of running games too. */
export type AdminGameRow = {
  id: number;
  code: string;
  mode: string;
  modeLabel: string;
  status: GameStatus;
  endReason: string | null;
  categoryName: string;
  winnerId: number | null;
  players: { id: number; nick: string; seat: number; score: number; status: string }[];
  createdAt: Date;
  lastActivityAt: Date;
};

function toAdminRow(game: AdminLoadedGame): AdminGameRow {
  return {
    id: game.id,
    code: game.code,
    mode: game.mode,
    modeLabel: getGameMode(game.mode).label,
    status: game.status as GameStatus,
    endReason: game.endReason,
    categoryName: game.category?.name ?? MIXED_CATEGORY_NAME,
    winnerId: game.winnerId,
    players: game.players.map((gp) => ({
      id: gp.playerId,
      nick: gp.player.nick,
      seat: gp.seat,
      score: gp.score,
      status: gp.status,
    })),
    createdAt: game.createdAt,
    lastActivityAt: game.lastActivityAt,
  };
}

/** GET /api/admin/games: newest first, ADMIN_GAMES_PAGE_SIZE per page. */
export async function listAdminGames({ status, page }: AdminGamesQuery): Promise<Paged<AdminGameRow>> {
  // lazy expiry first, so the status filter sees up-to-date statuses
  await expireDueGames();
  const where = status ? { status } : {};
  const [total, games] = await Promise.all([
    prisma.game.count({ where }),
    prisma.game.findMany({
      where,
      orderBy: { id: "desc" },
      skip: (page - 1) * ADMIN_GAMES_PAGE_SIZE,
      take: ADMIN_GAMES_PAGE_SIZE,
      include: adminGameInclude,
    }),
  ]);
  return {
    items: games.map(toAdminRow),
    page,
    pageSize: ADMIN_GAMES_PAGE_SIZE,
    total,
    totalPages: Math.ceil(total / ADMIN_GAMES_PAGE_SIZE),
  };
}

/** POST /api/admin/games/:id/cancel: only a waiting or running game; no winner. */
export async function cancelGameAsAdmin(gameId: number): Promise<AdminGameRow> {
  await expireDueGames({ id: gameId });
  const game = await prisma.game.findUnique({ where: { id: gameId } });
  if (!game) throw new GameError(404, GAME_NOT_FOUND);

  // only a game that has not ended; the status condition in the update (instead of an `if` before it)
  // also protects against the game ending at the same moment
  const { count } = await prisma.game.updateMany({
    where: { id: game.id, status: { in: [...ACTIVE_STATUSES] } },
    data: endGameData("cancelled", "cancelled_by_admin"),
  });
  if (count === 0) throw new GameError(409, "Można anulować tylko grę oczekującą lub trwającą");
  return toAdminRow(await prisma.game.findUniqueOrThrow({ where: { id: game.id }, include: adminGameInclude }));
}
