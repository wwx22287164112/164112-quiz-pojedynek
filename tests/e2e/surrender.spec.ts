import { expect, test } from "@playwright/test";
import { createCategoryWithQuestions } from "../helpers/db";
import { loginPage, newPlayer } from "../helpers/players";

test("poddanie się kończy grę wygraną przeciwnika", async ({ page, playwright, baseURL }) => {
  // the creator plays through the API; the browser player joins and gives up outside their turn
  const creator = await newPlayer(playwright, baseURL, "Tworca");
  const category = createCategoryWithQuestions(12);
  const created = await (await creator.api.post("/api/games", { data: { mode: "duel", categoryId: category.id } })).json();
  const guest = await loginPage(page, "Gosc");
  expect((await page.request.post("/api/games/join", { data: { code: created.code } })).status()).toBe(200);

  await page.goto(`/gry/${created.id}`);
  await expect(page.getByText(`Czeka na ${creator.nick}`)).toBeVisible();
  await expect(page.getByRole("link", { name: "Zagraj turę" })).toHaveCount(0);

  // cancelling the confirmation changes nothing
  await page.getByRole("button", { name: "Poddaj się" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Poddać grę?")).toBeVisible();
  await dialog.getByRole("button", { name: "Wróć" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(`Czeka na ${creator.nick}`)).toBeVisible();

  await page.getByRole("button", { name: "Poddaj się" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Poddaj się" }).click();
  await expect(page.getByText("Przegrana")).toBeVisible();
  await expect(page.getByRole("button", { name: "Poddaj się" })).toHaveCount(0);

  // the opponent wins
  const seenByCreator = await (await creator.api.get(`/api/games/${created.id}`)).json();
  expect(seenByCreator).toMatchObject({ status: "finished", endReason: "surrender", winnerId: creator.id, perspective: "won" });
  expect(seenByCreator.players.find((p: { id: number }) => p.id === guest.id).status).toBe("surrendered");
  await creator.api.dispose();
});
