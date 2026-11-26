import { expect, test } from "@playwright/test";
import { createCategoryWithQuestions, moveGameBack } from "../helpers/db";
import { loginPage } from "../helpers/players";

test("lobby pokazuje, za ile minut gra wygaśnie", async ({ page }) => {
  await loginPage(page, "Tworca");
  const category = createCategoryWithQuestions(12);
  const game = await (await page.request.post("/api/games", { data: { mode: "duel", categoryId: category.id } })).json();

  await page.goto(`/gry/${game.id}`);
  await expect(page.getByText("Gra wygaśnie za 15 min")).toBeVisible();

  moveGameBack(game.id, { createdAt: new Date(Date.now() - 10 * 60_000 - 5_000) });
  await page.reload();
  await expect(page.getByText("Gra wygaśnie za 5 min")).toBeVisible();
});
