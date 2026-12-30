import { test, expect } from "./fixtures";

test("user menu theme choices are accessible, persistent and consistent across the shell", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("pageerror", (error) => consoleErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });

  await page.goto("/dashboard");
  await expect(page.locator(".app")).toHaveAttribute("data-theme", "light");
  const menu = page.getByRole("button", { name: "Open user menu" });
  await menu.click();
  await expect(
    page.getByRole("menuitemradio", { name: "Light" }),
  ).toHaveAttribute("aria-checked", "true");
  await page.screenshot({
    path: "docs/changes/dark-mode/dashboard-light.png",
    fullPage: true,
  });

  await page.getByRole("menuitemradio", { name: "Dark" }).click();
  await expect(page.locator(".app")).toHaveAttribute("data-theme", "dark");
  await page.screenshot({
    path: "docs/changes/dark-mode/dashboard-dark.png",
    fullPage: true,
  });

  await page.goto("/pipeline");
  await expect(page.locator(".app")).toHaveAttribute("data-theme", "dark");
  await expect(
    page.getByRole("button", { name: "Open user menu" }),
  ).toBeVisible();
  await page.screenshot({
    path: "docs/changes/dark-mode/pipeline-dark.png",
    fullPage: true,
  });

  await page.reload();
  await expect(page.locator(".app")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Open user menu" }).click();
  await page.getByRole("menuitemradio", { name: "Light" }).click();
  await expect(page.locator(".app")).toHaveAttribute("data-theme", "light");
  await page.screenshot({
    path: "docs/changes/dark-mode/pipeline-light.png",
    fullPage: true,
  });

  for (const route of ["/organizations", "/contacts", "/deals", "/pipeline"]) {
    await page.goto(route);
    await expect(
      page.getByRole("button", { name: "Open user menu" }),
    ).toBeVisible();
  }
  await page.emulateMedia({ colorScheme: "dark" });
  await page.getByRole("button", { name: "Open user menu" }).click();
  await page.getByRole("menuitemradio", { name: "System" }).click();
  await expect(page.locator(".app")).toHaveAttribute("data-theme", "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator(".app")).toHaveAttribute("data-theme", "light");
  expect(consoleErrors).toEqual([]);
});
