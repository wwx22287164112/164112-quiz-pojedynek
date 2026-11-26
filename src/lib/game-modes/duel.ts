// "duel": 1 vs 1, 4 rounds x 3 questions, players take turns (PLAN section 6).
import { GAME_NOT_RUNNING, GameError } from "@/lib/games/errors";
import { questionPoolWhere } from "@/lib/games/questions";
import { shuffle } from "@/lib/games/shuffle";
import { endGameData } from "@/lib/games/status";
import { duelInfo, questionsNeeded } from "./info";
import type { GameMode } from "./types";

export const duel: GameMode = {
  ...duelInfo,

  // Draws 12 different questions into 4 rounds and gives the first turn to the creator (seat 0).
  async onStart(game, db) {
    const needed = questionsNeeded(duelInfo);
    const pool = await db.question.findMany({ where: questionPoolWhere(game.categoryId), select: { id: true } });
    // the pool was checked when the game was created, but questions may have been deleted since
    if (pool.length < needed) throw new GameError(409, "Za mało aktywnych pytań, aby rozpocząć grę");

    const questionIds = shuffle(pool.map((q) => q.id)).slice(0, needed);
    for (let number = 1; number <= game.roundsCount; number++) {
      const roundIds = questionIds.slice((number - 1) * game.questionsPerRound, number * game.questionsPerRound);
      await db.round.create({
        data: {
          gameId: game.id,
          number,
          questions: { create: roundIds.map((questionId, i) => ({ questionId, position: i + 1 })) },
        },
      });
    }

    const creator = game.players.find((p) => p.seat === 0)!;
    const now = new Date();
    await db.game.update({
      where: { id: game.id },
      data: { status: "in_progress", startedAt: now, lastActivityAt: now, currentTurnPlayerId: creator.playerId },
    });
  },

  canPlayerAnswer(game, playerId) {
    return game.status === "in_progress" && game.currentTurnPlayerId === playerId;
  },

  // Turn order: seat 0 plays round 1, seat 1 plays round 1, seat 0 plays round 2, ...
  // After every 3rd answer the turn passes to the other player; when both finished round 4 the game ends.
  async onAnswerSubmitted(game, playerId, db) {
    const inThisGame = { roundQuestion: { round: { gameId: game.id } } };
    const myAnswers = await db.answer.count({ where: { ...inThisGame, playerId } });
    if (myAnswers % game.questionsPerRound !== 0) return; // the round is not finished yet

    const allAnswers = await db.answer.count({ where: inThisGame });
    if (allAnswers === game.roundsCount * game.questionsPerRound * game.players.length) {
      await db.game.update({ where: { id: game.id }, data: endGameData("finished", "completed", duel.getWinner(game)) });
      return;
    }
    const opponent = game.players.find((p) => p.playerId !== playerId)!;
    await db.game.update({ where: { id: game.id }, data: { currentTurnPlayerId: opponent.playerId } });
  },

  // The player gives up (also outside their turn): the game ends and the opponent wins.
  async onSurrender(game, playerId, db) {
    // the status condition protects against the game ending in the meantime (e.g. the opponent surrendered too)
    const { count } = await db.game.updateMany({
      where: { id: game.id, status: "in_progress" },
      data: endGameData("finished", "surrender", game.players.find((p) => p.playerId !== playerId)!.playerId),
    });
    if (count === 0) throw new GameError(409, GAME_NOT_RUNNING);
    await db.gamePlayer.updateMany({ where: { gameId: game.id, playerId }, data: { status: "surrendered" } });
  },

  // Nobody moved for GAME_EXPIRY_HOURS: walkover, the player who did not have the turn wins.
  async onInactivityTimeout(game, db) {
    const waitingPlayer = game.players.find((p) => p.playerId !== game.currentTurnPlayerId);
    // the status condition protects against an answer or a surrender at the same moment
    await db.game.updateMany({
      where: { id: game.id, status: "in_progress" },
      data: endGameData("expired", "turn_timeout", waitingPlayer?.playerId ?? null),
    });
  },

  // More correct answers wins; equal scores = draw (null). A surrendered player loses.
  getWinner(game) {
    const [a, b] = game.players;
    if (!a || !b) return null;
    if (a.status === "surrendered") return b.playerId;
    if (b.status === "surrendered") return a.playerId;
    if (a.score === b.score) return null;
    return a.score > b.score ? a.playerId : b.playerId;
  },
};
