import { test, expect } from "./fixtures";

test("stage moves update probability, preserve priority and survive reload", async ({
  page,
}) => {
  await page.goto("/pipeline");
  const stageMove = page.waitForResponse(
    (response) =>
      response.url().includes("/api/pipeline/deals/") &&
      response.url().endsWith("/placement") &&
      response.status() === 200,
  );
  const renewal = page.getByRole("combobox", {
    name: "Stage for Renewal planning",
  });
  await renewal.selectOption("Proposal");
  await stageMove;
  await expect(page.getByRole("heading", { name: "Pipeline" })).toBeVisible();
  const proposalCard = page
    .locator(".proposal .deal-card")
    .filter({ hasText: "Renewal planning" });
  await expect(proposalCard).toBeVisible();
  await expect(proposalCard.getByText("50%", { exact: true })).toBeVisible();
  await page.reload();
  await expect(
    page.locator(".proposal").getByText("Renewal planning"),
  ).toBeVisible();
  const returnsEarlier = page.getByRole("button", {
    name: "Move Returns workflow earlier",
  });
  await returnsEarlier.click();
  await page.reload();
  const qualifiedCards = page.locator(".qualified .deal-card h3");
  await expect(qualifiedCards.first()).toHaveText("Returns workflow");
});

test("new deals can be created directly at a stage with its default probability", async ({
  page,
}) => {
  await page.goto("/pipeline");
  await page
    .locator(".qualified")
    .getByRole("link", { name: "Add deal" })
    .click();
  await expect(page.getByRole("heading", { name: "New deal" })).toBeVisible();
  await expect(page.getByLabel("Stage")).toHaveValue("Qualified");
  await expect(page.getByLabel("Probability (%)")).toHaveValue("25");
  await page.getByLabel("Name").fill("E2E Qualified Deal");
  await page
    .locator("label")
    .filter({ hasText: "Organization" })
    .locator("select")
    .selectOption({ label: "Kitewell Labs" });
  await page
    .getByLabel("Primary contact")
    .selectOption({ label: "Amara Cole" });
  await page.getByLabel("Value (USD)").fill("600");
  const createDeal = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/deals") &&
      response.request().method() === "POST" &&
      response.status() === 201,
  );
  await page.getByRole("button", { name: "Save" }).click();
  await createDeal;
  await page.goto("/pipeline");
  await expect(
    page.locator(".qualified").getByText("E2E Qualified Deal"),
  ).toBeVisible();
});

test("terminal deals cannot move and failed moves retain the visible card", async ({
  page,
}) => {
  await page.goto("/pipeline");
  const wonStage = page.getByRole("combobox", {
    name: "Stage for Regional dispatch",
  });
  await expect(wonStage.getByRole("option", { name: "New" })).toBeDisabled();
  await page.route("**/api/pipeline/deals/*/placement", (route) =>
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ detail: "Move failed" }),
    }),
  );
  await page
    .getByRole("combobox", { name: "Stage for Renewal planning" })
    .selectOption("Proposal");
  await expect(page.getByRole("alert")).toContainText("Move failed");
  await expect(
    page.locator(".new").getByText("Renewal planning"),
  ).toBeVisible();
});
