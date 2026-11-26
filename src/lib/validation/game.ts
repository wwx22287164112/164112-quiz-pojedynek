// Zod schemas for creating and joining games (PLAN section 7), shared by the API and the /gry forms.
import { z } from "zod";
import { MODE_IDS } from "@/lib/game-modes/info";

export const createGameSchema = z.object({
  mode: z.enum(MODE_IDS, { error: "Wybierz tryb gry" }),
  // null = "Mieszane" (all active categories)
  categoryId: z.number({ error: "Wybierz kategorię" }).int().positive().nullable(),
});

export const joinGameSchema = z.object({
  code: z
    .string({ error: "Podaj kod gry" })
    .trim()
    .toUpperCase()
    .length(6, "Kod gry ma 6 znaków"), // games/code.ts generates 6 characters
});

/** Name shown for a game with categoryId = null (questions from all active categories). */
export const MIXED_CATEGORY_NAME = "Mieszane";

export type CreateGameInput = z.infer<typeof createGameSchema>;
export type JoinGameInput = z.infer<typeof joinGameSchema>;
