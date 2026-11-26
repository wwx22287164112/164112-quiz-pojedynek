import { expect, test } from "@playwright/test";
import { createCategoryWithQuestions, moveGameBack } from "../helpers/db";
import { newPlayer, type TestPlayer } from "../helpers/players";

// Lazy expiry (PLAN section 6): no cron, a game is expired when it is read. The tests move
// createdAt / lastActivityAt back in test.db; .env.test: LOBBY_EXPIRY_MINUTES=15, GAME_EXPIRY_HOURS=72.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const players: TestPlayer[] = [];
test.afterEach(async () => {
  for (const p of players.splice(0)) await p.api.dispose();
});

async function player(playwright: Parameters<typeof newPlayer>[0], baseURL: string | undefined, prefix?: string) {
  const p = await newPlayer(playwright, baseURL, prefix);
  players.push(p);
  return p;
}

async function createLobby(p: TestPlayer) {
  const category = createCategoryWithQuestions(12);
  const response = await p.api.post("/api/games", { data: { mode: "duel", categoryId: category.id } });
  expect(response.status()).toBe(201);
  return response.json() as Promise<{ id: number; code: string }>;
}

test("lobby po 15 min od utworzenia wygasa przy odczycie: expired, lobby_timeout, brak zwycięzcy", async ({
  playwright,
  baseURL,
}) => {
  const a = await player(playwright, baseURL, "Tworca");
  const game = await createLobby(a);
  moveGameBack(game.id, { createdAt: new Date(Date.now() - 16 * MINUTE) });

  const response = await a.api.get(`/api/games/${game.id}`);
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body.status).toBe("expired");
  expect(body.endReason).toBe("lobby_timeout");
  expect(body.winnerId).toBeNull();
  expect(body.perspective).toBe("expired");
  expect(body.expiresInSeconds).toBeNull();
});

test("gra bez ruchu przez 72 h wygasa: expired, turn_timeout, walkower dla gracza bez tury", async ({
  playwright,
  baseURL,
}) => {
  const a = await player(playwright, baseURL, "Tworca");
  const b = await player(playwright, baseURL, "Gosc");
  const game = await createLobby(a);
  expect((await b.api.post("/api/games/join", { data: { code: game.code } })).status()).toBe(200);

  // 71 h without a move: still running
  moveGameBack(game.id, { lastActivityAt: new Date(Date.now() - 71 * HOUR) });
  const running = await (await b.api.get(`/api/games/${game.id}`)).json();
  expect(running.status).toBe("in_progress");
  expect(running.expiresInSeconds).toBeGreaterThan(50 * 60);
  expect(running.expiresInSeconds).toBeLessThanOrEqual(60 * 60);

  // 73 h: the creator (on turn since the start) loses by walkover
  moveGameBack(game.id, { lastActivityAt: new Date(Date.now() - 73 * HOUR) });
  const expired = await (await b.api.get(`/api/games/${game.id}`)).json();
  expect(expired.status).toBe("expired");
  expect(expired.endReason).toBe("turn_timeout");
  expect(expired.winnerId).toBe(b.id);
  expect(expired.currentTurnPlayerId).toBeNull();
  expect(expired.perspective).toBe("won");

  const forCreator = await (await a.api.get(`/api/games/${game.id}`)).json();
  expect(forCreator.perspective).toBe("lost");
  expect((await a.api.get(`/api/games/${game.id}/turn`)).status()).toBe(409);
});

test("wygasłe lobby: dołączenie kodem zwraca 409, lista gier i lista admina pokazują expired", async ({
  playwright,
  baseURL,
}) => {
  const a = await player(playwright, baseURL, "Tworca");
  const b = await player(playwright, baseURL, "Gosc");

  const listed = await createLobby(a);
  moveGameBack(listed.id, { createdAt: new Date(Date.now() - 16 * MINUTE) });
  const myGames = await (await a.api.get("/api/games")).json();
  expect(myGames.find((g: { id: number }) => g.id === listed.id).status).toBe("expired");

  const joined = await createLobby(a);
  moveGameBack(joined.id, { createdAt: new Date(Date.now() - 16 * MINUTE) });
  expect((await b.api.post("/api/games/join", { data: { code: joined.code } })).status()).toBe(409);

  const forAdmin = await createLobby(a);
  moveGameBack(forAdmin.id, { createdAt: new Date(Date.now() - 16 * MINUTE) });
  const admin = await playwright.request.newContext({ baseURL });
  try {
    await admin.post("/api/admin/login", { data: { password: process.env.ADMIN_PASSWORD } });
    const page = await (await admin.get("/api/admin/games?status=expired")).json();
    expect(page.items.some((g: { id: number }) => g.id === forAdmin.id)).toBe(true);
  } finally {
    await admin.dispose();
  }
});

test("admin nie może anulować gry, która właśnie wygasła", async ({ playwright, baseURL }) => {
  const a = await player(playwright, baseURL, "Tworca");
  const game = await createLobby(a);
  moveGameBack(game.id, { createdAt: new Date(Date.now() - 16 * MINUTE) });
  const admin = await playwright.request.newContext({ baseURL });
  try {
    await admin.post("/api/admin/login", { data: { password: process.env.ADMIN_PASSWORD } });
    expect((await admin.post(`/api/admin/games/${game.id}/cancel`)).status()).toBe(409);
  } finally {
    await admin.dispose();
  }
  const body = await (await a.api.get(`/api/games/${game.id}`)).json();
  expect(body.endReason).toBe("lobby_timeout");
});
