import { expect, test } from "@playwright/test";

// Unique nick per test: the database is shared by the whole run.
function uniqueNick(prefix = "gracz") {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
}

test("utworzenie gracza zwraca 201 i ustawia ciasteczko player", async ({ request }) => {
  const nick = uniqueNick();
  const response = await request.post("/api/players", { data: { nick } });
  expect(response.status()).toBe(201);
  expect(await response.json()).toMatchObject({ nick });

  const setCookie = response.headers()["set-cookie"];
  expect(setCookie).toMatch(/^player=/);
  expect(setCookie).toMatch(/HttpOnly/i);
  expect(setCookie).toMatch(/SameSite=lax/i);
  expect(setCookie).toMatch(/Max-Age=31536000/);
});

test("zajęty nick zwraca 409 bez względu na wielkość liter", async ({ request }) => {
  const nick = uniqueNick("Ala");
  expect((await request.post("/api/players", { data: { nick } })).status()).toBe(201);

  const response = await request.post("/api/players", { data: { nick: nick.toUpperCase() } });
  expect(response.status()).toBe(409);
  expect(await response.json()).toHaveProperty("error");
});

test("niepoprawny nick zwraca 400 z details", async ({ request }) => {
  for (const nick of ["ab", "a".repeat(21), "zły nick!", ""]) {
    const response = await request.post("/api/players", { data: { nick } });
    expect(response.status(), nick).toBe(400);
    const body = await response.json();
    expect(body.details).toHaveProperty("nick");
  }
  const noBody = await request.post("/api/players");
  expect(noBody.status()).toBe(400);
});

test("GET /api/players/me bez ciasteczka zwraca 401", async ({ playwright, baseURL }) => {
  const fresh = await playwright.request.newContext({ baseURL });
  const response = await fresh.get("/api/players/me");
  expect(response.status()).toBe(401);
  await fresh.dispose();
});

test("GET /api/players/me z podrobionym ciasteczkiem zwraca 401", async ({ playwright, baseURL }) => {
  const fresh = await playwright.request.newContext({
    baseURL,
    extraHTTPHeaders: { cookie: "player=1.podrobiony" },
  });
  expect((await fresh.get("/api/players/me")).status()).toBe(401);
  await fresh.dispose();
});

test("GET /api/players/me po utworzeniu gracza zwraca jego nick", async ({ request }) => {
  const nick = uniqueNick("Ja");
  await request.post("/api/players", { data: { nick } });
  const response = await request.get("/api/players/me");
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ nick });
});
