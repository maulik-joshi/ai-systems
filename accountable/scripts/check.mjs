import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const quick = process.argv.includes("--quick");
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const uv = process.platform === "win32" ? "uv.exe" : "uv";
const gitleaks = (() => {
  if (process.env.GITLEAKS) return process.env.GITLEAKS;
  if (process.platform !== "win32") return "gitleaks";

  const packages = join(
    process.env.LOCALAPPDATA ?? join(homedir(), "AppData", "Local"),
    "Microsoft",
    "WinGet",
    "Packages",
  );
  if (!existsSync(packages)) return "gitleaks";
  const packageDirectory = readdirSync(packages).find((name) =>
    name.startsWith("Gitleaks.Gitleaks_"),
  );
  return packageDirectory
    ? join(packages, packageDirectory, "gitleaks.exe")
    : "gitleaks";
})();

const commands = [
  [npm, ["exec", "prettier", "--", "--check", "frontend"]],
  [npm, ["exec", "eslint", "--", "frontend/src"]],
  [uv, ["run", "ruff", "format", "--check", "backend"]],
  [uv, ["run", "ruff", "check", "backend"]],
  [npm, ["exec", "tsc", "--", "-b", "frontend/tsconfig.json"]],
  [uv, ["run", "ty", "check", "backend"]],
  [gitleaks, ["dir", "--config", ".gitleaks.toml", "--redact", "."]],
  [npm, ["run", "test", ...(quick ? ["--", "--quick"] : [])]],
];

for (const [command, args] of commands) {
  const child = spawnSync(command, args, {
    cwd: process.cwd(),
    shell: process.platform === "win32",
    stdio: "inherit",
  });
  if (child.status !== 0) process.exit(child.status ?? 1);
}
