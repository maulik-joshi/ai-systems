import { readFileSync } from "node:fs";

let payload = {};
try {
  payload = JSON.parse(readFileSync(0, "utf8"));
} catch {
  payload = {};
}

const args = payload.toolArgs ?? payload.tool_input ?? {};
const serialized = JSON.stringify(args);
const toolName = payload.toolName ?? payload.tool_name ?? payload.name ?? "";
const readOnlyTools = new Set([
  "view",
  "rg",
  "glob",
  "get_selection",
  "browser_snapshot",
  "browser_find",
  "browser_console_messages",
]);
if (
  !readOnlyTools.has(toolName) &&
  /\.env(?:$|[\\/"'\s,}:])/.test(serialized)
) {
  process.stdout.write(
    `${JSON.stringify({
      permissionDecision: "deny",
      permissionDecisionReason:
        "Edits to .env are blocked by repository policy.",
    })}\n`,
  );
} else {
  process.stdout.write("{}\n");
}
