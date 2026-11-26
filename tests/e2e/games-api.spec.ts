import { expect, test } from "@playwright/test";
import { createCategoryWithQuestions, distinctQuestionsInGame } from "../helpers/db";
import { newPlayer, type TestPlayer } from "../helpers/players";

// 6 characters: capital letters and digits without 0 O 1 I L (PLAN section 6)
const CODE_PATTERN = /^[A-HJKMNP-Z2-9]{6}$/;

const players: TestPlayer[] = [];
test.afterEach(async () => {
  for (const p of players.splice(0)) await p.api.dispose();
});

async function player(playwright: Parameters<typeof newPlayer>[0], baseURL: string | undefined, prefix?: string) {
  const p = await newPlayer(playwright, baseURL, prefix);
  players.push(p);
  return p;
}

async function geografiaId(p: TestPlayer) {
  const categories: { id: number; name: string }[] = await (await p.api.get("/api/categories")).json();
  return categories.find((c) => c.name === "Geografia")!.id;
}

async function createGame(p: TestPlayer, categoryId: number | null) {
  const response = await p.api.post("/api/games", { data: { mode: "duel", categoryId } });
  expect(response.status()).toBe(201);
  return response.json();
}

test("GET /api/categories zwraca aktywne kategorie z liczbą aktywnych pytań", async ({ playwright, baseURL }) => {
  const a = await player(playwright, baseURL);
  const small = createCategoryWithQuestions(2);
  const response = await a.api.get("/api/categories");
  expect(response.status()).toBe(200);
  const categories = await response.json();
  expect(categories).toContainEqual({ id: small.id, name: small.name, questionCount: 2 });
  const geografia = categories.find((c: { name: string }) => c.name === "Geografia");
  expect(geografia.questionCount).toBeGreaterThanOrEqual(12);
});

test("API gier bez ciasteczka gracza zwraca 401", async ({ request }) => {
  expect((await request.get("/api/categories")).status()).toBe(401);
  expect((await request.get("/api/games")).status()).toBe(401);
  expect((await request.post("/api/games", { data: { mode: "duel", categoryId: null } })).status()).toBe(401);
  expect((await request.post("/api/games/join", { data: { code: "ABCDEF" } })).status()).toBe(401);
});

test("utworzenie gry zwraca 201, kod i status waiting", async ({ playwright, baseURL }) => {
  const a = await player(playwright, baseURL, "Tworca");
  const game = await createGame(a, await geografiaId(a));
  expect(game.code).toMatch(CODE_PATTERN);
  expect(game).toMatchObject({ mode: "duel", status: "waiting", categoryName: "Geografia", perspective: "waiting" });
  expect(game.players).toEqual([expect.objectContaining({ id: a.id, nick: a.nick, seat: 0 })]);
});

test("gra Mieszane ma kategorię null", async ({ playwright, baseURL }) => {
  const a = await player(playwright, baseURL);
  const game = await createGame(a, null);
  expect(game).toMatchObject({ categoryId: null, categoryName: "Mieszane" });
});

test("utworzenie gry przy mniej niż 12 pytaniach w puli zwraca 400", async ({ playwright, baseURL }) => {
  const a = await player(playwright, baseURL);
  const small = createCategoryWithQuestions(11);
  const response = await a.api.post("/api/games", { data: { mode: "duel", categoryId: small.id } });
  expect(response.status()).toBe(400);
  expect((await response.json()).error).toContain("12");
});

test("niepoprawne dane nowej gry zwracają 400 z details", async ({ playwright, baseURL }) => {
  const a = await player(playwright, baseURL);
  const response = await a.api.post("/api/games", { data: { mode: "battle_royale", categoryId: "x" } });
  expect(response.status()).toBe(400);
  const body = await response.json();
  expect(body.details).toHaveProperty("mode");
  expect(body.details).toHaveProperty("categoryId");

  const unknownCategory = await a.api.post("/api/games", { data: { mode: "duel", categoryId: 999999 } });
  expect(unknownCategory.status()).toBe(400);
});

test("dołączenie kodem startuje grę z 4 rundami po 3 różne pytania i turą twórcy", async ({ playwright, baseURL }) => {
  const a = await player(playwright, baseURL, "Tworca");
  const b = await player(playwright, baseURL, "Gosc");
  const game = await createGame(a, await geografiaId(a));

  // the code is accepted in lower case too
  const response = await b.api.post("/api/games/join", { data: { code: game.code.toLowerCase() } });
  expect(response.status()).toBe(200);
  const joined = await response.json();
  expect(joined).toMatchObject({
    id: game.id,
    status: "in_progress",
    currentTurnPlayerId: a.id,
    perspective: "opponent_turn",
  });
  expect(joined.startedAt).not.toBeNull();
  expect(joined.players.map((p: { id: number; seat: number }) => [p.id, p.seat])).toEqual([
    [a.id, 0],
    [b.id, 1],
  ]);
  type Round = { number: number; questions: { position: number }[] };
  expect(joined.rounds.map((r: Round) => [r.number, r.questions.map((q) => q.position)])).toEqual([
    [1, [1, 2, 3]],
    [2, [1, 2, 3]],
    [3, [1, 2, 3]],
    [4, [1, 2, 3]],
  ]);
  // the question ids are not exposed before answering, so check that they differ in the database
  expect(distinctQuestionsInGame(game.id)).toBe(12);

  const forCreator = await (await a.api.get(`/api/games/${game.id}`)).json();
  expect(forCreator.perspective).toBe("your_turn");
});

test("błędy dołączania: nieznany kod 404, własna gra 409, gra pełna 409", async ({ playwright, baseURL }) => {
  const a = await player(playwright, baseURL);
  const b = await player(playwright, baseURL);
  const c = await player(playwright, baseURL);
  const game = await createGame(a, null);

  const unknown = await b.api.post("/api/games/join", { data: { code: "ZZZZZZ" } });
  expect(unknown.status()).toBe(404);
  expect(await unknown.json()).toHaveProperty("error");

  expect((await a.api.post("/api/games/join", { data: { code: game.code } })).status()).toBe(409);
  expect((await b.api.post("/api/games/join", { data: { code: game.code } })).status()).toBe(200);
  expect((await c.api.post("/api/games/join", { data: { code: game.code } })).status()).toBe(409);
  // joining again the game you are already in is also a conflict
  expect((await b.api.post("/api/games/join", { data: { code: game.code } })).status()).toBe(409);

  const invalid = await b.api.post("/api/games/join", { data: { code: "" } });
  expect(invalid.status()).toBe(400);
  expect((await invalid.json()).details).toHaveProperty("code");
});

test("anulowanie: tylko twórca (403), tylko waiting (409)", async ({ playwright, baseURL }) => {
  const a = await player(playwright, baseURL);
  const b = await player(playwright, baseURL);
  const waiting = await createGame(a, null);

  expect((await b.api.post(`/api/games/${waiting.id}/cancel`)).status()).toBe(403);
  const cancelled = await a.api.post(`/api/games/${waiting.id}/cancel`);
  expect(cancelled.status()).toBe(200);
  expect(await cancelled.json()).toMatchObject({
    status: "cancelled",
    endReason: "cancelled_by_creator",
    winnerId: null,
    currentTurnPlayerId: null,
    perspective: "cancelled",
  });
  // a cancelled game can be neither cancelled again nor joined
  expect((await a.api.post(`/api/games/${waiting.id}/cancel`)).status()).toBe(409);
  expect((await b.api.post("/api/games/join", { data: { code: waiting.code } })).status()).toBe(409);

  const started = await createGame(a, null);
  await b.api.post("/api/games/join", { data: { code: started.code } });
  expect((await a.api.post(`/api/games/${started.id}/cancel`)).status()).toBe(409);
  expect((await a.api.post("/api/games/999999/cancel")).status()).toBe(404);
});

test("GET /api/games zwraca moje gry ze statusem z mojej perspektywy", async ({ playwright, baseURL }) => {
  const a = await player(playwright, baseURL);
  const b = await player(playwright, baseURL);
  const lobby = await createGame(a, null);
  const started = await createGame(a, null);
  await b.api.post("/api/games/join", { data: { code: started.code } });

  const mine = await (await a.api.get("/api/games")).json();
  expect(mine.map((g: { id: number }) => g.id)).toEqual([started.id, lobby.id]); // newest first
  expect(mine[0]).toMatchObject({ perspective: "your_turn", opponentNick: b.nick, code: started.code });
  expect(mine[1]).toMatchObject({ perspective: "waiting", opponentNick: null });

  const theirs = await (await b.api.get("/api/games")).json();
  expect(theirs).toHaveLength(1);
  expect(theirs[0]).toMatchObject({ id: started.id, perspective: "opponent_turn", opponentNick: a.nick });
});

test("GET /api/games/:id: 404 dla nieistniejącej gry, 403 dla cudzej", async ({ playwright, baseURL }) => {
  const a = await player(playwright, baseURL);
  const outsider = await player(playwright, baseURL);
  const game = await createGame(a, null);
  expect((await a.api.get(`/api/games/${game.id}`)).status()).toBe(200);
  expect((await outsider.api.get(`/api/games/${game.id}`)).status()).toBe(403);
  expect((await a.api.get("/api/games/999999")).status()).toBe(404);
  expect((await a.api.get("/api/games/abc")).status()).toBe(404);
});
