// Direct access to test.db for arranging data that has no API yet (e.g. a category with few questions).
// Tests should check behaviour through the API; use this only to set up a scenario.
import Database from "better-sqlite3";

function openTestDb() {
  const url = process.env.DATABASE_URL ?? "";
  if (!url.startsWith("file:") || !url.endsWith("test.db")) throw new Error(`Not a test database: ${url}`);
  return new Database(url.slice("file:".length));
}

/** Creates an active category with `questionCount` active questions; returns its id and name. */
export function createCategoryWithQuestions(questionCount: number) {
  const db = openTestDb();
  try {
    const name = `Test_${Math.random().toString(36).slice(2, 10)}`;
    const now = new Date().toISOString();
    const categoryId = Number(
      db.prepare(`INSERT INTO "Category" ("name", "updatedAt") VALUES (?, ?)`).run(name, now).lastInsertRowid,
    );
    const insertQuestion = db.prepare(
      `INSERT INTO "Question" ("text", "answerA", "answerB", "answerC", "answerD", "correctAnswer", "categoryId", "updatedAt")
       VALUES (?, 'a', 'b', 'c', 'd', 'A', ?, ?)`,
    );
    for (let i = 1; i <= questionCount; i++) insertQuestion.run(`${name} pytanie ${i}`, categoryId, now);
    return { id: categoryId, name };
  } finally {
    db.close();
  }
}

/** Number of different questions drawn for a game (question ids are hidden by the API). */
export function distinctQuestionsInGame(gameId: number) {
  const db = openTestDb();
  try {
    const rows = db
      .prepare(
        `SELECT COUNT(DISTINCT rq."questionId") AS n FROM "RoundQuestion" rq
         JOIN "Round" r ON r."id" = rq."roundId" WHERE r."gameId" = ?`,
      )
      .all(gameId) as { n: number }[];
    return rows[0].n;
  } finally {
    db.close();
  }
}

/** Prisma's text format for DateTime in SQLite ("2026-01-01T12:00:00.000+00:00"). */
function sqliteDate(date: Date) {
  return date.toISOString().replace("Z", "+00:00");
}

/** Moves a game's createdAt / lastActivityAt into the past to simulate waiting (lazy expiry tests). */
export function moveGameBack(gameId: number, times: { createdAt?: Date; lastActivityAt?: Date }) {
  const db = openTestDb();
  try {
    if (times.createdAt) {
      db.prepare(`UPDATE "Game" SET "createdAt" = ? WHERE "id" = ?`).run(sqliteDate(times.createdAt), gameId);
    }
    if (times.lastActivityAt) {
      db.prepare(`UPDATE "Game" SET "lastActivityAt" = ? WHERE "id" = ?`).run(sqliteDate(times.lastActivityAt), gameId);
    }
  } finally {
    db.close();
  }
}
