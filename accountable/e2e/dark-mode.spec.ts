import { test, expect } from "./fixtures";

test("dark mode is accessible, persistent and consistent across the shell", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("pageerror", (error) => consoleErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });

  await page.goto("/dashboard");
  await expect(page.locator(".app")).toHaveAttribute("data-theme", "light");
  const toggle = page.getByRole("button", { name: "Switch to dark mode" });
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await page.screenshot({
    path: "docs/changes/dark-mode/dashboard-light.png",
    fullPage: true,
  });

  await toggle.click();
  await expect(page.locator(".app")).toHaveAttribute("data-theme", "dark");
  await expect(
    page.getByRole("button", { name: "Switch to light mode" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.screenshot({
    path: "docs/changes/dark-mode/dashboard-dark.png",
    fullPage: true,
  });

  await page.goto("/pipeline");
  await expect(page.locator(".app")).toHaveAttribute("data-theme", "dark");
  await expect(
    page.getByRole("button", { name: "Switch to light mode" }),
  ).toBeVisible();
  await page.screenshot({
    path: "docs/changes/dark-mode/pipeline-dark.png",
    fullPage: true,
  });

  await page.reload();
  await expect(page.locator(".app")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await expect(page.locator(".app")).toHaveAttribute("data-theme", "light");
  await page.screenshot({
    path: "docs/changes/dark-mode/pipeline-light.png",
    fullPage: true,
  });

  for (const route of ["/organizations", "/contacts", "/deals", "/pipeline"]) {
    await page.goto(route);
    await expect(
      page.getByRole("button", { name: "Switch to dark mode" }),
    ).toBeVisible();
  }
  expect(consoleErrors).toEqual([]);
});
