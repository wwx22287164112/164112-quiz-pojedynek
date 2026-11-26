import { expect, test } from "@playwright/test";
import { createCategoryWithQuestions } from "../helpers/db";
import { newPlayer, type TestPlayer } from "../helpers/players";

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

test("POST /surrender poza swoją turą kończy grę wygraną przeciwnika", async ({ playwright, baseURL }) => {
  const { a, b, gameId } = await startedGame(playwright, baseURL);

  // b gives up while it is a's turn
  const response = await b.api.post(`/api/games/${gameId}/surrender`);
  expect(response.status()).toBe(200);
  const game = await response.json();
  expect(game).toMatchObject({
    status: "finished",
    endReason: "surrender",
    winnerId: a.id,
    currentTurnPlayerId: null,
    perspective: "lost",
  });
  expect(game.finishedAt).not.toBeNull();
  expect(game.players.find((p: { id: number }) => p.id === b.id).status).toBe("surrendered");
  expect(game.players.find((p: { id: number }) => p.id === a.id).status).toBe("active");

  const seenByWinner = await (await a.api.get(`/api/games/${gameId}`)).json();
  expect(seenByWinner.perspective).toBe("won");
});

test("POST /surrender zwraca 409, gdy gra nie jest w toku", async ({ playwright, baseURL }) => {
  const { a, b, gameId } = await startedGame(playwright, baseURL);
  expect((await a.api.post(`/api/games/${gameId}/surrender`)).status()).toBe(200);

  const again = await b.api.post(`/api/games/${gameId}/surrender`);
  expect(again.status()).toBe(409);
  expect((await again.json()).error).toBeTruthy();

  // a game still waiting for an opponent cannot be surrendered either
  const category = createCategoryWithQuestions(12);
  const waiting = await (await a.api.post("/api/games", { data: { mode: "duel", categoryId: category.id } })).json();
  expect((await a.api.post(`/api/games/${waiting.id}/surrender`)).status()).toBe(409);
});

test("POST /surrender zwraca 403 dla gracza spoza gry, 404 dla nieistniejącej gry i 401 bez sesji", async ({
  playwright,
  baseURL,
}) => {
  const { gameId } = await startedGame(playwright, baseURL);
  const stranger = await player(playwright, baseURL, "Obcy");

  expect((await stranger.api.post(`/api/games/${gameId}/surrender`)).status()).toBe(403);
  expect((await stranger.api.post(`/api/games/999999/surrender`)).status()).toBe(404);

  const anonymous = await playwright.request.newContext({ baseURL });
  expect((await anonymous.post(`/api/games/${gameId}/surrender`)).status()).toBe(401);
  await anonymous.dispose();
});
