import { test, expect } from "./fixtures";

test("dashboard starts with sample totals and charts",async({page})=>{
  const pageErrors:string[]=[];
  page.on("pageerror",error=>pageErrors.push(error.message));
  await page.goto("/dashboard");
  await expect(page.getByText("$2,300,000")).toBeVisible();
  await expect(page.getByText("$780,000")).toBeVisible();
  await expect(page.getByText("$300,000")).toBeVisible();
  await expect(page.getByRole("application",{name:/Monthly revenue and deals won/})).toBeVisible();
  await expect(page.getByText("Sales funnel")).toBeVisible();
  const fonts=await page.evaluate(async()=>{
    await document.fonts.ready;
    return {
      sans:document.fonts.check('16px "Instrument Sans"'),
      serif:document.fonts.check('16px "Instrument Serif"'),
      mono:document.fonts.check('16px "JetBrains Mono"'),
    };
  });
  expect(fonts).toEqual({sans:true,serif:true,mono:true});
  expect(pageErrors).toEqual([]);
});

test("dashboard navigation follows the Forecast Desk and opens a new deal",async({page})=>{
  await page.goto("/dashboard");
  await expect(page.getByText("WORKSPACE")).toBeVisible();
  await expect(page.getByRole("link",{name:"Dashboard"})).toHaveAttribute("aria-current","page");
  await expect(page.getByText("Last 12 months")).toBeVisible();
  await expect(page.getByRole("link",{name:"+ New deal"})).toHaveAttribute("href","/deals?stage=New");
  await expect(page.getByText(/^Monthly results, [A-Z][a-z]{2} to [A-Z][a-z]{2}$/)).toBeVisible();
  await page.getByRole("link",{name:"+ New deal"}).click();
  await expect(page.getByRole("heading",{name:"New deal"})).toBeVisible();
});

test("winning a deal updates expected and historical values from its win snapshot",async({page})=>{
  await page.goto("/pipeline");
  const before=await page.getByText("$2,300,000").first().textContent();
  const stageMove=page.waitForResponse(response=>response.url().includes("/api/pipeline/deals/")&&response.url().endsWith("/placement")&&response.status()===200);
  await page.getByRole("combobox",{name:"Stage for Renewal planning"}).selectOption("Won");
  await stageMove;
  await page.goto("/dashboard");
  await expect(page.getByText("$1,800,000")).toBeVisible();
  await expect(page.getByText("$747,850").first()).toBeVisible();
  await page.goto("/deals");
  await page.getByRole("textbox",{name:"Search"}).fill("Regional dispatch");
  await page.getByRole("row").filter({hasText:"Regional dispatch"}).getByRole("button",{name:"Edit"}).click();
  await page.getByLabel("Value (USD)").fill("999");
  await page.getByRole("button",{name:"Save"}).click();
  await page.goto("/dashboard");
  await expect(page.getByText("$747,850").first()).toBeVisible();
  expect(before).toBe("$2,300,000");
});
