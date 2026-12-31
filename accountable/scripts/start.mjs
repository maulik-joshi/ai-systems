import { readFileSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const uv = process.platform === "win32" ? "uv.exe" : "uv";
const env = { ...process.env };

function loadDotEnv() {
  try {
    const contents = readFileSync(".env", "utf8");
    for (const line of contents.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!match || match[1] in env) continue;
      let value = match[2];
      if (
        value.length >= 2 &&
        ((value.startsWith('"') && value.endsWith('"')) ||
          (value.startsWith("'") && value.endsWith("'")))
      ) {
        value = value.slice(1, -1);
      }
      env[match[1]] = value;
    }
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

loadDotEnv();
if (env.SUPABASE_URL && !env.VITE_SUPABASE_URL) {
  env.VITE_SUPABASE_URL = env.SUPABASE_URL;
}
if (env.SUPABASE_PUBLISHABLE_KEY && !env.VITE_SUPABASE_PUBLISHABLE_KEY) {
  env.VITE_SUPABASE_PUBLISHABLE_KEY = env.SUPABASE_PUBLISHABLE_KEY;
}

const migrate = spawnSync(
  uv,
  [
    "run",
    "python",
    "-c",
    "from backend.db.migrate import upgrade_database; upgrade_database()",
  ],
  {
    cwd: process.cwd(),
    env: { ...env, ACCOUNTABLE_TEST_AUTH: "0" },
    stdio: "inherit",
    shell: false,
  },
);
if (migrate.status !== 0) process.exit(migrate.status ?? 1);

const build = spawnSync(npm, ["run", "build", "--workspace", "frontend"], {
  cwd: process.cwd(),
  env,
  stdio: "inherit",
  shell: process.platform === "win32",
});
if (build.status !== 0) process.exit(build.status ?? 1);

const server = spawn(
  uv,
  [
    "run",
    "uvicorn",
    "backend.main:app",
    "--host",
    env.HOST || (env.PORT ? "0.0.0.0" : "127.0.0.1"),
    "--port",
    env.PORT || "8000",
  ],
  {
    cwd: process.cwd(),
    env: { ...env, ACCOUNTABLE_TEST_AUTH: "0" },
    stdio: "inherit",
  },
);

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  server.kill();
  process.exit(code);
}

server.on("exit", (code) => {
  if (!stopping) stop(code ?? 1);
});
server.on("error", (error) => {
  console.error(`Could not start the production server: ${error.message}`);
  stop(1);
});
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
