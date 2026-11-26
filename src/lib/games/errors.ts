// Errors thrown by the game service; route handlers turn them into JSON error responses.
import type { NextResponse } from "next/server";
import { jsonError } from "@/lib/api/responses";

export class GameError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: Record<string, string>,
  ) {
    super(message);
  }
}

/** Runs a handler body; a GameError becomes { error, details } with its status. */
export async function withGameErrors(action: () => Promise<NextResponse>): Promise<NextResponse> {
  try {
    return await action();
  } catch (e) {
    if (e instanceof GameError) return jsonError(e.status, e.message, e.details);
    throw e;
  }
}

/** 409 message shared by actions that need a running game (answer, surrender). */
export const GAME_NOT_RUNNING = "Gra nie jest w toku";

/** 404 message for an unknown game id (also for an id that is not a number). */
export const GAME_NOT_FOUND = "Nie ma takiej gry";
