import { test, expect } from "@playwright/test";

test("dashboard and navigation start correctly", async ({page})=>{
  await page.goto("/dashboard");
  await expect(page.getByRole("heading",{name:"Sales overview"})).toBeVisible();
  await expect(page.getByText("$2,300,000")).toBeVisible();
  await page.getByRole("link",{name:"Pipeline"}).click();
  await expect(page.getByRole("heading",{name:"Pipeline"})).toBeVisible();
  await expect(page.locator(".column-title").filter({hasText:"New"})).toBeVisible();
});

test("record navigation opens tables", async ({page})=>{
  await page.goto("/organizations");
  await expect(page.getByRole("heading",{name:"Organizations"})).toBeVisible();
  await expect(page.getByText("Kitewell Labs")).toBeVisible();
  await page.getByRole("link",{name:"Contacts"}).click();
  await expect(page.getByRole("heading",{name:"Contacts"})).toBeVisible();
  await page.getByRole("link",{name:"Deals"}).click();
  await expect(page.getByRole("heading",{name:"Deals"})).toBeVisible();
});
