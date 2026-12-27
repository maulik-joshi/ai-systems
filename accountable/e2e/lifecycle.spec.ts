import { test, expect } from "./fixtures";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import path from "node:path";

test("dashboard and navigation start correctly", async ({page})=>{
  await page.goto("/dashboard");
  await expect(page.getByRole("heading",{name:"Sales overview"})).toBeVisible();
  await expect(page.getByText("$2,300,000")).toBeVisible();
  await page.getByRole("link",{name:"Pipeline",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Pipeline"})).toBeVisible();
  await expect(page.locator(".column-title").filter({hasText:"New"})).toBeVisible();
});

test("records persist after reload and reset affects only the isolated test database",async({page})=>{
  await page.goto("/organizations");
  await page.getByRole("button",{name:"+ Add"}).click();
  await page.getByLabel("Name").fill("E2E Persistence Marker");
  await page.getByRole("button",{name:"Save"}).click();
  await page.reload();
  await expect(page.getByText("E2E Persistence Marker")).toBeVisible();
  const testDatabase=process.env.ACCOUNTABLE_E2E_DB;
  expect(testDatabase).toBeTruthy();
  const sentinel=path.join(process.cwd(),"test-results",`accountable-user-sentinel-${randomUUID()}.db`);
  const uv=process.platform==="win32"?"uv.exe":"uv";
  try{
    const createSentinel=spawnSync(uv,["run","python","-c","import sqlite3,sys; c=sqlite3.connect(sys.argv[1]); c.execute('create table sentinel(value text)'); c.execute('insert into sentinel values (?)',('protected',)); c.commit()",sentinel],{cwd:process.cwd(),encoding:"utf8"});
    expect(createSentinel.status,createSentinel.stderr||createSentinel.stdout).toBe(0);
    const result=spawnSync(process.execPath,["scripts/seed.mjs"],{
      cwd:process.cwd(),
      encoding:"utf8",
      env:{...process.env,ACCOUNTABLE_DB:testDatabase},
    });
    expect(result.status,result.stderr||result.stdout).toBe(0);
    const checkSentinel=spawnSync(uv,["run","python","-c","import sqlite3,sys; print(sqlite3.connect(sys.argv[1]).execute('select value from sentinel').fetchone()[0])",sentinel],{cwd:process.cwd(),encoding:"utf8"});
    expect(checkSentinel.status,checkSentinel.stderr||checkSentinel.stdout).toBe(0);
    expect(checkSentinel.stdout.trim()).toBe("protected");
    await page.reload();
    await expect(page.getByText("E2E Persistence Marker")).toHaveCount(0);
    await expect(page.getByText("Kitewell Labs")).toBeVisible();
  }finally{
    rmSync(sentinel,{force:true});
  }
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
