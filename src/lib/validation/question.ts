// Zod schemas for questions (PLAN sections 4, 7), shared by the admin API and QuestionForm.
import { z } from "zod";

// answer keys of a question; also the keys players send back in a game
export const ANSWER_KEYS = ["A", "B", "C", "D"] as const;
export type AnswerKey = (typeof ANSWER_KEYS)[number];

const answer = z
  .string({ error: "Podaj odpowiedź" })
  .trim()
  .min(1, "Podaj odpowiedź")
  .max(200, "Odpowiedź może mieć najwyżej 200 znaków");

export const questionSchema = z.object({
  text: z
    .string({ error: "Podaj treść pytania" })
    .trim()
    .min(5, "Pytanie musi mieć co najmniej 5 znaków")
    .max(500, "Pytanie może mieć najwyżej 500 znaków"),
  answerA: answer,
  answerB: answer,
  answerC: answer,
  answerD: answer,
  correctAnswer: z.enum(ANSWER_KEYS, { error: "Wybierz poprawną odpowiedź" }),
  categoryId: z.number({ error: "Wybierz kategorię" }).int().positive("Wybierz kategorię"),
});

export type QuestionInput = z.infer<typeof questionSchema>;

export const QUESTION_STATUSES = ["active", "deleted", "all"] as const;
export type QuestionStatus = (typeof QUESTION_STATUSES)[number];

/** Query string of GET /api/admin/questions; every parameter is optional. */
export const questionListQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(QUESTION_STATUSES, { error: "Niepoprawny status" }).default("all"),
  categoryId: z.coerce.number().int().positive().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});

export type QuestionListQuery = z.infer<typeof questionListQuerySchema>;
