// Game actions used by the /api/games route handlers: create, join, cancel, list, details.
// Mode-specific rules come from the mode registry (PLAN section 5).
// Errors are thrown as GameError(status, Polish message); handlers wrap calls in withGameErrors.
import type { Player, Prisma } from "@/generated/prisma/client";
import { isUniqueViolation, prisma } from "@/lib/db";
import { getGameMode } from "@/lib/game-modes";
import { MODE_INFOS, questionsNeeded } from "@/lib/game-modes/info";
import type { Db } from "@/lib/game-modes/types";
import { MIXED_CATEGORY_NAME, type CreateGameInput } from "@/lib/validation/game";
import { generateCode } from "./code";
import { GAME_NOT_FOUND, GAME_NOT_RUNNING, GameError } from "./errors";
import { expireDueGames, secondsToExpiry } from "./expiry";
import { perspectiveFor, type Perspective } from "./perspective";
import { questionPoolWhere } from "./questions";
import { endGameData, isOver, type GameStatus } from "./status";

// Everything a game view needs, in one query.
const gameInclude = {
  category: true,
  players: { orderBy: { seat: "asc" }, include: { player: true } },
  rounds: {
    orderBy: { number: "asc" },
    include: {
      questions: {
        orderBy: { position: "asc" },
        select: { id: true, position: true, questionId: true, answers: { select: { playerId: true, isCorrect: true } } },
      },
    },
  },
} satisfies Prisma.GameInclude;

export type LoadedGame = Prisma.GameGetPayload<{ include: typeof gameInclude }>;

export type GamePlayerView = { id: number; nick: string; seat: number; score: number; status: string };

/** One player's results in one round: true/false per answered question, in question order. */
export type RoundResultView = {
  playerId: number;
  answers: boolean[];
  /** the opponent's results are hidden until the asking player finishes this round (PLAN section 3) */
  hidden: boolean;
};

export type RoundView = {
  number: number;
  questions: { id: number; position: number }[];
  results: RoundResultView[];
};

/** Game details for GET /api/games/:id (and the result of create / join / cancel). */
export type GameView = {
  id: number;
  code: string;
  mode: string;
  modeLabel: string;
  status: GameStatus;
  endReason: string | null;
  categoryId: number | null;
  categoryName: string;
  createdById: number;
  /** the player asking (to tell "me" from the opponent in players) */
  myPlayerId: number;
  isCreator: boolean;
  currentTurnPlayerId: number | null;
  winnerId: number | null;
  perspective: Perspective;
  createdAt: Date;
  startedAt: Date | null;
  finishedAt: Date | null;
  lastActivityAt: Date;
  /** seconds until the game expires if nobody moves (lobby countdown); null once the game ended */
  expiresInSeconds: number | null;
  players: GamePlayerView[];
  rounds: RoundView[];
};

/** One card on /gry (GET /api/games). */
export type GameSummary = {
  id: number;
  code: string;
  mode: string;
  modeLabel: string;
  status: GameStatus;
  endReason: string | null;
  categoryName: string;
  opponentNick: string | null;
  perspective: Perspective;
  // scores are shown only after the game ended (they could reveal unfinished rounds)
  myScore: number | null;
  opponentScore: number | null;
  createdAt: Date;
  lastActivityAt: Date;
};


type LoadedRound = LoadedGame["rounds"][number];

/** A player's results in a round: true/false per answered question, in question order. */
function resultsIn(round: LoadedRound, playerId: number): boolean[] {
  return round.questions.flatMap((q) => q.answers.filter((a) => a.playerId === playerId).map((a) => a.isCorrect));
}

/**
 * Whether the viewer may see `ownerId`'s results in this round (PLAN section 3): always their own,
 * the others' only after the viewer finished this round themselves or the game is over.
 */
function canSeeResults(game: LoadedGame, round: LoadedRound, viewerId: number, ownerId: number) {
  return (
    ownerId === viewerId || isOver(game.status) || resultsIn(round, viewerId).length === round.questions.length
  );
}

/** The score the viewer may see: only correct answers from visible rounds, the full score once the game is over. */
function visibleScore(game: LoadedGame, viewerId: number, ownerId: number, score: number) {
  if (ownerId === viewerId || isOver(game.status)) return score;
  return game.rounds
    .filter((round) => canSeeResults(game, round, viewerId, ownerId))
    .reduce((sum, round) => sum + resultsIn(round, ownerId).filter(Boolean).length, 0);
}

function toView(game: LoadedGame, playerId: number): GameView {
  return {
    id: game.id,
    code: game.code,
    mode: game.mode,
    modeLabel: getGameMode(game.mode).label,
    status: game.status as GameStatus,
    endReason: game.endReason,
    categoryId: game.categoryId,
    categoryName: game.category?.name ?? MIXED_CATEGORY_NAME,
    createdById: game.createdById,
    myPlayerId: playerId,
    isCreator: game.createdById === playerId,
    currentTurnPlayerId: game.currentTurnPlayerId,
    winnerId: game.winnerId,
    perspective: perspectiveFor(game, playerId),
    createdAt: game.createdAt,
    startedAt: game.startedAt,
    finishedAt: game.finishedAt,
    lastActivityAt: game.lastActivityAt,
    expiresInSeconds: secondsToExpiry(game),
    players: game.players.map((gp) => ({
      id: gp.playerId,
      nick: gp.player.nick,
      seat: gp.seat,
      score: visibleScore(game, playerId, gp.playerId, gp.score),
      status: gp.status,
    })),
    rounds: game.rounds.map((round) => ({
      number: round.number,
      questions: round.questions.map((q) => ({ id: q.id, position: q.position })),
      results: game.players.map((gp) => {
        const visible = canSeeResults(game, round, playerId, gp.playerId);
        return { playerId: gp.playerId, answers: visible ? resultsIn(round, gp.playerId) : [], hidden: !visible };
      }),
    })),
  };
}

function toSummary(game: LoadedGame, playerId: number): GameSummary {
  const me = game.players.find((gp) => gp.playerId === playerId);
  const opponent = game.players.find((gp) => gp.playerId !== playerId);
  const showScores = isOver(game.status);
  return {
    id: game.id,
    code: game.code,
    mode: game.mode,
    modeLabel: getGameMode(game.mode).label,
    status: game.status as GameStatus,
    endReason: game.endReason,
    categoryName: game.category?.name ?? MIXED_CATEGORY_NAME,
    opponentNick: opponent?.player.nick ?? null,
    perspective: perspectiveFor(game, playerId),
    myScore: showScores && me ? me.score : null,
    opponentScore: showScores && opponent ? opponent.score : null,
    createdAt: game.createdAt,
    lastActivityAt: game.lastActivityAt,
  };
}

/** Loads a game the player takes part in: 404 when it does not exist, 403 when it is someone else's. */
export async function loadOwnGame(player: Player, gameId: number, db: Db = prisma): Promise<LoadedGame> {
  await expireDueGames({ id: gameId }, db);
  const game = await db.game.findUnique({ where: { id: gameId }, include: gameInclude });
  if (!game) throw new GameError(404, GAME_NOT_FOUND);
  if (!game.players.some((gp) => gp.playerId === player.id)) throw new GameError(403, "To nie jest twoja gra");
  return game;
}

/** POST /api/games: a new game in the lobby ("waiting"), the creator takes seat 0. */
export async function createGame(player: Player, input: CreateGameInput): Promise<GameView> {
  const info = MODE_INFOS[input.mode];

  if (input.categoryId !== null) {
    const category = await prisma.category.findFirst({ where: { id: input.categoryId, deletedAt: null } });
    if (!category) throw new GameError(400, "Nie ma takiej kategorii", { categoryId: "Nie ma takiej kategorii" });
  }
  const needed = questionsNeeded(info);
  const poolSize = await prisma.question.count({ where: questionPoolWhere(input.categoryId) });
  if (poolSize < needed) {
    const message = `W wybranej puli musi być co najmniej ${needed} aktywnych pytań`;
    throw new GameError(400, message, { categoryId: message });
  }

  // codes are random; on the rare collision with an existing code we draw again
  let code = generateCode();
  while (await prisma.game.findUnique({ where: { code } })) code = generateCode();

  const game = await prisma.game.create({
    data: {
      code,
      mode: info.id,
      status: "waiting",
      categoryId: input.categoryId,
      roundsCount: info.roundsCount,
      questionsPerRound: info.questionsPerRound,
      shuffleSeed: Math.floor(Math.random() * 2_147_483_647),
      createdById: player.id,
      players: { create: { playerId: player.id, seat: 0 } },
    },
    include: gameInclude,
  });
  return toView(game, player.id);
}

/** POST /api/games/join: takes the next seat; when the game is full the mode starts it (onStart). */
export async function joinGame(player: Player, code: string): Promise<GameView> {
  await expireDueGames({ code });
  const game = await prisma.game.findUnique({ where: { code }, include: { players: { orderBy: { seat: "asc" } } } });
  if (!game) throw new GameError(404, "Nie ma gry o takim kodzie");
  if (game.createdById === player.id) throw new GameError(409, "Nie możesz dołączyć do własnej gry");
  if (game.players.some((gp) => gp.playerId === player.id)) throw new GameError(409, "Już grasz w tej grze");
  if (game.status !== "waiting") throw new GameError(409, "Ta gra już się rozpoczęła lub zakończyła");

  const mode = getGameMode(game.mode);
  if (game.players.length >= mode.maxPlayers) throw new GameError(409, "Ta gra jest już pełna");

  try {
    // one transaction: the new seat and the start of the game are saved together or not at all
    await prisma.$transaction(async (tx) => {
      const seat = game.players.length;
      // @@unique([gameId, seat]) rejects a second player joining at the same moment
      const joined = await tx.gamePlayer.create({ data: { gameId: game.id, playerId: player.id, seat } });
      const players = [...game.players, joined];
      if (players.length >= mode.maxPlayers) await mode.onStart({ ...game, players }, tx);
    });
  } catch (e) {
    if (isUniqueViolation(e)) {
      throw new GameError(409, "Ta gra jest już pełna");
    }
    throw e;
  }
  return getGame(player, game.id);
}

/** POST /api/games/:id/cancel: only the creator, only while waiting for an opponent. */
export async function cancelGame(player: Player, gameId: number): Promise<GameView> {
  const game = await loadOwnGame(player, gameId);
  if (game.createdById !== player.id) throw new GameError(403, "Tylko twórca gry może ją anulować");
  // the status condition in the update protects against an opponent joining at the same moment
  const { count } = await prisma.game.updateMany({
    where: { id: game.id, status: "waiting" },
    data: endGameData("cancelled", "cancelled_by_creator"),
  });
  if (count === 0) throw new GameError(409, "Można anulować tylko grę czekającą na przeciwnika");
  return getGame(player, game.id);
}

/** POST /api/games/:id/surrender: a participant gives up a running game (also outside their turn). */
export async function surrenderGame(player: Player, gameId: number): Promise<GameView> {
  const game = await loadOwnGame(player, gameId);
  const mode = getGameMode(game.mode);
  if (!mode.canSurrender) throw new GameError(409, "W tym trybie nie można się poddać");
  if (game.status !== "in_progress") throw new GameError(409, GAME_NOT_RUNNING);
  // one transaction: the game result and the player's "surrendered" status are saved together
  await prisma.$transaction((tx) => mode.onSurrender(game, player.id, tx));
  return getGame(player, game.id);
}

/** GET /api/games/:id */
export async function getGame(player: Player, gameId: number): Promise<GameView> {
  return toView(await loadOwnGame(player, gameId), player.id);
}

/** GET /api/games: the player's games, newest first. */
export async function listMyGames(player: Player): Promise<GameSummary[]> {
  await expireDueGames({ players: { some: { playerId: player.id } } });
  const games = await prisma.game.findMany({
    where: { players: { some: { playerId: player.id } } },
    orderBy: { id: "desc" },
    include: gameInclude,
  });
  return games.map((game) => toSummary(game, player.id));
}
