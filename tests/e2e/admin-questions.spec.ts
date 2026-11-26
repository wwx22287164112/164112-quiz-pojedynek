import { expect, test, type APIRequestContext } from "@playwright/test";

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD!;

type QuestionRow = {
  id: number;
  text: string;
  categoryId: number;
  category: { id: number; name: string };
  deletedAt: string | null;
};
type Paged<T> = { items: T[]; page: number; pageSize: number; total: number; totalPages: number };

function uniqueText(prefix: string) {
  return `${prefix} ${Math.random().toString(36).slice(2, 8)}?`;
}

async function loginAdmin(request: APIRequestContext) {
  const response = await request.post("/api/admin/login", { data: { password: ADMIN_PASSWORD } });
  expect(response.status()).toBe(200);
}

async function geographyId(request: APIRequestContext): Promise<number> {
  const categories: { id: number; name: string }[] = await (await request.get("/api/admin/categories")).json();
  return categories.find((c) => c.name === "Geografia")!.id;
}

function questionData(categoryId: number, text = uniqueText("Pytanie testowe")) {
  return { text, answerA: "Odp A", answerB: "Odp B", answerC: "Odp C", answerD: "Odp D", correctAnswer: "C", categoryId };
}

test.describe("API pytań admina", () => {
  test.beforeEach(async ({ request }) => {
    await loginAdmin(request);
  });

  test("dodane pytanie zwraca 201 i można je wyszukać na liście", async ({ request }) => {
    const categoryId = await geographyId(request);
    const data = questionData(categoryId);
    const response = await request.post("/api/admin/questions", { data });
    expect(response.status()).toBe(201);
    const question = await response.json();
    expect(question).toMatchObject({ ...data, deletedAt: null, category: { name: "Geografia" } });

    const list = await request.get(`/api/admin/questions?search=${encodeURIComponent(data.text)}`);
    expect(list.status()).toBe(200);
    const body: Paged<QuestionRow> = await list.json();
    expect(body).toMatchObject({ page: 1, pageSize: 10, total: 1, totalPages: 1 });
    expect(body.items).toEqual([expect.objectContaining({ id: question.id, text: data.text })]);
  });

  test("lista ma stronicowanie i filtr kategorii", async ({ request }) => {
    const categoryId = await geographyId(request);
    const page2: Paged<QuestionRow> = await (
      await request.get(`/api/admin/questions?categoryId=${categoryId}&page=2&pageSize=5`)
    ).json();
    expect(page2.page).toBe(2);
    expect(page2.pageSize).toBe(5);
    expect(page2.items).toHaveLength(5);
    expect(page2.total).toBeGreaterThanOrEqual(40);
    expect(page2.totalPages).toBe(Math.ceil(page2.total / 5));
    expect(page2.items.every((q) => q.categoryId === categoryId)).toBe(true);

    const none: Paged<QuestionRow> = await (await request.get("/api/admin/questions?categoryId=999999")).json();
    expect(none).toMatchObject({ items: [], total: 0, totalPages: 0 });
  });

  test("filtr statusu rozróżnia aktywne i usunięte pytania", async ({ request }) => {
    // all seeded questions are active, so "deleted" must not return them
    const deleted: Paged<QuestionRow> = await (await request.get("/api/admin/questions?status=deleted&pageSize=50")).json();
    expect(deleted.items.every((q) => q.deletedAt !== null)).toBe(true);
    const active: Paged<QuestionRow> = await (await request.get("/api/admin/questions?status=active")).json();
    expect(active.items.every((q) => q.deletedAt === null)).toBe(true);
    const all: Paged<QuestionRow> = await (await request.get("/api/admin/questions")).json();
    expect(all.total).toBe(active.total + deleted.total);

    expect((await request.get("/api/admin/questions?status=xyz")).status()).toBe(400);
  });

  test("niepoprawne pytanie zwraca 400 z details", async ({ request }) => {
    const response = await request.post("/api/admin/questions", {
      data: { text: "", answerA: "", answerB: "B", answerC: "C", answerD: "D", correctAnswer: "E" },
    });
    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body.error).toBeTruthy();
    expect(body.details).toHaveProperty("text");
    expect(body.details).toHaveProperty("answerA");
    expect(body.details).toHaveProperty("correctAnswer");
    expect(body.details).toHaveProperty("categoryId");
  });

  test("pytanie w nieistniejącej lub usuniętej kategorii zwraca 400", async ({ request }) => {
    const missing = await request.post("/api/admin/questions", { data: questionData(999999) });
    expect(missing.status()).toBe(400);
    expect((await missing.json()).details).toHaveProperty("categoryId");

    const name = `Usunięta ${Math.random().toString(36).slice(2, 8)}`;
    const { id } = await (await request.post("/api/admin/categories", { data: { name } })).json();
    await request.delete(`/api/admin/categories/${id}`);
    const deleted = await request.post("/api/admin/questions", { data: questionData(id) });
    expect(deleted.status()).toBe(400);
  });
});

test.describe("API szczegółów, edycji i usuwania pytania", () => {
  test.beforeEach(async ({ request }) => {
    await loginAdmin(request);
  });

  test("API zwraca 404 dla nieistniejącego pytania", async ({ request }) => {
    for (const method of ["get", "put", "delete"] as const) {
      const response = await request[method]("/api/admin/questions/999999", { data: {} });
      expect(response.status()).toBe(404);
      expect((await response.json()).error).toBe("Nie znaleziono pytania");
    }
    expect((await request.get("/api/admin/questions/abc")).status()).toBe(404);
  });

  test("edycja zmienia pytanie, a niepoprawne dane dają 400", async ({ request }) => {
    const categoryId = await geographyId(request);
    const { id } = await (await request.post("/api/admin/questions", { data: questionData(categoryId) })).json();

    const changed = { ...questionData(categoryId, uniqueText("Zmienione pytanie")), correctAnswer: "A" };
    const put = await request.put(`/api/admin/questions/${id}`, { data: changed });
    expect(put.status()).toBe(200);
    expect(await put.json()).toMatchObject({ id, ...changed });

    const get = await request.get(`/api/admin/questions/${id}`);
    expect(get.status()).toBe(200);
    expect(await get.json()).toMatchObject({ id, text: changed.text, correctAnswer: "A", deletedAt: null });

    const invalid = await request.put(`/api/admin/questions/${id}`, { data: { ...changed, text: "" } });
    expect(invalid.status()).toBe(400);
    expect((await invalid.json()).details).toHaveProperty("text");
  });

  test("usunięcie jest idempotentne, a usuniętego pytania nie można edytować", async ({ request }) => {
    const categoryId = await geographyId(request);
    const data = questionData(categoryId);
    const { id } = await (await request.post("/api/admin/questions", { data })).json();

    const first = await request.delete(`/api/admin/questions/${id}`);
    expect(first.status()).toBe(204);
    const second = await request.delete(`/api/admin/questions/${id}`);
    expect(second.status()).toBe(204);

    const get = await request.get(`/api/admin/questions/${id}`);
    expect(get.status()).toBe(200);
    const body = await get.json();
    expect(body.deletedAt).not.toBeNull();
    expect(body.text).toBe(data.text);

    const put = await request.put(`/api/admin/questions/${id}`, { data });
    expect(put.status()).toBe(409);
    expect((await put.json()).error).toBe("Nie można edytować usuniętego pytania");
  });
});

test.describe("Strony /admin/pytania", () => {
  test.beforeEach(async ({ page }) => {
    // the page's request context shares cookies with the browser
    await loginAdmin(page.request);
  });

  test("admin dodaje pytanie, które pojawia się na liście", async ({ page }) => {
    const text = uniqueText("Jaka jest stolica testowa");
    await page.goto("/admin/pytania");
    await expect(page.getByRole("heading", { name: "Pytania" })).toBeVisible();
    await page.getByRole("link", { name: "Dodaj pytanie" }).click();

    await expect(page).toHaveURL(/\/admin\/pytania\/nowe$/);
    await page.getByLabel("Treść pytania").fill(text);
    await page.getByLabel("Odpowiedź A").fill("Warszawa");
    await page.getByLabel("Odpowiedź B").fill("Kraków");
    await page.getByLabel("Odpowiedź C").fill("Gdańsk");
    await page.getByLabel("Odpowiedź D").fill("Poznań");
    await page.getByLabel("Poprawna odpowiedź").selectOption("B");
    await page.getByLabel("Kategoria").selectOption({ label: "Geografia" });
    await page.getByRole("button", { name: "Dodaj pytanie" }).click();

    await expect(page.getByText("Zapisano")).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/pytania$/);
    const row = page.getByRole("row").filter({ hasText: text });
    await expect(row).toBeVisible();
    await expect(row).toContainText("Geografia");

    // the search box finds it too
    await page.getByLabel("Szukaj").fill(text);
    await expect(page.getByRole("row")).toHaveCount(2); // header + our question
  });

  test("walidacja formularza blokuje zapis pustego pytania", async ({ page }) => {
    let posted = false;
    page.on("request", (r) => {
      if (r.method() === "POST" && r.url().includes("/api/admin/questions")) posted = true;
    });
    await page.goto("/admin/pytania/nowe");
    await page.getByRole("button", { name: "Dodaj pytanie" }).click();

    await expect(page.getByText("Pytanie musi mieć co najmniej 5 znaków")).toBeVisible();
    await expect(page.getByText("Podaj odpowiedź")).toHaveCount(4);
    await expect(page.getByText("Wybierz kategorię")).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/pytania\/nowe$/);
    expect(posted).toBe(false);
  });

  test("select kategorii pokazuje tylko aktywne kategorie", async ({ page }) => {
    const name = `Ukryta ${Math.random().toString(36).slice(2, 8)}`;
    const { id } = await (await page.request.post("/api/admin/categories", { data: { name } })).json();
    await page.request.delete(`/api/admin/categories/${id}`);

    await page.goto("/admin/pytania/nowe");
    const select = page.getByLabel("Kategoria");
    await expect(select.locator("option", { hasText: "Geografia" })).toHaveCount(1);
    await expect(select.locator("option", { hasText: name })).toHaveCount(0);
  });

  test("navbar admina prowadzi do pytań, kategorii i gier", async ({ page }) => {
    await page.goto("/admin/pytania");
    const nav = page.getByRole("navigation");
    await expect(nav.getByRole("link", { name: "Pytania" })).toHaveAttribute("href", "/admin/pytania");
    await expect(nav.getByRole("link", { name: "Kategorie" })).toHaveAttribute("href", "/admin/kategorie");
    await expect(nav.getByRole("link", { name: "Gry", exact: true })).toHaveAttribute("href", "/admin/gry");
  });

  test("admin edytuje pytanie, zmiana jest widoczna", async ({ page }) => {
    const categoryId = await geographyId(page.request);
    const { id, text } = await (await page.request.post("/api/admin/questions", { data: questionData(categoryId) })).json();
    const newText = uniqueText("Pytanie po edycji");

    await page.goto("/admin/pytania");
    await page.getByLabel("Szukaj").fill(text);
    await page.getByRole("row").filter({ hasText: text }).getByRole("link", { name: "Szczegóły" }).click();
    await expect(page).toHaveURL(new RegExp(`/admin/pytania/${id}$`));
    await expect(page.getByText(text)).toBeVisible();

    await page.getByRole("button", { name: "Edytuj" }).click();
    await expect(page.getByLabel("Treść pytania")).toHaveValue(text);
    await page.getByLabel("Treść pytania").fill(newText);
    await page.getByLabel("Odpowiedź B").fill("Nowa odpowiedź B");
    await page.getByLabel("Poprawna odpowiedź").selectOption("B");
    await page.getByRole("button", { name: "Zapisz" }).click();

    await expect(page.getByText("Zapisano")).toBeVisible();
    await expect(page.getByLabel("Treść pytania")).toHaveCount(0);
    await expect(page.getByText(newText)).toBeVisible();
    await expect(page.getByTestId("correct-answer")).toHaveText("B: Nowa odpowiedź B");

    // the list shows the new text too
    await page.goto("/admin/pytania");
    await page.getByLabel("Szukaj").fill(newText);
    await expect(page.getByRole("row").filter({ hasText: newText })).toBeVisible();
  });

  test("admin usuwa pytanie: modal potwierdzenia, plakietka Usunięte i brak przycisku Edytuj", async ({ page }) => {
    const categoryId = await geographyId(page.request);
    const { id, text } = await (await page.request.post("/api/admin/questions", { data: questionData(categoryId) })).json();

    await page.goto(`/admin/pytania/${id}`);
    await expect(page.getByText(text)).toBeVisible();
    await page.getByRole("button", { name: "Usuń" }).click();

    const modal = page.getByRole("dialog");
    await expect(modal).toBeVisible();
    await expect(modal).toContainText("Usuń pytanie");
    // cancelling keeps the question
    await modal.getByRole("button", { name: "Anuluj" }).click();
    await expect(modal).toBeHidden();
    await expect(page.getByText("Usunięte", { exact: true })).toHaveCount(0);

    await page.getByRole("button", { name: "Usuń" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Usuń" }).click();

    await expect(page.getByText("Usunięto")).toBeVisible();
    await expect(page.getByText("Usunięte", { exact: true })).toBeVisible();
    await expect(page.getByText(text)).toBeVisible();
    await expect(page.getByRole("button", { name: "Edytuj" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Usuń" })).toHaveCount(0);

    // after a reload it is still read-only, and the list shows the badge
    await page.reload();
    await expect(page.getByText("Usunięte", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Edytuj" })).toHaveCount(0);
    await page.goto("/admin/pytania");
    await page.getByLabel("Szukaj").fill(text);
    await expect(page.getByRole("row").filter({ hasText: text })).toContainText("Usunięte");
  });

  test("strona nieistniejącego pytania pokazuje komunikat", async ({ page }) => {
    await page.goto("/admin/pytania/999999");
    await expect(page.getByText("Nie znaleziono pytania")).toBeVisible();
    await expect(page.getByRole("link", { name: "Wróć do listy" })).toBeVisible();
  });
});
