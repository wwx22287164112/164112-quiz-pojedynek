import { expect, test, type Page } from "@playwright/test";
import { createCategoryWithQuestions } from "../helpers/db";
import { loginPage } from "../helpers/players";

// The category from createCategoryWithQuestions has answers "a", "b", "c", "d" with "a" correct,
// so a player can answer right ("a") or wrong ("b") on purpose.

/** Plays one whole turn (3 questions) from the game screen and comes back to it. */
async function playTurn(page: Page, round: number, pick: "a" | "b", options: { reloadAfterFirst?: boolean } = {}) {
  await page.getByRole("link", { name: "Zagraj turę" }).click();
  await expect(page).toHaveURL(/\/gry\/\d+\/tura$/);
  for (let position = 1; position <= 3; position++) {
    await expect(page.getByText(`Runda ${round}, pytanie ${position} z 3`)).toBeVisible();
    await page.getByRole("button", { name: pick, exact: true }).click();
    // the correct answer is highlighted in green, a wrong choice in red
    await expect(page.getByRole("button", { name: "a", exact: true })).toHaveClass(/btn-success/);
    if (pick === "b") await expect(page.getByRole("button", { name: "b", exact: true })).toHaveClass(/btn-danger/);
    await expect(page.getByText(pick === "a" ? "Dobrze!" : "Źle!")).toBeVisible();
    if (position === 1 && options.reloadAfterFirst) {
      // a refresh continues the turn with the next unanswered question
      await page.reload();
      continue;
    }
    await page.getByRole("button", { name: "Dalej" }).click();
  }
  await expect(page.getByRole("heading", { name: `Podsumowanie rundy ${round}` })).toBeVisible();
  await expect(page.getByTestId("round-summary")).toContainText(pick === "a" ? "3 z 3" : "0 z 3");
  await page.getByRole("link", { name: "Wróć do gry" }).click();
  await expect(page).toHaveURL(/\/gry\/\d+$/);
}

test("pełny pojedynek: dwóch graczy rozgrywa 4 rundy na zmianę i widzi wynik", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const category = createCategoryWithQuestions(12);
  const creator = await loginPage(page, "Tworca");

  await page.goto("/gry");
  await page.getByLabel("Kategoria").selectOption(String(category.id));
  await page.getByRole("button", { name: "Utwórz grę" }).click();
  await expect(page).toHaveURL(/\/gry\/\d+$/);
  const gameUrl = page.url();
  const code = (await page.getByTestId("game-code").textContent())!.trim();

  const otherContext = await browser.newContext();
  const other = await otherContext.newPage();
  // a fake clock lets the test run out the 15 s timer without waiting
  await other.clock.install();
  const guest = await loginPage(other, "Gosc");
  await other.goto("/gry");
  await other.getByLabel("Kod gry").fill(code);
  await other.getByRole("button", { name: "Dołącz" }).click();
  await expect(other).toHaveURL(gameUrl);
  await expect(other.getByRole("link", { name: "Zagraj turę" })).toHaveCount(0);

  // round 1: the creator answers everything right (and refreshes mid-turn)
  await page.goto(gameUrl);
  await expect(page.getByText("Twoja tura")).toBeVisible();
  await playTurn(page, 1, "a", { reloadAfterFirst: true });
  await expect(page.getByText(`Czeka na ${guest.nick}`)).toBeVisible();

  // the guest does not see the creator's round 1 before playing it
  await other.goto(gameUrl);
  await expect(other.getByTestId("score")).toHaveText(`${guest.nick} 0 : 0 ${creator.nick}`);
  await expect(other.getByTestId("rounds-table")).not.toContainText("✔");

  // round 1, question 1 of the guest: time runs out
  await other.getByRole("link", { name: "Zagraj turę" }).click();
  await expect(other.getByText("Runda 1, pytanie 1 z 3")).toBeVisible();
  await expect(other.getByRole("progressbar")).toBeVisible();
  await other.clock.fastForward(16_000);
  await expect(other.getByText("Koniec czasu!")).toBeVisible();
  await expect(other.getByRole("button", { name: "a", exact: true })).toHaveClass(/btn-success/);
  await other.getByRole("button", { name: "Dalej" }).click();
  for (const position of [2, 3]) {
    await expect(other.getByText(`Runda 1, pytanie ${position} z 3`)).toBeVisible();
    await other.getByRole("button", { name: "b", exact: true }).click();
    await expect(other.getByText("Źle!")).toBeVisible();
    await other.getByRole("button", { name: "Dalej" }).click();
  }
  await expect(other.getByTestId("round-summary")).toContainText("0 z 3");
  await other.getByRole("link", { name: "Wróć do gry" }).click();
  // now the guest sees the creator's round 1
  await expect(other.getByTestId("score")).toHaveText(`${guest.nick} 0 : 3 ${creator.nick}`);

  // rounds 2-4, taking turns
  for (let round = 2; round <= 4; round++) {
    await page.goto(gameUrl);
    await playTurn(page, round, "a");
    await other.goto(gameUrl);
    await playTurn(other, round, "b");
  }

  await expect(other.getByText("Przegrana")).toBeVisible();
  await expect(other.getByTestId("score")).toHaveText(`${guest.nick} 0 : 12 ${creator.nick}`);
  await page.goto(gameUrl);
  await expect(page.getByText("Wygrana")).toBeVisible();
  await expect(page.getByTestId("score")).toHaveText(`${creator.nick} 12 : 0 ${guest.nick}`);
  const table = page.getByTestId("rounds-table");
  await expect(table.getByText("✔")).toHaveCount(12);
  await expect(table.getByText("✘")).toHaveCount(12);
  await expect(page.getByRole("link", { name: "Zagraj turę" })).toHaveCount(0);
  await otherContext.close();
});
