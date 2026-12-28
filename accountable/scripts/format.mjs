import { spawnSync } from "node:child_process";

const run = (command, args) => {
  const child = spawnSync(command, args, {
    cwd: process.cwd(),
    shell: process.platform === "win32",
    stdio: "inherit",
  });
  return child.status === 0 ? 0 : (child.status ?? 1);
};

const uv = process.platform === "win32" ? "uv.exe" : "uv";
let status = run("npm", ["exec", "prettier", "--", "--write", "frontend"]);
if (status === 0) status = run(uv, ["run", "ruff", "format", "backend"]);
process.exit(status);
