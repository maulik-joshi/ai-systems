import { expect as baseExpect, test as browserTest } from "@playwright/test";
import { expect, test } from "./fixtures";

browserTest(
  "signed-out pages and APIs require authentication",
  async ({ page, request }) => {
    await page.addInitScript(() => window.localStorage.clear());
    await page.goto("/");
    await baseExpect(
      page.getByRole("heading", { name: "Sign in" }),
    ).toBeVisible();
    const response = await request.get("http://127.0.0.1:8000/api/dashboard");
    baseExpect(response.status()).toBe(401);
  },
);

test("global search groups organizations, contacts and deals", async ({
  page,
}) => {
  await page.goto("/dashboard");
  const search = page.locator("#global-search");

  await search.fill("kite");
  await expect(
    page.getByRole("region", { name: "Organizations" }).getByRole("option", {
      name: "Kitewell Labs",
    }),
  ).toBeVisible();

  await search.fill("amara");
  await expect(
    page.getByRole("region", { name: "Contacts" }).getByRole("option", {
      name: "Amara Cole",
    }),
  ).toBeVisible();

  await search.fill("dispatch");
  await expect(
    page.getByRole("region", { name: "Deals" }).getByRole("option", {
      name: "Regional dispatch",
    }),
  ).toBeVisible();
});

test("created records show their attribution and the menu signs out", async ({
  page,
  request,
}) => {
  const response = await request.post(
    "http://127.0.0.1:8000/api/organizations",
    {
      headers: { Authorization: "Bearer test-token" },
      data: { name: "E2E Attributed Organization" },
    },
  );
  baseExpect(response.ok()).toBe(true);
  const organization = await response.json();

  await page.goto(`/organizations/${organization.id}`);
  await expect(page.getByText("Added by Test User")).toBeVisible();
  await expect(page.getByText("Last changed by Test User")).toBeVisible();

  await page.getByRole("button", { name: "Open user menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});
