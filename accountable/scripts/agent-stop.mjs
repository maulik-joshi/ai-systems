import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const input = readFileSync(0, "utf8");
let payload = {};
try {
  payload = JSON.parse(input);
} catch {
  payload = {};
}

const sessionId = payload.sessionId ?? payload.session_id ?? "unknown";
const markerDirectory = join(tmpdir(), "accountable-agent-stop");
const marker = join(
  markerDirectory,
  String(sessionId).replace(/[^a-zA-Z0-9_-]/g, "_"),
);
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const command = process.env.ACCOUNTABLE_AGENT_STOP_COMMAND;
const result = command
  ? spawnSync(command, {
      cwd: process.cwd(),
      shell: true,
      encoding: "utf8",
    })
  : spawnSync(npm, ["run", "check:quick"], {
      cwd: process.cwd(),
      shell: process.platform === "win32",
      encoding: "utf8",
    });

if (result.status === 0) {
  if (existsSync(marker)) rmSync(marker);
  process.stdout.write("{}\n");
  process.exit(0);
}

if (existsSync(marker)) {
  process.stderr.write(
    "npm run check:quick still fails; allowing this stop after the one retry.\n",
  );
  rmSync(marker);
  process.stdout.write("{}\n");
  process.exit(0);
}

mkdirSync(markerDirectory, { recursive: true });
writeFileSync(marker, "blocked once\n");
const output = `${result.stdout ?? ""}${result.stderr ?? ""}`.trim();
const reason = [
  "npm run check:quick failed. Fix the reported failures, then finish the turn again.",
  output.slice(-12000),
]
  .filter(Boolean)
  .join("\n\n");
process.stdout.write(`${JSON.stringify({ decision: "block", reason })}\n`);
