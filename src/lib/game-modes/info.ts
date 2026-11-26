// Static description of every game mode (PLAN section 5). No database code here,
// so client components (the "Nowa gra" form) and Zod schemas can import it too.
export type GameModeInfo = {
  id: string; // "duel"
  label: string; // "Pojedynek 1 na 1"
  minPlayers: number;
  maxPlayers: number;
  canSurrender: boolean;
  roundsCount: number;
  questionsPerRound: number;
};

export const duelInfo = {
  id: "duel",
  label: "Pojedynek 1 na 1",
  minPlayers: 2,
  maxPlayers: 2,
  canSurrender: true,
  roundsCount: 4,
  questionsPerRound: 3,
} satisfies GameModeInfo;

/** All modes by id. A new mode adds its info here and its logic in game-modes/index.ts. */
export const MODE_INFOS = { duel: duelInfo } satisfies Record<string, GameModeInfo>;

export type ModeId = keyof typeof MODE_INFOS;
export const MODE_IDS = Object.keys(MODE_INFOS) as [ModeId, ...ModeId[]];

/** How many different questions a game of this mode needs (duel: 4 x 3 = 12). */
export function questionsNeeded(info: GameModeInfo) {
  return info.roundsCount * info.questionsPerRound;
}
