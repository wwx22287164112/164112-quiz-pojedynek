import { expect, test } from "@playwright/test";
import { createCategoryWithQuestions } from "../helpers/db";
import { newPlayer, type TestPlayer } from "../helpers/players";

// Games here use a fresh category from createCategoryWithQuestions: every question has the
// answers "a", "b", "c", "d" and "a" (key A) is correct, so a test can answer right or wrong on purpose.

type TurnQuestion = {
  roundNumber: number;
  roundQuestionId: number;
  position: number;
  questionsPerRound: number;
  text: string;
  answers: { key: string; text: string }[];
};

const players: TestPlayer[] = [];
test.afterEach(async () => {
  for (const p of players.splice(0)) await p.api.dispose();
});

async function player(playwright: Parameters<typeof newPlayer>[0], baseURL: string | undefined, prefix?: string) {
  const p = await newPlayer(playwright, baseURL, prefix);
  players.push(p);
  return p;
}

/** A started duel (a = creator, on turn) in a fresh category of 12 questions. */
async function startedGame(playwright: Parameters<typeof newPlayer>[0], baseURL: string | undefined) {
  const a = await player(playwright, baseURL, "Tworca");
  const b = await player(playwright, baseURL, "Gosc");
  const category = createCategoryWithQuestions(12);
  const created = await (await a.api.post("/api/games", { data: { mode: "duel", categoryId: category.id } })).json();
  expect((await b.api.post("/api/games/join", { data: { code: created.code } })).status()).toBe(200);
  return { a, b, gameId: created.id as number };
}

async function getTurn(p: TestPlayer, gameId: number): Promise<TurnQuestion> {
  const response = await p.api.get(`/api/games/${gameId}/turn`);
  expect(response.status()).toBe(200);
  return response.json();
}

/** Answers the player's next question right ("a") or wrong ("b"); returns the API response body. */
async function answer(p: TestPlayer, gameId: number, right: boolean) {
  const turn = await getTurn(p, gameId);
  const key = turn.answers.find((x) => x.text === (right ? "a" : "b"))!.key;
  const response = await p.api.post(`/api/games/${gameId}/answers`, {
    data: { roundQuestionId: turn.roundQuestionId, chosen: key },
  });
  expect(response.status()).toBe(200);
  return response.json();
}

async function playRound(p: TestPlayer, gameId: number, rightAnswers: number) {
  for (let i = 0; i < 3; i++) await answer(p, gameId, i < rightAnswers);
}

test("GET /turn zwraca pytanie bez poprawnej odpowiedzi, z odpowiedziami w tej samej kolejności dla obu graczy", async ({
  playwright,
  baseURL,
}) => {
  const { a, b, gameId } = await startedGame(playwright, baseURL);

  const response = await a.api.get(`/api/games/${gameId}/turn`);
  expect(response.status()).toBe(200);
  const raw = await response.text();
  expect(raw).not.toContain("correct");
  const turn: TurnQuestion = JSON.parse(raw);
  expect(turn).toMatchObject({ roundNumber: 1, position: 1, questionsPerRound: 3 });
  expect(turn.text).toContain("pytanie");
  expect(turn.answers.map((x) => x.key).sort()).toEqual(["A", "B", "C", "D"]);
  expect(turn.answers.map((x) => x.text).sort()).toEqual(["a", "b", "c", "d"]);

  // asking again gives the same question in the same order
  expect(await getTurn(a, gameId)).toEqual(turn);

  // the opponent gets round 1 later with the answers in the same order
  await playRound(a, gameId, 3);
  const opponentTurn = await getTurn(b, gameId);
  expect(opponentTurn).toEqual(turn);
});

test("odpowiedź zwraca poprawność i poprawny klucz, a ponowna odpowiedź na to samo pytanie zwraca 409", async ({
  playwright,
  baseURL,
}) => {
  const { a, gameId } = await startedGame(playwright, baseURL);

  const first = await getTurn(a, gameId);
  const wrongKey = first.answers.find((x) => x.text === "c")!.key;
  const response = await a.api.post(`/api/games/${gameId}/answers`, {
    data: { roundQuestionId: first.roundQuestionId, chosen: wrongKey },
  });
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ isCorrect: false, chosen: wrongKey, correctAnswer: "A", score: 0 });

  // the answer cannot be changed
  const again = await a.api.post(`/api/games/${gameId}/answers`, {
    data: { roundQuestionId: first.roundQuestionId, chosen: "A" },
  });
  expect(again.status()).toBe(409);
  expect((await again.json()).error).toBe("Na to pytanie już odpowiedziano");

  // the turn moved on to question 2
  const second = await getTurn(a, gameId);
  expect(second).toMatchObject({ roundNumber: 1, position: 2 });
  expect(await answer(a, gameId, true)).toEqual({ isCorrect: true, chosen: "A", correctAnswer: "A", score: 1 });

  // no answer in 15 s = null, counted as wrong
  const third = await getTurn(a, gameId);
  const timeout = await a.api.post(`/api/games/${gameId}/answers`, {
    data: { roundQuestionId: third.roundQuestionId, chosen: null },
  });
  expect(await timeout.json()).toEqual({ isCorrect: false, chosen: null, correctAnswer: "A", score: 1 });
});

test("poza swoją turą GET /turn i POST /answers zwracają 409", async ({ playwright, baseURL }) => {
  const { a, b, gameId } = await startedGame(playwright, baseURL);
  const turn = await getTurn(a, gameId);

  const offTurn = await b.api.get(`/api/games/${gameId}/turn`);
  expect(offTurn.status()).toBe(409);
  expect((await offTurn.json()).error).toBe("To nie jest twoja tura");
  const offTurnAnswer = await b.api.post(`/api/games/${gameId}/answers`, {
    data: { roundQuestionId: turn.roundQuestionId, chosen: "A" },
  });
  expect(offTurnAnswer.status()).toBe(409);

  // after a's round the roles swap
  await playRound(a, gameId, 0);
  expect((await a.api.get(`/api/games/${gameId}/turn`)).status()).toBe(409);
  expect((await b.api.get(`/api/games/${gameId}/turn`)).status()).toBe(200);
  const game = await (await a.api.get(`/api/games/${gameId}`)).json();
  expect(game).toMatchObject({ currentTurnPlayerId: b.id, perspective: "opponent_turn" });
});

test("odpowiedź na pytanie, którego nie ma w tej grze, zwraca 404", async ({ playwright, baseURL }) => {
  const { a, gameId } = await startedGame(playwright, baseURL);
  const unknown = await a.api.post(`/api/games/${gameId}/answers`, { data: { roundQuestionId: 999999999, chosen: "A" } });
  expect(unknown.status()).toBe(404);

  // a question of another game does not exist in this one either
  const other = await startedGame(playwright, baseURL);
  const otherTurn = await getTurn(other.a, other.gameId);
  const foreign = await a.api.post(`/api/games/${gameId}/answers`, {
    data: { roundQuestionId: otherTurn.roundQuestionId, chosen: "A" },
  });
  expect(foreign.status()).toBe(404);
});

test("niepoprawna odpowiedź zwraca 400, gra w lobby i cudza gra odpowiednio 409 i 403", async ({ playwright, baseURL }) => {
  const { a, gameId } = await startedGame(playwright, baseURL);
  const turn = await getTurn(a, gameId);
  const invalid = await a.api.post(`/api/games/${gameId}/answers`, {
    data: { roundQuestionId: turn.roundQuestionId, chosen: "E" },
  });
  expect(invalid.status()).toBe(400);
  expect((await invalid.json()).details).toHaveProperty("chosen");

  // not the current question (a later one) is rejected too
  const skipped = await a.api.post(`/api/games/${gameId}/answers`, {
    data: { roundQuestionId: turn.roundQuestionId + 1, chosen: "A" },
  });
  expect(skipped.status()).toBe(409);

  const outsider = await player(playwright, baseURL);
  expect((await outsider.api.get(`/api/games/${gameId}/turn`)).status()).toBe(403);

  const lobby = await (await a.api.post("/api/games", { data: { mode: "duel", categoryId: null } })).json();
  expect((await a.api.get(`/api/games/${lobby.id}/turn`)).status()).toBe(409);
});

test("wyniki przeciwnika z rundy N są ukryte, dopóki pytający nie ukończy rundy N", async ({ playwright, baseURL }) => {
  const { a, b, gameId } = await startedGame(playwright, baseURL);
  type View = {
    players: { id: number; score: number }[];
    rounds: { number: number; results: { playerId: number; answers: boolean[]; hidden: boolean }[] }[];
  };
  const view = async (p: TestPlayer): Promise<View> => (await p.api.get(`/api/games/${gameId}`)).json();
  const scoreOf = (v: View, id: number) => v.players.find((p) => p.id === id)!.score;
  const resultsOf = (v: View, round: number, id: number) =>
    v.rounds.find((r) => r.number === round)!.results.find((r) => r.playerId === id)!;

  await playRound(a, gameId, 2); // a: round 1 -> right, right, wrong

  const forA = await view(a);
  expect(scoreOf(forA, a.id)).toBe(2);
  expect(resultsOf(forA, 1, a.id)).toEqual({ playerId: a.id, answers: [true, true, false], hidden: false });

  // b has not played round 1 yet: a's round 1 and score are hidden
  let forB = await view(b);
  const raw = JSON.stringify(forB);
  expect(raw).not.toContain("correct");
  expect(scoreOf(forB, a.id)).toBe(0);
  expect(resultsOf(forB, 1, a.id)).toEqual({ playerId: a.id, answers: [], hidden: true });

  await playRound(b, gameId, 1); // b: round 1 -> right, wrong, wrong
  forB = await view(b);
  expect(scoreOf(forB, a.id)).toBe(2);
  expect(resultsOf(forB, 1, a.id)).toEqual({ playerId: a.id, answers: [true, true, false], hidden: false });

  // a plays round 2: b sees a's round 1, but not round 2 nor its points
  await playRound(a, gameId, 3);
  forB = await view(b);
  expect(scoreOf(forB, a.id)).toBe(2);
  expect(resultsOf(forB, 2, a.id).hidden).toBe(true);
  // a has finished round 2, b has not played it: nothing to show yet but nothing hidden
  expect(resultsOf(await view(a), 2, b.id)).toEqual({ playerId: b.id, answers: [], hidden: false });
});

test("po 4 rundach gra kończy się wynikiem albo remisem", async ({ playwright, baseURL }) => {
  // a: 3+3+3+3 = 12, b: 0 -> a wins
  const won = await startedGame(playwright, baseURL);
  for (let round = 1; round <= 4; round++) {
    await playRound(won.a, won.gameId, 3);
    await playRound(won.b, won.gameId, 0);
  }
  const forA = await (await won.a.api.get(`/api/games/${won.gameId}`)).json();
  expect(forA).toMatchObject({
    status: "finished",
    endReason: "completed",
    winnerId: won.a.id,
    currentTurnPlayerId: null,
    perspective: "won",
  });
  expect(forA.finishedAt).not.toBeNull();
  expect(forA.players.map((p: { score: number }) => p.score)).toEqual([12, 0]);
  const forB = await (await won.b.api.get(`/api/games/${won.gameId}`)).json();
  expect(forB.perspective).toBe("lost");
  expect((await won.a.api.get(`/api/games/${won.gameId}/turn`)).status()).toBe(409);

  // equal scores -> draw, winnerId null
  const draw = await startedGame(playwright, baseURL);
  for (let round = 1; round <= 4; round++) {
    await playRound(draw.a, draw.gameId, round % 2);
    await playRound(draw.b, draw.gameId, 1 - (round % 2));
  }
  const drawn = await (await draw.b.api.get(`/api/games/${draw.gameId}`)).json();
  expect(drawn).toMatchObject({ status: "finished", endReason: "completed", winnerId: null, perspective: "draw" });
  expect(drawn.players.map((p: { score: number }) => p.score)).toEqual([2, 2]);
  const summary = (await (await draw.a.api.get("/api/games")).json()).find((g: { id: number }) => g.id === draw.gameId);
  expect(summary).toMatchObject({ perspective: "draw", myScore: 2, opponentScore: 2 });
});
