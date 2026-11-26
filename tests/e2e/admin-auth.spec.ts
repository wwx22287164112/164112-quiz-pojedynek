import { expect, test } from "@playwright/test";

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD!;

test("API admina bez ciasteczka zwraca 401", async ({ request }) => {
  const response = await request.get("/api/admin/questions");
  expect(response.status()).toBe(401);
  expect(await response.json()).toEqual({ error: "Brak sesji admina" });
});

test("logowanie admina złym hasłem zwraca 401", async ({ request }) => {
  const response = await request.post("/api/admin/login", { data: { password: "zle-haslo" } });
  expect(response.status()).toBe(401);
  expect(await response.json()).toEqual({ error: "Nieprawidłowe hasło" });
});

test("logowanie admina bez hasła zwraca 400 z details", async ({ request }) => {
  const response = await request.post("/api/admin/login", { data: {} });
  expect(response.status()).toBe(400);
  expect((await response.json()).details).toHaveProperty("password");
});

test("po zalogowaniu API admina jest dostępne, a ciasteczko ma httpOnly i sameSite=lax", async ({
  request,
}) => {
  const response = await request.post("/api/admin/login", { data: { password: ADMIN_PASSWORD } });
  expect(response.status()).toBe(200);
  const setCookie = response.headers()["set-cookie"];
  expect(setCookie).toMatch(/^admin=/);
  expect(setCookie).toMatch(/HttpOnly/i);
  expect(setCookie).toMatch(/SameSite=lax/i);

  // the cookie is now stored in this request context
  const guarded = await request.get("/api/admin/questions");
  expect(guarded.status()).not.toBe(401);
});

test("po wylogowaniu API admina znów zwraca 401", async ({ request }) => {
  await request.post("/api/admin/login", { data: { password: ADMIN_PASSWORD } });
  const logout = await request.post("/api/admin/logout");
  expect(logout.status()).toBe(200);

  const guarded = await request.get("/api/admin/questions");
  expect(guarded.status()).toBe(401);
});

test("strona admina bez sesji przekierowuje na logowanie, a po zalogowaniu wraca", async ({ page }) => {
  await page.goto("/admin/pytania");
  await expect(page).toHaveURL(/\/admin\/logowanie/);
  await expect(page.getByRole("heading", { name: "Logowanie admina" })).toBeVisible();

  await page.getByLabel("Hasło").fill("zle-haslo");
  await page.getByRole("button", { name: "Zaloguj" }).click();
  await expect(page.getByText("Nieprawidłowe hasło")).toBeVisible();

  await page.getByLabel("Hasło").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Zaloguj" }).click();
  await expect(page).toHaveURL(/\/admin\/pytania$/);
});

test("pusty formularz logowania pokazuje błąd przy polu", async ({ page }) => {
  await page.goto("/admin/logowanie");
  await page.getByRole("button", { name: "Zaloguj" }).click();
  await expect(page.getByText("Podaj hasło")).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/logowanie/);
});

test("admin wylogowuje się przyciskiem w Navbarze", async ({ page }) => {
  await page.goto("/admin/logowanie");
  await expect(page.getByRole("button", { name: "Wyloguj" })).toBeHidden();
  await page.getByLabel("Hasło").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Zaloguj" }).click();
  await expect(page).toHaveURL(/\/admin\/pytania$/);

  await page.getByRole("button", { name: "Wyloguj" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("button", { name: "Wyloguj" })).toBeHidden();

  await page.goto("/admin/pytania");
  await expect(page).toHaveURL(/\/admin\/logowanie/);
});
