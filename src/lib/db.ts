// Prisma client singleton with the SQLite driver adapter (required since Prisma 7).
// Source: https://www.prisma.io/docs/guides/nextjs (singleton pattern for Next.js dev hot reload)
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { Prisma, PrismaClient } from "@/generated/prisma/client";

function createClient() {
  const adapter = new PrismaBetterSqlite3({ url: process.env.DATABASE_URL ?? "file:./dev.db" });
  return new PrismaClient({ adapter });
}

// In dev, Next.js reloads modules on every change; keep one client on globalThis
// so we do not open a new database connection each time.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

/**
 * True for Prisma's "unique constraint failed" error (code P2002). The database's unique indexes
 * decide about duplicates (nick, category name, one answer per question...), also when two
 * requests arrive at the same moment; callers turn this error into 409 Conflict.
 * Error codes: https://www.prisma.io/docs/orm/reference/error-reference#p2002
 */
export function isUniqueViolation(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}
