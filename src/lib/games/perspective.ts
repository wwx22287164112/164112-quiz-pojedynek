// A game's status as one player sees it ("twoja tura", "czeka na X", result). No database code,
// so the StatusBadge component can use it too.

export type Perspective =
  | "waiting" // lobby, no opponent yet
  | "your_turn"
  | "opponent_turn"
  | "won"
  | "lost"
  | "draw"
  | "cancelled"
  | "expired"; // ended without a winner (lobby timeout)

type GameState = { status: string; currentTurnPlayerId: number | null; winnerId: number | null };

export function perspectiveFor(game: GameState, playerId: number): Perspective {
  switch (game.status) {
    case "waiting":
      return "waiting";
    case "in_progress":
      return game.currentTurnPlayerId === playerId ? "your_turn" : "opponent_turn";
    case "cancelled":
      return "cancelled";
    default: {
      // finished or expired
      if (game.winnerId === null) return game.status === "finished" ? "draw" : "expired";
      return game.winnerId === playerId ? "won" : "lost";
    }
  }
}

/** Polish label and Bootstrap colour for a perspective. */
export function describePerspective(perspective: Perspective, opponentNick: string | null) {
  switch (perspective) {
    case "waiting":
      return { label: "Czeka na przeciwnika", bg: "secondary" };
    case "your_turn":
      return { label: "Twoja tura", bg: "primary" };
    case "opponent_turn":
      return { label: opponentNick ? `Czeka na ${opponentNick}` : "Tura przeciwnika", bg: "info" };
    case "won":
      return { label: "Wygrana", bg: "success" };
    case "lost":
      return { label: "Przegrana", bg: "danger" };
    case "draw":
      return { label: "Remis", bg: "warning" };
    case "cancelled":
      return { label: "Anulowana", bg: "dark" };
    case "expired":
      return { label: "Wygasła", bg: "secondary" };
  }
}
