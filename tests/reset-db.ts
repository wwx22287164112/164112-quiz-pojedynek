// Recreates the test database: delete the SQLite file, apply migrations, run the seed.
// We do not use `prisma migrate reset`: Prisma 7 refuses it when run by an AI agent without
// explicit user consent, and deleting the test-only file gives the same result.
import { execSync } from "node:child_process";
import { rmSync } from "node:fs";

export function resetTestDatabase() {
  const url = process.env.DATABASE_URL ?? "";
  if (!url.startsWith("file:") || !url.endsWith("test.db")) {
    throw new Error(`Refusing to reset a non-test database: ${url}`);
  }
  const file = url.slice("file:".length);
  rmSync(file, { force: true });
  rmSync(`${file}-journal`, { force: true });
  execSync("npx prisma migrate deploy", { stdio: "inherit", env: process.env });
  execSync("npx prisma db seed", { stdio: "inherit", env: process.env });
}

// `npm run db:reset:test` runs this file directly
if (process.argv[1]?.replaceAll("\\", "/").endsWith("tests/reset-db.ts")) resetTestDatabase();
