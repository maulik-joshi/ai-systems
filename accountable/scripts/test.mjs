import { spawnSync } from "node:child_process";

const run = (command, args) => {
  const child = spawnSync(command, args, { stdio: "inherit", cwd: process.cwd(), shell: process.platform === "win32" });
  return child.status === 0 ? 0 : (child.status ?? 1);
};

const uv = process.platform === "win32" ? "uv.exe" : "uv";
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
let status = run(uv, ["run", "pytest"]);
if (status === 0) status = run(npm, ["run", "test", "-w", "accountable-frontend"]);
if (status === 0) status = run(npm, ["exec", "playwright", "test"]);
process.exit(status);
