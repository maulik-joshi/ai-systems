import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { relative, resolve } from "node:path";

const lefthook =
  process.platform === "win32"
    ? resolve("node_modules/.bin/lefthook.cmd")
    : resolve("node_modules/.bin/lefthook");
const result = spawnSync(lefthook, ["install", "--force"], {
  cwd: process.cwd(),
  env: {
    ...process.env,
    LEFTHOOK_CONFIG: resolve("lefthook.yml"),
  },
  shell: process.platform === "win32",
  stdio: "inherit",
});
if (result.status !== 0) process.exit(result.status ?? 1);

const gitRoot = spawnSync("git", ["rev-parse", "--show-toplevel"], {
  cwd: process.cwd(),
  encoding: "utf8",
}).stdout.trim();
const hooksPath = spawnSync("git", ["rev-parse", "--git-path", "hooks"], {
  cwd: process.cwd(),
  encoding: "utf8",
}).stdout.trim();
const hookPath = resolve(hooksPath, "pre-commit");
const configPath = relative(gitRoot, resolve("lefthook.yml")).replaceAll(
  "\\",
  "/",
);
const hook = readFileSync(hookPath, "utf8");
const configLine = `export LEFTHOOK_CONFIG=${configPath}`;
const withConfig = hook.includes(configLine)
  ? hook
  : hook.replace(
      /^#![^\r\n]*(?:\r\n|\n)/,
      (shebang) => `${shebang}${configLine}\n`,
    );
writeFileSync(hookPath, withConfig);
