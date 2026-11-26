// Playing a turn: GET /api/games/:id/turn (next question) and POST /api/games/:id/answers.
// Whose turn it is and what happens after an answer is decided by the game mode (PLAN section 5).
// The correct answer never leaves the server before the player answered (PLAN section 3).
import type { Player } from "@/generated/prisma/client";
import { isUniqueViolation, prisma } from "@/lib/db";
import { getGameMode } from "@/lib/game-modes";
import type { Db } from "@/lib/game-modes/types";
import type { AnswerInput } from "@/lib/validation/answer";
import { GAME_NOT_RUNNING, GameError } from "./errors";
import { loadOwnGame, type LoadedGame } from "./service";
import type { AnswerKey } from "@/lib/validation/question";
import { shuffledAnswers } from "./shuffle";

/** The question to answer now (GET /api/games/:id/turn). No correct answer in here. */
export type TurnQuestion = {
  gameId: number;
  roundNumber: number;
  roundQuestionId: number;
  /** 1..questionsPerRound */
  position: number;
  questionsPerRound: number;
  text: string;
  /** in the order to show; `key` is what the client sends back as `chosen` */
  answers: { key: AnswerKey; text: string }[];
};

/** Result of POST /api/games/:id/answers. After answering the correct key is no secret anymore. */
export type AnswerResult = {
  isCorrect: boolean;
  chosen: AnswerKey | null;
  correctAnswer: AnswerKey;
  /** the player's score after this answer */
  score: number;
};

const NOT_YOUR_TURN = "To nie jest twoja tura";
const ALREADY_ANSWERED = "Na to pytanie już odpowiedziano";

/** The first question (by round, then position) the player has not answered yet. */
function nextQuestion(game: LoadedGame, playerId: number) {
  for (const round of game.rounds) {
    for (const q of round.questions) {
      if (!q.answers.some((a) => a.playerId === playerId)) return { round, question: q };
    }
  }
  return null;
}

/** The game, if the player may answer now; 409 otherwise. */
async function loadGameOnTurn(player: Player, gameId: number, db: Db = prisma) {
  const game = await loadOwnGame(player, gameId, db);
  if (game.status !== "in_progress") throw new GameError(409, GAME_NOT_RUNNING);
  if (!getGameMode(game.mode).canPlayerAnswer(game, player.id)) throw new GameError(409, NOT_YOUR_TURN);
  const next = nextQuestion(game, player.id);
  if (!next) throw new GameError(409, NOT_YOUR_TURN);
  return { game, next };
}

/** GET /api/games/:id/turn */
export async function getTurn(player: Player, gameId: number): Promise<TurnQuestion> {
  const { game, next } = await loadGameOnTurn(player, gameId);
  const question = await prisma.question.findUniqueOrThrow({ where: { id: next.question.questionId } });
  return {
    gameId: game.id,
    roundNumber: next.round.number,
    roundQuestionId: next.question.id,
    position: next.question.position,
    questionsPerRound: game.questionsPerRound,
    text: question.text,
    answers: shuffledAnswers(question, game.shuffleSeed),
  };
}

/** POST /api/games/:id/answers: saves the answer, updates the score, lets the mode move the game on. */
export async function submitAnswer(player: Player, gameId: number, input: AnswerInput): Promise<AnswerResult> {
  try {
    // one transaction: the answer, the score and the next turn are saved together or not at all
    return await prisma.$transaction(async (tx) => {
      const { game, next } = await loadGameOnTurn(player, gameId, tx);
      // questions are answered one by one, in order; an answered one cannot be changed
      if (input.roundQuestionId !== next.question.id) {
        const sent = game.rounds.flatMap((r) => r.questions).find((q) => q.id === input.roundQuestionId);
        if (!sent) throw new GameError(404, "Nie ma takiego pytania w tej grze");
        const answered = sent.answers.some((a) => a.playerId === player.id);
        throw new GameError(409, answered ? ALREADY_ANSWERED : "To nie jest bieżące pytanie");
      }

      const question = await tx.question.findUniqueOrThrow({ where: { id: next.question.questionId } });
      const correctAnswer = question.correctAnswer as AnswerKey;
      const isCorrect = input.chosen === correctAnswer;
      // @@unique([roundQuestionId, playerId]) rejects a second answer sent at the same moment
      await tx.answer.create({ data: { roundQuestionId: next.question.id, playerId: player.id, chosen: input.chosen, isCorrect } });
      const me = await tx.gamePlayer.update({
        where: { gameId_playerId: { gameId: game.id, playerId: player.id } },
        data: { score: { increment: isCorrect ? 1 : 0 } },
      });
      const updated = await tx.game.update({
        where: { id: game.id },
        data: { lastActivityAt: new Date() },
        include: { players: { orderBy: { seat: "asc" } } },
      });
      await getGameMode(game.mode).onAnswerSubmitted(updated, player.id, tx);

      return { isCorrect, chosen: input.chosen, correctAnswer, score: me.score };
    });
  } catch (e) {
    if (isUniqueViolation(e)) {
      throw new GameError(409, ALREADY_ANSWERED);
    }
    throw e;
  }
}
