import { expect, test } from "@playwright/test";

test("strona główna się otwiera i pokazuje nawigację", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Quiz-pojedynek/);
  await expect(page.getByRole("navigation")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Quiz-pojedynek" })).toBeVisible();
});

test("na telefonie menu jest zwinięte i rozwija się przyciskiem", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto("/");
  const gamesLink = page.getByRole("link", { name: "Moje gry" });
  await expect(gamesLink).toBeHidden();
  await page.getByRole("button", { name: "Pokaż menu" }).click();
  await expect(gamesLink).toBeVisible();
});
