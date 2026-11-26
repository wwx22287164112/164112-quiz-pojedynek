import { expect, test, type APIRequestContext } from "@playwright/test";
import { newPlayer, type TestPlayer } from "../helpers/players";

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD!;

type AdminGameRow = {
  id: number;
  code: string;
  status: string;
  endReason: string | null;
  winnerId: number | null;
  players: { id: number; nick: string; seat: number; score: number }[];
  lastActivityAt: string;
};
type Paged<T> = { items: T[]; page: number; pageSize: number; total: number; totalPages: number };

const players: TestPlayer[] = [];
test.afterEach(async () => {
  for (const p of players.splice(0)) await p.api.dispose();
});

async function player(playwright: Parameters<typeof newPlayer>[0], baseURL: string | undefined, prefix?: string) {
  const p = await newPlayer(playwright, baseURL, prefix);
  players.push(p);
  return p;
}

async function loginAdmin(request: APIRequestContext) {
  const response = await request.post("/api/admin/login", { data: { password: ADMIN_PASSWORD } });
  expect(response.status()).toBe(200);
}

async function createGame(p: TestPlayer): Promise<{ id: number; code: string }> {
  const response = await p.api.post("/api/games", { data: { mode: "duel", categoryId: null } });
  expect(response.status()).toBe(201);
  return response.json();
}

async function joinGame(p: TestPlayer, code: string) {
  const response = await p.api.post("/api/games/join", { data: { code } });
  expect(response.status()).toBe(200);
}

async function listGames(request: APIRequestContext, query = ""): Promise<Paged<AdminGameRow>> {
  const response = await request.get(`/api/admin/games${query}`);
  expect(response.status()).toBe(200);
  return response.json();
}

test("API gier admina bez ciasteczka admina zwraca 401", async ({ request }) => {
  expect((await request.get("/api/admin/games")).status()).toBe(401);
  expect((await request.post("/api/admin/games/1/cancel")).status()).toBe(401);
});

test("lista gier admina pokazuje najnowszą grę z kodem, graczami i statusem", async ({ request, playwright, baseURL }) => {
  const a = await player(playwright, baseURL, "Adam");
  const b = await player(playwright, baseURL, "Basia");
  const game = await createGame(a);
  await joinGame(b, game.code);
  await loginAdmin(request);

  const list = await listGames(request);
  expect(list).toMatchObject({ page: 1, pageSize: 10 });
  expect(list.items[0]).toMatchObject({ id: game.id, code: game.code, status: "in_progress", endReason: null });
  expect(list.items[0].players.map((p) => p.nick)).toEqual([a.nick, b.nick]);
  expect(list.items[0].lastActivityAt).toEqual(expect.any(String));
});

test("filtr statusu i stronicowanie listy gier admina", async ({ request, playwright, baseURL }) => {
  const a = await player(playwright, baseURL);
  const created: number[] = [];
  for (let i = 0; i < 11; i++) created.push((await createGame(a)).id);
  await loginAdmin(request);

  const page1 = await listGames(request, "?status=waiting&page=1");
  expect(page1.items).toHaveLength(10);
  expect(page1.items.every((g) => g.status === "waiting")).toBe(true);
  expect(page1.total).toBeGreaterThanOrEqual(11);
  expect(page1.totalPages).toBe(Math.ceil(page1.total / 10));
  // newest first: the last 10 created games fill page 1
  expect(page1.items.map((g) => g.id)).toEqual(created.slice(1).reverse());

  const page2 = await listGames(request, "?status=waiting&page=2");
  expect(page2.page).toBe(2);
  expect(page2.items[0].id).toBe(created[0]);

  const inProgress = await listGames(request, "?status=in_progress");
  expect(inProgress.items.every((g) => g.status === "in_progress")).toBe(true);
  expect(inProgress.items.some((g) => created.includes(g.id))).toBe(false);
});

test("niepoprawny filtr lub strona listy gier admina zwraca 400", async ({ request }) => {
  await loginAdmin(request);
  expect((await request.get("/api/admin/games?status=grane")).status()).toBe(400);
  expect((await request.get("/api/admin/games?page=0")).status()).toBe(400);
  expect((await request.get("/api/admin/games?page=abc")).status()).toBe(400);
});

test("admin anuluje grę trwającą: cancelled, cancelled_by_admin, brak zwycięzcy", async ({ request, playwright, baseURL }) => {
  const a = await player(playwright, baseURL);
  const b = await player(playwright, baseURL);
  const game = await createGame(a);
  await joinGame(b, game.code);
  await loginAdmin(request);

  const response = await request.post(`/api/admin/games/${game.id}/cancel`);
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({
    id: game.id,
    status: "cancelled",
    endReason: "cancelled_by_admin",
    winnerId: null,
  });

  // the players see the game as cancelled
  const seenByPlayer = await (await a.api.get(`/api/games/${game.id}`)).json();
  expect(seenByPlayer).toMatchObject({ status: "cancelled", perspective: "cancelled", winnerId: null });
});

test("admin anuluje grę oczekującą, a ponowne anulowanie zwraca 409", async ({ request, playwright, baseURL }) => {
  const a = await player(playwright, baseURL);
  const game = await createGame(a);
  await loginAdmin(request);

  const first = await request.post(`/api/admin/games/${game.id}/cancel`);
  expect(first.status()).toBe(200);
  expect(await first.json()).toMatchObject({ status: "cancelled", endReason: "cancelled_by_admin" });

  const second = await request.post(`/api/admin/games/${game.id}/cancel`);
  expect(second.status()).toBe(409);
  expect((await second.json()).error).toEqual(expect.any(String));
});

test("anulowanie gry zakończonej przez twórcę zwraca 409", async ({ request, playwright, baseURL }) => {
  const a = await player(playwright, baseURL);
  const game = await createGame(a);
  expect((await a.api.post(`/api/games/${game.id}/cancel`)).status()).toBe(200);
  await loginAdmin(request);

  const response = await request.post(`/api/admin/games/${game.id}/cancel`);
  expect(response.status()).toBe(409);
  const list = await listGames(request, "?status=cancelled");
  expect(list.items.find((g) => g.id === game.id)?.endReason).toBe("cancelled_by_creator");
});

test("anulowanie nieistniejącej gry przez admina zwraca 404", async ({ request }) => {
  await loginAdmin(request);
  expect((await request.post("/api/admin/games/999999/cancel")).status()).toBe(404);
  expect((await request.post("/api/admin/games/abc/cancel")).status()).toBe(404);
});
