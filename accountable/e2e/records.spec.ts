import { test, expect } from "./fixtures";

test("organization can be created, searched, sorted, edited and deleted", async ({
  page,
}) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "+ Add" }).click();
  await page.getByLabel("Name").fill("E2E Harbor Group");
  await page.getByLabel("Industry").fill("Logistics");
  await page.getByRole("button", { name: "Save" }).click();
  const search = page.getByRole("textbox", { name: "Search", exact: true });
  await search.fill("E2E Harbor");
  const row = page.getByRole("row").filter({ hasText: "E2E Harbor Group" });
  await expect(row).toBeVisible();
  await page.getByRole("button", { name: "Organization", exact: true }).click();
  await expect(
    page.getByRole("columnheader", { name: "Organization" }),
  ).toHaveAttribute("aria-sort", "descending");
  await row.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Name").fill("E2E Harbor Edited");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("E2E Harbor Edited")).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("row")
    .filter({ hasText: "E2E Harbor Edited" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page.getByText("E2E Harbor Edited")).toHaveCount(0);
});

test("contact form supports statuses, search, edit and soft delete", async ({
  page,
}) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "+ Add" }).click();
  await page.getByLabel("Name").fill("E2E Contact");
  await page
    .locator("label")
    .filter({ hasText: "Organization" })
    .locator("select")
    .selectOption({ label: "Kitewell Labs" });
  await page.getByLabel("Status").last().selectOption("qualified");
  await page.getByRole("button", { name: "Save" }).click();
  await page
    .getByRole("textbox", { name: "Search", exact: true })
    .fill("E2E Contact");
  const row = page.getByRole("row").filter({ hasText: "E2E Contact" });
  await expect(row).toContainText("qualified");
  await row.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Name").fill("E2E Contact Edited");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("E2E Contact Edited")).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("row")
    .filter({ hasText: "E2E Contact Edited" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page.getByText("E2E Contact Edited")).toHaveCount(0);
});

test("deal can be created, edited and removed from the searchable table", async ({
  page,
}) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "+ Add" }).click();
  await page.getByLabel("Name").fill("E2E Renewal");
  await page
    .locator("label")
    .filter({ hasText: "Organization" })
    .locator("select")
    .selectOption({ label: "Kitewell Labs" });
  await page
    .getByLabel("Primary contact")
    .selectOption({ label: "Amara Cole" });
  await page.getByLabel("Value (USD)").fill("1250.50");
  await page.getByLabel("Stage").selectOption("Proposal");
  await expect(page.getByLabel("Probability (%)")).toHaveValue("50");
  await page.getByRole("button", { name: "Save" }).click();
  await page
    .getByRole("textbox", { name: "Search", exact: true })
    .fill("E2E Renewal");
  const row = page.getByRole("row").filter({ hasText: "E2E Renewal" });
  await expect(row).toContainText("$1,250.50");
  await row.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Name").fill("E2E Renewal Edited");
  await page.getByLabel("Probability (%)").fill("60");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("E2E Renewal Edited")).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("row")
    .filter({ hasText: "E2E Renewal Edited" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page.getByText("E2E Renewal Edited")).toHaveCount(0);
});

test("deleting a primary contact keeps its deal visible with a redacted contact", async ({
  page,
}) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "+ Add" }).click();
  await page.getByLabel("Name").fill("E2E Deal Contact");
  await page
    .locator("label")
    .filter({ hasText: "Organization" })
    .locator("select")
    .selectOption({ label: "Kitewell Labs" });
  await page.getByRole("button", { name: "Save" }).click();
  await page.goto("/deals");
  await page.getByRole("button", { name: "+ Add" }).click();
  await page.getByLabel("Name").fill("E2E Contact Deal");
  await page
    .locator("label")
    .filter({ hasText: "Organization" })
    .locator("select")
    .selectOption({ label: "Kitewell Labs" });
  await page
    .getByLabel("Primary contact")
    .selectOption({ label: "E2E Deal Contact" });
  await page.getByLabel("Value (USD)").fill("400");
  await page.getByRole("button", { name: "Save" }).click();
  await page.goto("/contacts");
  await page
    .getByRole("textbox", { name: "Search", exact: true })
    .fill("E2E Deal Contact");
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("row")
    .filter({ hasText: "E2E Deal Contact" })
    .getByRole("button", { name: "Delete" })
    .click();
  await page.goto("/deals");
  await page
    .getByRole("textbox", { name: "Search", exact: true })
    .fill("E2E Contact Deal");
  await expect(
    page.getByRole("row").filter({ hasText: "Contact unavailable" }),
  ).toBeVisible();
  await page
    .getByRole("row")
    .filter({ hasText: "E2E Contact Deal" })
    .getByRole("button", { name: "View" })
    .click();
  await expect(page.getByText("Contact unavailable")).toBeVisible();
  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Name").fill("E2E Contact Deal Updated");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("E2E Contact Deal Updated")).toBeVisible();
});
