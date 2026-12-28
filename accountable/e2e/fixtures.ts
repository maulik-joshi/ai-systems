import { spawnSync } from "node:child_process";
import { expect, test as base } from "@playwright/test";

function resetDatabase(testTitle: string) {
  const database = process.env.ACCOUNTABLE_E2E_DB;
  if (!database) throw new Error("Playwright test database was not configured");
  const result = spawnSync(process.execPath, ["scripts/seed.mjs"], {
    cwd: process.cwd(),
    encoding: "utf8",
    env: { ...process.env, ACCOUNTABLE_DB: database },
  });
  if (result.status !== 0)
    throw new Error(
      `${testTitle}: could not reset isolated Playwright database:\n${result.stderr || result.stdout}`,
    );
}

export const test = base.extend<{ databaseIsolation: void }>({
  databaseIsolation: [
    async ({ page, request }, use, testInfo) => {
      await page.goto("http://127.0.0.1:5173/");
      await page.evaluate(() => window.localStorage.clear());
      resetDatabase(testInfo.title);
      const response = await request.get("http://127.0.0.1:8000/api/dashboard");
      const dashboard = await response.json();
      expect(
        response.ok(),
        `${testInfo.title}: dashboard API responded ${response.status()}`,
      ).toBe(true);
      expect(
        dashboard.summary.open_gross_cents,
        `${testInfo.title}: reset gross total`,
      ).toBe(230000000);
      expect(
        dashboard.summary.open_expected_cents,
        `${testInfo.title}: reset expected total`,
      ).toBe(78000000);
      await use();
      await page.close();
      resetDatabase(testInfo.title);
    },
    { auto: true },
  ],
});
export { expect };
