// Playwright configuration. Source: https://playwright.dev/docs/test-webserver
import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";
import { defineConfig, devices } from "@playwright/test";

// Tests always use .env.test (test.db, dummy secrets). Assigned explicitly so a DATABASE_URL
// from the shell can never point the tests at dev.db. Inherited by globalSetup and webServer.
Object.assign(process.env, parseEnv(readFileSync(".env.test", "utf8")));

// Browser profiles go to a temp folder inside the project. On some Windows setups %TEMP% has
// no inheritable permissions: Chromium then creates profile files the runner cannot delete and
// browser.close() hangs during cleanup (seen with Node 26 + Playwright 1.65).
const tempDir = resolve(".playwright-tmp");
mkdirSync(tempDir, { recursive: true });
process.env.TEMP = process.env.TMP = process.env.TMPDIR = tempDir;

// Each worktree/agent runs on its own port: PORT=3101 npm test
const port = Number(process.env.PORT ?? 3100);
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "./tests",
  globalSetup: "./tests/global-setup.ts",
  // one shared SQLite database, so tests run one after another
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // production build (PLAN section 10), started fresh on every run
    command: `npm run build && npm run start -- -p ${port}`,
    url: baseURL,
    // never attach to an already running server: it could belong to another worktree
    reuseExistingServer: false,
    timeout: 300_000,
    stdout: "ignore",
    stderr: "pipe",
  },
});
