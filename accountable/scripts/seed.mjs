import { spawnSync } from "node:child_process";
const uv = process.platform === "win32" ? "uv.exe" : "uv";
const result = spawnSync(uv, ["run", "python", "-m", "backend.seed", "reset"], {
  stdio: "inherit",
  cwd: process.cwd(),
});
process.exit(result.status ?? 1);
