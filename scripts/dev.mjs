import { spawn, spawnSync } from "node:child_process";
import path from "node:path";
import { existsSync } from "node:fs";

if (existsSync(".env")) process.loadEnvFile(".env");

const python = path.resolve(
  process.platform === "win32"
    ? ".venv/Scripts/python.exe"
    : ".venv/bin/python",
);
if (!existsSync(python)) throw new Error("Run npm run setup first.");
const env = { ...process.env, DJANGO_DEBUG: "true", PYTHONUNBUFFERED: "1" };
const processes = [
  spawn(
    python,
    [
      "-m",
      "uvicorn",
      "config.asgi:application",
      "--app-dir",
      "backend",
      "--host",
      "127.0.0.1",
      "--port",
      "8000",
      "--no-access-log",
      "--reload",
      "--reload-dir",
      "backend",
    ],
    {
      env,
      stdio: "inherit",
      windowsHide: true,
      detached: process.platform === "win32",
    },
  ),
  spawn(python, ["backend/manage.py", "process_webhooks"], {
    env,
    stdio: "inherit",
    windowsHide: true,
  }),
  spawn(
    process.execPath,
    [
      path.resolve("node_modules/next/dist/bin/next"),
      "dev",
      "apps/web",
      "--hostname",
      "0.0.0.0",
      "--port",
      "3000",
    ],
    {
      env,
      stdio: "inherit",
      windowsHide: true,
      detached: process.platform === "win32",
    },
  ),
];
let stopping = false;
function stop() {
  if (stopping) return;
  stopping = true;
  for (const child of processes) {
    if (process.platform === "win32" && child.pid)
      spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
        stdio: "ignore",
        windowsHide: true,
      });
    else child.kill();
  }
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
for (const child of processes)
  child.on("exit", (code) => {
    if (!stopping) {
      console.error(
        `Service exited (${code}); stopping the remaining services.`,
      );
      stop();
      process.exitCode = code || 1;
    }
  });
