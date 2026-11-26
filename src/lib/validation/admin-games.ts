// Query of GET /api/admin/games: ?status=&page= (PLAN section 7). Empty status = all games.
import { z } from "zod";
import { GAME_STATUSES } from "@/lib/games/status";

export const adminGamesQuerySchema = z.object({
  status: z.enum(GAME_STATUSES, { error: "Nieznany status gry" }).optional(),
  page: z.coerce
    .number({ error: "Numer strony musi być liczbą" })
    .int("Numer strony musi być liczbą całkowitą")
    .min(1, "Numer strony zaczyna się od 1")
    .default(1),
});

export type AdminGamesQuery = z.infer<typeof adminGamesQuerySchema>;

/** Reads the query from a URL; missing or empty parameters fall back to the defaults. */
export function parseAdminGamesQuery(url: URL) {
  return adminGamesQuerySchema.safeParse({
    status: url.searchParams.get("status") || undefined,
    page: url.searchParams.get("page") || undefined,
  });
}
