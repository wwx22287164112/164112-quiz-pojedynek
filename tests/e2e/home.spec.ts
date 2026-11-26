import { expect, test } from "@playwright/test";

function uniqueNick(prefix = "gracz") {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
}

test("nowy gracz podaje nick i widzi powitanie z przejściem do gier", async ({ page }) => {
  const nick = uniqueNick("Nowy");
  await page.goto("/");
  await page.getByLabel("Nick").fill(nick);
  await page.getByRole("button", { name: "Zaczynamy" }).click();

  await expect(page.getByText(`Witaj, ${nick}`)).toBeVisible();
  await expect(page.getByRole("link", { name: "Przejdź do gier" })).toHaveAttribute("href", "/gry");

  // the cookie keeps the player recognised after a reload
  await page.reload();
  await expect(page.getByText(`Witaj, ${nick}`)).toBeVisible();
  await expect(page.getByLabel("Nick")).toHaveCount(0);
});

test("formularz nicku blokuje zbyt krótki nick", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Nick").fill("ab");
  await page.getByRole("button", { name: "Zaczynamy" }).click();
  await expect(page.getByText("Nick musi mieć co najmniej 3 znaki")).toBeVisible();
});

test("formularz nicku pokazuje błąd przy zajętym nicku", async ({ page, request }) => {
  const nick = uniqueNick("Zajety");
  await request.post("/api/players", { data: { nick } });

  await page.goto("/");
  await page.getByLabel("Nick").fill(nick.toLowerCase());
  await page.getByRole("button", { name: "Zaczynamy" }).click();
  await expect(page.getByText("Ten nick jest już zajęty")).toBeVisible();
});
