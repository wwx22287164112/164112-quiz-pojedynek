// Shared JSON responses for route handlers.
// Error format (PLAN section 7): { "error": "Komunikat po polsku", "details": { "pole": "komunikat" } }
import { NextResponse } from "next/server";
import type { ZodError } from "zod";

export type ApiError = { error: string; details?: Record<string, string> };

/** Paged list format (PLAN section 7). */
export type Paged<T> = { items: T[]; page: number; pageSize: number; total: number; totalPages: number };

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function created<T>(data: T) {
  return NextResponse.json(data, { status: 201 });
}

export function noContent() {
  return new NextResponse(null, { status: 204 });
}

export function jsonError(status: number, error: string, details?: Record<string, string>) {
  const body: ApiError = details ? { error, details } : { error };
  return NextResponse.json(body, { status });
}

/** 400 with per-field messages taken from a Zod error (first message per field). */
export function validationError(zodError: ZodError, message = "Niepoprawne dane") {
  const details: Record<string, string> = {};
  for (const issue of zodError.issues) {
    const field = issue.path.join(".") || "_";
    if (!(field in details)) details[field] = issue.message;
  }
  return jsonError(400, message, details);
}

export function badRequest(message = "Niepoprawne żądanie") {
  return jsonError(400, message);
}

export function unauthorized(message = "Brak sesji") {
  return jsonError(401, message);
}

export function forbidden(message = "Brak dostępu") {
  return jsonError(403, message);
}

export function notFound(message = "Nie znaleziono") {
  return jsonError(404, message);
}

export function conflict(message: string) {
  return jsonError(409, message);
}

/** Reads the JSON body; returns undefined for an empty or malformed body (Zod then reports it). */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}
