// Registry of game modes (PLAN section 5). Adding a mode: new file, entry here and in info.ts.
import { duel } from "./duel";
import type { ModeId } from "./info";
import type { GameMode } from "./types";

export const gameModes: Record<ModeId, GameMode> = { duel };

/** The mode of a stored game (Game.mode). */
export function getGameMode(id: string): GameMode {
  const mode = gameModes[id as ModeId];
  if (!mode) throw new Error(`Unknown game mode: ${id}`);
  return mode;
}
