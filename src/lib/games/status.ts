// Game statuses (PLAN section 4) with Polish labels for the admin list. No database code,
// so client components can use it too.

export const GAME_STATUSES = ["waiting", "in_progress", "finished", "expired", "cancelled"] as const;
export type GameStatus = (typeof GAME_STATUSES)[number];

/** A game that has not ended yet: it can still expire, the admin can cancel it, its page polls. */
export const ACTIVE_STATUSES = ["waiting", "in_progress"] as const satisfies readonly GameStatus[];
type EndStatus = Exclude<GameStatus, (typeof ACTIVE_STATUSES)[number]>;

export const GAME_STATUS_LABELS: Record<GameStatus, { label: string; bg: string }> = {
  waiting: { label: "Oczekuje", bg: "secondary" },
  in_progress: { label: "W trakcie", bg: "primary" },
  finished: { label: "Zakończona", bg: "success" },
  expired: { label: "Wygasła", bg: "warning" },
  cancelled: { label: "Anulowana", bg: "dark" },
};

// The predicates take a string: in the database the status is a plain text column.

/** waiting or in_progress (see ACTIVE_STATUSES). */
export function isActive(status: string) {
  return status === "waiting" || status === "in_progress";
}

/** finished, expired or cancelled: results and scores are no secret anymore. */
export function isOver(status: string) {
  return !isActive(status);
}

/**
 * Data for prisma.game.update / updateMany that ends a game. Every way of ending a game
 * (completed, surrender, timeouts, cancelling) sets the same fields, so it is written once here.
 * winnerId null = draw or no winner.
 */
export function endGameData(status: EndStatus, endReason: string, winnerId: number | null = null) {
  return { status, endReason, winnerId, currentTurnPlayerId: null, finishedAt: new Date() };
}
