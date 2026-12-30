import { defineConfig, devices } from "@playwright/test";
import path from "node:path";
import { mkdirSync } from "node:fs";

const testData = path.resolve(process.cwd(), "test-results");
const testDb = path.join(testData, "accountable-playwright.db");
process.env.ACCOUNTABLE_E2E_DB = testDb;
mkdirSync(testData, { recursive: true });

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  workers: 1,
  use: { baseURL: "http://127.0.0.1:5173", trace: "retain-on-failure" },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], channel: "chrome" },
    },
  ],
  webServer: [
    {
      command: `uv run uvicorn backend.main:app --host 127.0.0.1 --port 8000`,
      url: "http://127.0.0.1:8000/docs",
      reuseExistingServer: false,
      env: { ACCOUNTABLE_DB: testDb, ACCOUNTABLE_TEST_AUTH: "1" },
    },
    {
      command:
        "npm run dev -w accountable-frontend -- --host 127.0.0.1 --port 5173",
      url: "http://127.0.0.1:5173",
      reuseExistingServer: false,
      env: { VITE_ACCOUNTABLE_TEST_AUTH: "true" },
    },
  ],
});
