// POST /api/games/:id/answers: { roundQuestionId, chosen: "A".."D" | null } (PLAN section 6).
import { notFound, ok, readJson, unauthorized, validationError } from "@/lib/api/responses";
import { getCurrentPlayer } from "@/lib/auth/current";
import { GAME_NOT_FOUND, withGameErrors } from "@/lib/games/errors";
import { submitAnswer } from "@/lib/games/turn";
import { answerSchema } from "@/lib/validation/answer";
import { parseIdParam } from "@/lib/validation/id";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const player = await getCurrentPlayer();
  if (!player) return unauthorized();
  const id = await parseIdParam(params);
  if (id === null) return notFound(GAME_NOT_FOUND);
  const parsed = answerSchema.safeParse(await readJson(request));
  if (!parsed.success) return validationError(parsed.error);
  return withGameErrors(async () => ok(await submitAnswer(player, id, parsed.data)));
}
