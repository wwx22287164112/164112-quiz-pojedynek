import { expect, test } from "@playwright/test";
import { newPlayer, type TestPlayer } from "../helpers/players";

const players: TestPlayer[] = [];
test.afterEach(async () => {
  for (const p of players.splice(0)) await p.api.dispose();
});

async function createGame(p: TestPlayer): Promise<{ id: number; code: string }> {
  const response = await p.api.post("/api/games", { data: { mode: "duel", categoryId: null } });
  expect(response.status()).toBe(201);
  return response.json();
}

test("admin widzi grę na /admin/gry, filtruje po statusie i anuluje ją przez modal", async ({ page, playwright, baseURL }) => {
  const a = await newPlayer(playwright, baseURL, "Ala");
  const b = await newPlayer(playwright, baseURL, "Bolek");
  players.push(a, b);
  const waiting = await createGame(a);
  const running = await createGame(b);
  expect((await a.api.post("/api/games/join", { data: { code: running.code } })).status()).toBe(200);

  await page.request.post("/api/admin/login", { data: { password: process.env.ADMIN_PASSWORD } });
  await page.goto("/admin/gry");
  await expect(page.getByRole("heading", { name: "Gry" })).toBeVisible();

  const runningRow = page.getByRole("row").filter({ hasText: running.code });
  await expect(runningRow).toContainText(a.nick);
  await expect(runningRow).toContainText(b.nick);
  await expect(runningRow).toContainText("W trakcie");

  // status filter: only waiting games
  await page.getByLabel("Status").selectOption({ label: "Oczekujące" });
  const waitingRow = page.getByRole("row").filter({ hasText: waiting.code });
  await expect(waitingRow).toContainText("Oczekuje");
  await expect(runningRow).toHaveCount(0);

  // cancelling asks for confirmation; going back changes nothing
  await waitingRow.getByRole("button", { name: "Anuluj" }).click();
  const modal = page.getByRole("dialog");
  await expect(modal).toContainText(waiting.code);
  await modal.getByRole("button", { name: "Wróć" }).click();
  await expect(modal).toBeHidden();
  await expect(waitingRow).toContainText("Oczekuje");

  await waitingRow.getByRole("button", { name: "Anuluj" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Anuluj grę" }).click();
  await expect(page.getByText("Anulowano grę")).toBeVisible();
  // the cancelled game left the "waiting" filter; it shows up under "Anulowane" without the button
  await expect(waitingRow).toHaveCount(0);
  await page.getByLabel("Status").selectOption({ label: "Anulowane" });
  await expect(waitingRow).toContainText("Anulowana");
  await expect(waitingRow.getByRole("button", { name: "Anuluj" })).toHaveCount(0);
});

test("/admin/gry bez logowania przekierowuje na logowanie", async ({ page }) => {
  await page.goto("/admin/gry");
  await expect(page).toHaveURL(/\/admin\/logowanie\?next=%2Fadmin%2Fgry/);
});
