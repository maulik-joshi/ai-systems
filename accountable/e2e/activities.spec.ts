import { test, expect } from "./fixtures";

test("activity can link to both contact and deal, then be edited and completed",async({page})=>{
  await page.goto("/contacts");
  await page.getByRole("row").filter({hasText:"Amara Cole"}).getByRole("button",{name:"View"}).click();
  await page.getByLabel("Type").selectOption("call");
  await page.getByLabel("Description").fill("E2E check-in");
  await page.getByLabel("Also link to deal").selectOption({label:"Renewal planning"});
  await page.getByLabel("Follow-up date").fill("2099-01-01");
  await page.getByRole("button",{name:"Add activity"}).click();
  await expect(page.getByText("E2E check-in")).toBeVisible();
  await page.getByRole("button",{name:"Edit"}).last().click();
  await page.getByLabel("Description").fill("E2E revised check-in");
  await page.getByRole("button",{name:"Save activity"}).click();
  await expect(page.getByText("E2E revised check-in")).toBeVisible();
  await page.getByRole("button",{name:"Mark done"}).first().click();
  await expect(page.getByText(/Follow-up completed/)).toBeVisible();
  await page.goto("/deals");
  await page.getByRole("textbox",{name:"Search"}).fill("Renewal planning");
  await page.getByRole("row").filter({hasText:"Renewal planning"}).getByRole("button",{name:"View"}).click();
  await expect(page.getByText("E2E revised check-in")).toBeVisible();
});

test("stage changes appear in the deal timeline and dashboard",async({page})=>{
  await page.goto("/pipeline");
  const stageMove=page.waitForResponse(response=>response.url().includes("/api/pipeline/deals/")&&response.url().endsWith("/placement")&&response.status()===200);
  await page.getByRole("combobox",{name:"Stage for Renewal planning"}).selectOption("Negotiation");
  await stageMove;
  await page.goto("/deals");
  await page.getByRole("textbox",{name:"Search"}).fill("Renewal planning");
  await page.getByRole("row").filter({hasText:"Renewal planning"}).getByRole("button",{name:"View"}).click();
  await expect(page.getByText("Renewal planning moved from New to Negotiation")).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.getByText("Deal moved from New to Negotiation")).toBeVisible();
});
