import { expect, test, type APIRequestContext } from "@playwright/test";

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD!;

type CategoryRow = { id: number; name: string; deletedAt: string | null; questionsCount: number };

function uniqueName(prefix: string) {
  return `${prefix} ${Math.random().toString(36).slice(2, 8)}`;
}

async function loginAdmin(request: APIRequestContext) {
  const response = await request.post("/api/admin/login", { data: { password: ADMIN_PASSWORD } });
  expect(response.status()).toBe(200);
}

async function listCategories(request: APIRequestContext): Promise<CategoryRow[]> {
  const response = await request.get("/api/admin/categories");
  expect(response.status()).toBe(200);
  return response.json();
}

test.describe("API kategorii admina", () => {
  test.beforeEach(async ({ request }) => {
    await loginAdmin(request);
  });

  test("dodana kategoria zwraca 201 i pojawia się na liście z liczbą pytań 0", async ({ request }) => {
    const name = uniqueName("Historia");
    const response = await request.post("/api/admin/categories", { data: { name } });
    expect(response.status()).toBe(201);
    const category = await response.json();
    expect(category).toMatchObject({ name, deletedAt: null, questionsCount: 0 });

    const list = await listCategories(request);
    expect(list).toContainEqual(expect.objectContaining({ id: category.id, name, questionsCount: 0 }));
  });

  test("zajęta nazwa zwraca 409, a pusta nazwa 400 z details", async ({ request }) => {
    const name = uniqueName("Sport");
    expect((await request.post("/api/admin/categories", { data: { name } })).status()).toBe(201);

    const duplicate = await request.post("/api/admin/categories", { data: { name } });
    expect(duplicate.status()).toBe(409);
    expect(await duplicate.json()).toEqual({ error: "Kategoria o tej nazwie już istnieje" });

    const empty = await request.post("/api/admin/categories", { data: { name: "  " } });
    expect(empty.status()).toBe(400);
    expect((await empty.json()).details).toHaveProperty("name");
  });

  test("szczegóły kategorii zwracają 200, a nieistniejącej 404", async ({ request }) => {
    const name = uniqueName("Muzyka");
    const { id } = await (await request.post("/api/admin/categories", { data: { name } })).json();

    const details = await request.get(`/api/admin/categories/${id}`);
    expect(details.status()).toBe(200);
    expect(await details.json()).toMatchObject({ id, name, questionsCount: 0 });

    expect((await request.get("/api/admin/categories/999999")).status()).toBe(404);
    expect((await request.get("/api/admin/categories/abc")).status()).toBe(404);
  });

  test("zmiana nazwy zwraca 200, a nazwa innej kategorii 409", async ({ request }) => {
    const first = await (await request.post("/api/admin/categories", { data: { name: uniqueName("Film") } })).json();
    const otherName = uniqueName("Kino");
    await request.post("/api/admin/categories", { data: { name: otherName } });

    const newName = uniqueName("Film i serial");
    const renamed = await request.put(`/api/admin/categories/${first.id}`, { data: { name: newName } });
    expect(renamed.status()).toBe(200);
    expect(await renamed.json()).toMatchObject({ id: first.id, name: newName });

    // saving its own name again is not a conflict
    const same = await request.put(`/api/admin/categories/${first.id}`, { data: { name: newName } });
    expect(same.status()).toBe(200);

    const taken = await request.put(`/api/admin/categories/${first.id}`, { data: { name: otherName } });
    expect(taken.status()).toBe(409);

    const invalid = await request.put(`/api/admin/categories/${first.id}`, { data: { name: "" } });
    expect(invalid.status()).toBe(400);

    const missing = await request.put("/api/admin/categories/999999", { data: { name: uniqueName("X") } });
    expect(missing.status()).toBe(404);
  });

  test("usunięcie pustej kategorii zwraca 204 i zostaje ona na liście jako usunięta", async ({ request }) => {
    const name = uniqueName("Sztuka");
    const { id } = await (await request.post("/api/admin/categories", { data: { name } })).json();

    const deleted = await request.delete(`/api/admin/categories/${id}`);
    expect(deleted.status()).toBe(204);
    // deleting again is idempotent
    expect((await request.delete(`/api/admin/categories/${id}`)).status()).toBe(204);

    const row = (await listCategories(request)).find((c) => c.id === id);
    expect(row?.deletedAt).not.toBeNull();

    expect((await request.delete("/api/admin/categories/999999")).status()).toBe(404);
  });

  test("usunięcie kategorii z aktywnymi pytaniami zwraca 409", async ({ request }) => {
    const geography = (await listCategories(request)).find((c) => c.name === "Geografia")!;
    expect(geography.questionsCount).toBeGreaterThan(0);

    const response = await request.delete(`/api/admin/categories/${geography.id}`);
    expect(response.status()).toBe(409);
    expect(await response.json()).toEqual({
      error: "Najpierw usuń lub przenieś pytania z tej kategorii",
    });
    const after = (await listCategories(request)).find((c) => c.id === geography.id)!;
    expect(after.deletedAt).toBeNull();
  });
});

test.describe("Strona /admin/kategorie", () => {
  test.beforeEach(async ({ page }) => {
    // the page's request context shares cookies with the browser
    await loginAdmin(page.request);
  });

  test("admin dodaje, zmienia nazwę i usuwa kategorię", async ({ page }) => {
    const name = uniqueName("Przyroda");
    const newName = uniqueName("Biologia");
    await page.goto("/admin/kategorie");
    await expect(page.getByRole("heading", { name: "Kategorie" })).toBeVisible();

    // add
    await page.getByLabel("Nazwa kategorii").fill(name);
    await page.getByRole("button", { name: "Dodaj" }).click();
    await expect(page.getByText("Zapisano")).toBeVisible();
    const row = page.getByRole("row").filter({ hasText: name });
    await expect(row).toBeVisible();

    // rename in the same form
    await row.getByRole("button", { name: "Zmień nazwę" }).click();
    await expect(page.getByLabel("Nazwa kategorii")).toHaveValue(name);
    await page.getByLabel("Nazwa kategorii").fill(newName);
    await page.getByRole("button", { name: "Zapisz" }).click();
    const renamedRow = page.getByRole("row").filter({ hasText: newName });
    await expect(renamedRow).toBeVisible();
    await expect(page.getByRole("row").filter({ hasText: name })).toHaveCount(0);

    // delete with confirmation
    await renamedRow.getByRole("button", { name: "Usuń" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText(newName);
    await dialog.getByRole("button", { name: "Usuń" }).click();
    await expect(dialog).toBeHidden();
    await expect(renamedRow.getByText("Usunięta")).toBeVisible();
    await expect(renamedRow.getByRole("button", { name: "Usuń" })).toHaveCount(0);
  });

  test("formularz blokuje pustą nazwę, a zajęta nazwa pokazuje błąd przy polu", async ({ page }) => {
    await page.goto("/admin/kategorie");
    await page.getByRole("button", { name: "Dodaj" }).click();
    await expect(page.getByText("Nazwa musi mieć co najmniej 2 znaki")).toBeVisible();

    await page.getByLabel("Nazwa kategorii").fill("Geografia");
    await page.getByRole("button", { name: "Dodaj" }).click();
    await expect(page.getByText("Kategoria o tej nazwie już istnieje")).toBeVisible();
  });

  test("usunięcie kategorii z pytaniami pokazuje komunikat 409", async ({ page }) => {
    await page.goto("/admin/kategorie");
    const row = page.getByRole("row").filter({ hasText: "Geografia" });
    await row.getByRole("button", { name: "Usuń" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Usuń" }).click();
    await expect(page.getByText("Najpierw usuń lub przenieś pytania z tej kategorii")).toBeVisible();
    await expect(row.getByText("Usunięta")).toHaveCount(0);
  });
});
