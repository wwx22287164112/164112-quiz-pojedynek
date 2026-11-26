// Browser-side helpers for calling our own REST API.
import type { ApiError } from "./responses";

/** Thrown for non-2xx responses; carries the Polish message and per-field details from the API. */
export class ApiRequestError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: Record<string, string>,
  ) {
    super(message);
  }
}

/**
 * A server type as the browser receives it: JSON has no dates, so every Date becomes an ISO string.
 * Client code uses the server types through it, e.g. useApi<GameView> gives Json<GameView>.
 */
export type Json<T> = T extends Date
  ? string
  : T extends (infer Item)[]
    ? Json<Item>[]
    : T extends object
      ? { [K in keyof T]: Json<T[K]> }
      : T;

/**
 * fetch wrapper: sends JSON, parses JSON, throws ApiRequestError on errors.
 * Returns undefined for 204 No Content.
 */
export async function apiFetch<T = unknown>(
  url: string,
  options: { method?: string; body?: unknown } = {},
): Promise<Json<T>> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method ?? "GET",
      headers: options.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new ApiRequestError(0, "Brak połączenia z serwerem");
  }
  if (response.status === 204) return undefined as Json<T>;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const err = data as ApiError | null;
    throw new ApiRequestError(response.status, err?.error ?? `Błąd serwera (${response.status})`, err?.details);
  }
  return data as Json<T>;
}

/** The Polish message of an error thrown by apiFetch, or `fallback` for any other error. */
export function errorMessage(e: unknown, fallback = "Nieznany błąd"): string {
  return e instanceof ApiRequestError ? e.message : fallback;
}

/** Per-field messages of a 400 response (field name -> message), if the error has them. */
export function errorDetails(e: unknown): Record<string, string> | undefined {
  return e instanceof ApiRequestError ? e.details : undefined;
}
