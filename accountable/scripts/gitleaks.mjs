import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const findGitleaks = () => {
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
};

const result = spawnSync(
  findGitleaks(),
  ["dir", "--config", ".gitleaks.toml", "--redact", "."],
  {
    cwd: process.cwd(),
    shell: process.platform === "win32",
    stdio: "inherit",
  },
);
process.exit(result.status ?? 1);
