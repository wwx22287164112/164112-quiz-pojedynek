// Zod schema for the :id of a URL (PLAN section 3: Zod validation in every route handler).
import { z } from "zod";

export const idSchema = z.coerce.number().int().positive();

/**
 * The route's :id as a positive integer, or null for anything else ("abc", "0", "1.5").
 * Handlers answer null with 404, the same as for an id that does not exist.
 */
export async function parseIdParam(params: Promise<{ id: string }>): Promise<number | null> {
  const parsed = idSchema.safeParse((await params).id);
  return parsed.success ? parsed.data : null;
}
