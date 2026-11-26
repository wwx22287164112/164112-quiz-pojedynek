// Prisma CLI configuration (Prisma 7 style).
// Source: https://www.prisma.io/docs/orm/reference/prisma-config-reference
import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// Prisma 7 does not read .env on its own. Variables already present in the
// environment (e.g. loaded from .env.test by Playwright) take precedence.
if (existsSync(".env")) process.loadEnvFile(".env");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DATABASE_URL ?? "file:./dev.db",
  },
});
