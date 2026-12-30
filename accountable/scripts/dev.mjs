import { spawn } from "node:child_process";

const uv = process.platform === "win32" ? "uv.exe" : "uv";
const npmCli = process.env.npm_execpath;
if (!npmCli) throw new Error("Start the development servers through npm.");
const backend = spawn(
  uv,
  [
    "run",
    "uvicorn",
    "backend.main:app",
    "--host",
    "127.0.0.1",
    "--port",
    "8000",
  ],
  {
    stdio: "inherit",
    cwd: process.cwd(),
    env: { ...process.env, ACCOUNTABLE_TEST_AUTH: "1" },
  },
);
const frontend = spawn(
  process.execPath,
  [
    npmCli,
    "run",
    "dev",
    "-w",
    "accountable-frontend",
    "--",
    "--host",
    "127.0.0.1",
    "--port",
    "5173",
  ],
  {
    stdio: "inherit",
    cwd: process.cwd(),
    env: { ...process.env, VITE_ACCOUNTABLE_TEST_AUTH: "true" },
  },
);

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  backend.kill();
  frontend.kill();
  process.exit(code);
}
backend.on("exit", (code) => {
  if (!stopping) stop(code ?? 1);
});
frontend.on("exit", (code) => {
  if (!stopping) stop(code ?? 1);
});
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));

for (const child of [backend, frontend]) {
  child.on("error", (error) => {
    console.error(
      `Could not start ${child === backend ? "backend" : "frontend"}: ${error.message}`,
    );
    stop(1);
  });
}
