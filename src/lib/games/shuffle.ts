// Shuffling helpers for games.
import { ANSWER_KEYS } from "@/lib/validation/question";

/**
 * Returns a shuffled copy (Fisher-Yates). `random` returns a number in [0, 1);
 * pass a seeded generator for a repeatable order.
 * Source: https://en.wikipedia.org/wiki/Fisher%E2%80%93Yates_shuffle#The_modern_algorithm
 */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Small seeded pseudo-random generator ("mulberry32"): the same seed always gives the same
 * sequence of numbers in [0, 1). Source: https://github.com/bryc/code/blob/master/jshash/PRNGs.md#mulberry32
 */
export function seededRandom(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}


type AnswerTexts = { answerA: string; answerB: string; answerC: string; answerD: string };

/**
 * The four answers of a question in the order shown to the players. The order depends only on
 * the game's shuffleSeed and the question id, so both players of a game see the same order
 * (PLAN section 6). Each answer keeps its original key, which the client sends back.
 */
export function shuffledAnswers(question: AnswerTexts & { id: number }, shuffleSeed: number) {
  const answers = ANSWER_KEYS.map((key) => ({ key, text: question[`answer${key}`] }));
  return shuffle(answers, seededRandom(shuffleSeed + question.id));
}
