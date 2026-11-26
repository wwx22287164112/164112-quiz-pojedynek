import { expect, test, type Page } from "@playwright/test";
import { createCategoryWithQuestions } from "../helpers/db";
import { loginPage } from "../helpers/players";

async function categoryId(page: Page, name: string) {
  const categories: { id: number; name: string }[] = await (await page.request.get("/api/categories")).json();
  return categories.find((c) => c.name === name)!.id;
}

test("gracz tworzy grę, drugi dołącza kodem, a twórca widzi swoją turę", async ({ page, browser }) => {
  const creator = await loginPage(page, "Tworca");
  await page.goto("/gry");
  await page.getByLabel("Kategoria").selectOption(String(await categoryId(page, "Geografia")));
  await page.getByRole("button", { name: "Utwórz grę" }).click();

  await expect(page).toHaveURL(/\/gry\/\d+$/);
  await expect(page.getByText("Czeka na przeciwnika")).toBeVisible();
  const code = (await page.getByTestId("game-code").textContent())!.trim();
  expect(code).toMatch(/^[A-Z2-9]{6}$/);
  await page.getByRole("button", { name: "Kopiuj" }).click();
  await expect(page.getByText("Skopiowano kod")).toBeVisible();

  // the second player in a separate browser context (own cookies)
  const otherContext = await browser.newContext();
  const other = await otherContext.newPage();
  await loginPage(other, "Gosc");
  await other.goto("/gry");
  await other.getByLabel("Kod gry").fill(code.toLowerCase());
  await other.getByRole("button", { name: "Dołącz" }).click();
  await expect(other).toHaveURL(page.url());
  await expect(other.getByText(`Czeka na ${creator.nick}`)).toBeVisible();
  await otherContext.close();

  // the creator's lobby polls every 5 s and notices the start of the game
  await expect(page.getByText("Twoja tura")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId("game-code")).toHaveCount(0);

  await page.goto("/gry");
  await expect(page.getByTestId("game-card").first()).toContainText("Twoja tura");
});

test("kategoria z za małą pulą pytań jest wyłączona z adnotacją", async ({ page }) => {
  await loginPage(page);
  const small = createCategoryWithQuestions(3);
  await page.goto("/gry");
  const option = page.locator(`#category option[value="${small.id}"]`);
  await expect(option).toBeDisabled();
  await expect(option).toContainText("za mało pytań");
  await expect(page.locator('#category option[value="mixed"]')).toBeEnabled();
});

test("błędny kod przy dołączaniu pokazuje komunikat", async ({ page }) => {
  await loginPage(page);
  await page.goto("/gry");
  await page.getByLabel("Kod gry").fill("ZZZZZZ");
  await page.getByRole("button", { name: "Dołącz" }).click();
  await expect(page.getByText("Nie ma gry o takim kodzie")).toBeVisible();

  await page.getByLabel("Kod gry").fill("ABC");
  await page.getByRole("button", { name: "Dołącz" }).click();
  await expect(page.getByText("Kod gry ma 6 znaków")).toBeVisible();
});

test("lista gier odświeża się przyciskiem Odśwież", async ({ page }) => {
  await loginPage(page);
  await page.goto("/gry");
  await expect(page.getByText("Nie masz jeszcze żadnych gier")).toBeVisible();

  const response = await page.request.post("/api/games", { data: { mode: "duel", categoryId: null } });
  const game = await response.json();
  await page.getByRole("button", { name: "Odśwież" }).click();
  const card = page.getByTestId("game-card");
  await expect(card).toHaveCount(1);
  await expect(card).toContainText("Mieszane");
  await expect(card).toContainText("Czeka na przeciwnika");
  await expect(card).toContainText(game.code);

  await card.getByRole("link").click();
  await expect(page).toHaveURL(`/gry/${game.id}`);
});

test("twórca anuluje czekanie na przeciwnika po potwierdzeniu w modalu", async ({ page }) => {
  await loginPage(page);
  const game = await (await page.request.post("/api/games", { data: { mode: "duel", categoryId: null } })).json();
  await page.goto(`/gry/${game.id}`);

  await page.getByRole("button", { name: "Anuluj czekanie na przeciwnika" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Anuluj grę" }).click();

  await expect(page.getByText("Anulowana")).toBeVisible();
  await expect(page.getByRole("button", { name: "Anuluj czekanie na przeciwnika" })).toHaveCount(0);
  await expect(page.getByTestId("game-code")).toHaveCount(0);
});

test("strona gier bez nicku odsyła na stronę główną", async ({ page }) => {
  await page.goto("/gry");
  await expect(page.getByText("Najpierw podaj swój nick")).toBeVisible();
  await expect(page.getByRole("link", { name: "Podaj nick" })).toHaveAttribute("href", "/");
});
