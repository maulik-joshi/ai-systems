import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

const run = (command, args) => {
  const child = spawnSync(command, args, {
    cwd: process.cwd(),
    shell: process.platform === "win32",
    stdio: "inherit",
  });
  return child.status === 0 ? 0 : (child.status ?? 1);
};

const git = (args, options = {}) =>
  spawnSync("git", args, {
    cwd: process.cwd(),
    encoding: "utf8",
    ...options,
  });

const prefix = git(["rev-parse", "--show-prefix"]).stdout.trim();
const repoRoot = git(["rev-parse", "--show-toplevel"]).stdout.trim();
const staged = git(["diff", "--cached", "--name-only", "--diff-filter=ACMR"])
  .stdout.trim()
  .split(/\r?\n/)
  .filter(Boolean)
  .map((file) => ({
    gitPath: file,
    localPath:
      prefix && file.startsWith(prefix) ? file.slice(prefix.length) : file,
  }));
const existing = staged.filter(({ localPath }) => existsSync(localPath));
const prettierFiles = existing.filter((file) =>
  /\.(?:[cm]?js|tsx?|json|css|md|ya?ml)$/.test(file.localPath),
);
const pythonFiles = existing.filter(({ localPath }) =>
  localPath.endsWith(".py"),
);

if (prettierFiles.length) {
  const status = run("npm", [
    "exec",
    "prettier",
    "--",
    "--write",
    ...prettierFiles.map(({ localPath }) => localPath),
  ]);
  if (status !== 0) process.exit(status);
}
if (pythonFiles.length) {
  const uv = process.platform === "win32" ? "uv.exe" : "uv";
  const status = run(uv, [
    "run",
    "ruff",
    "format",
    ...pythonFiles.map(({ localPath }) => localPath),
  ]);
  if (status !== 0) process.exit(status);
}
if (staged.length) {
  const status = spawnSync(
    "git",
    ["add", "--", ...staged.map(({ gitPath }) => gitPath)],
    {
      cwd: repoRoot,
      stdio: "inherit",
    },
  );
  process.exit(status.status === 0 ? 0 : (status.status ?? 1));
}
