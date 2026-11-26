// The extension point for game modes (PLAN section 5): route handlers and the game service
// never hard-code the rules of a mode, they ask the mode instead.
import type { Game, GamePlayer, Prisma } from "@/generated/prisma/client";
import type { GameModeInfo } from "./info";

/** Prisma client or the client of a running transaction ($transaction(async (tx) => ...)). */
export type Db = Prisma.TransactionClient;

/** A game loaded together with its players (ordered by seat). */
export type GameWithPlayers = Game & { players: GamePlayer[] };

export interface GameMode extends GameModeInfo {
  /** Called when the last player joins: draws the questions, sets status, startedAt and the first turn. */
  onStart(game: GameWithPlayers, db: Db): Promise<void>;
  /** Whether this player may answer now (e.g. it is their turn). */
  canPlayerAnswer(game: GameWithPlayers, playerId: number): boolean;
  /** After an answer is saved: move the turn / round on, finish the game. */
  onAnswerSubmitted(game: GameWithPlayers, playerId: number, db: Db): Promise<void>;
  /** The player gives up (only when canSurrender). */
  onSurrender(game: GameWithPlayers, playerId: number, db: Db): Promise<void>;
  /** Nobody moved for GAME_EXPIRY_HOURS. */
  onInactivityTimeout(game: GameWithPlayers, db: Db): Promise<void>;
  /** Winner's player id, or null for a draw / no winner. */
  getWinner(game: GameWithPlayers): number | null;
}
