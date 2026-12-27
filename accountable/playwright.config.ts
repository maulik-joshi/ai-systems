import { defineConfig, devices } from "@playwright/test";
import path from "node:path";

const testDb=path.resolve(process.cwd(),".tmp-playwright.db");

export default defineConfig({
  testDir:"./e2e",
  timeout:30_000,
  use:{baseURL:"http://127.0.0.1:5173",trace:"retain-on-failure"},
  projects:[{name:"chromium",use:{...devices["Desktop Chrome"],channel:"chrome"}}],
  webServer:[
    {command:`uv run uvicorn backend.main:app --host 127.0.0.1 --port 8000`,url:"http://127.0.0.1:8000/docs",reuseExistingServer:false,env:{ACCOUNTABLE_DB:testDb}},
    {command:"npm run dev -w accountable-frontend -- --host 127.0.0.1 --port 5173",url:"http://127.0.0.1:5173",reuseExistingServer:false}
  ]
});
