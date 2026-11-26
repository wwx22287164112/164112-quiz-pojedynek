// Players for tests: every player gets its own API context (own "player" cookie).
import type { APIRequestContext, Page, PlaywrightWorkerArgs } from "@playwright/test";

/** Unique nick per test: the database is shared by the whole run. */
export function uniqueNick(prefix = "gracz") {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
}

export type TestPlayer = { api: APIRequestContext; id: number; nick: string };

/** Creates a player in a fresh API context. Dispose `api` at the end of the test. */
export async function newPlayer(
  playwright: PlaywrightWorkerArgs["playwright"],
  baseURL: string | undefined,
  prefix = "gracz",
): Promise<TestPlayer> {
  const api = await playwright.request.newContext({ baseURL });
  const nick = uniqueNick(prefix);
  const response = await api.post("/api/players", { data: { nick } });
  if (response.status() !== 201) throw new Error(`Cannot create player: ${response.status()}`);
  const { id } = await response.json();
  return { api, id, nick };
}

/** Logs the page's browser context in as a new player (the cookie is shared with page.request). */
export async function loginPage(page: Page, prefix = "gracz") {
  const nick = uniqueNick(prefix);
  const response = await page.request.post("/api/players", { data: { nick } });
  if (response.status() !== 201) throw new Error(`Cannot create player: ${response.status()}`);
  const { id } = await response.json();
  return { id: id as number, nick };
}
