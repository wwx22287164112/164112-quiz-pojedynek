// Zod schema for POST /api/games/:id/answers (PLAN section 7).
import { z } from "zod";
import { ANSWER_KEYS } from "./question";

export const answerSchema = z.object({
  roundQuestionId: z.number({ error: "Podaj pytanie" }).int().positive(),
  // null = the 15 s ran out without an answer
  chosen: z.enum(ANSWER_KEYS, { error: "Odpowiedź musi być jedną z A, B, C, D" }).nullable(),
});

export type AnswerInput = z.infer<typeof answerSchema>;
