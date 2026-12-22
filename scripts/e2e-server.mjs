import { spawn, spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";

mkdirSync(".local", { recursive: true });
const python = path.resolve(
  process.platform === "win32"
    ? ".venv/Scripts/python.exe"
    : ".venv/bin/python",
);
const database = path
  .resolve(`.local/e2e-${process.pid}.sqlite3`)
  .replaceAll("\\", "/");
const env = {
  ...process.env,
  DJANGO_DEBUG: "true",
  E2E_TESTING: "true",
  DATABASE_URL: `sqlite:///${database}`,
  DJANGO_ALLOWED_HOSTS: "localhost,127.0.0.1,testserver",
  CSRF_TRUSTED_ORIGINS: "http://127.0.0.1:3011",
  API_INTERNAL_URL: "http://127.0.0.1:8011",
  NEXT_DIST_DIR: ".next-e2e",
  PYTHONUNBUFFERED: "1",
};
for (const args of [
  ["backend/manage.py", "migrate", "--noinput"],
  ["backend/manage.py", "bootstrap_platform"],
  [
    "backend/manage.py",
    "import_legacy_content",
    "--fixture",
    "backend/fixtures/public-content.json",
  ],
  ["backend/manage.py", "seed_e2e"],
  ["backend/manage.py", "import_college_profiles", "--fixture", "backend/fixtures/college-profiles.json"],
  ["backend/manage.py", "import_national_directory", "--fixture", "backend/fixtures/national-directory.json", "--aliases", "backend/fixtures/directory-aliases.json", "--official-updates", "backend/fixtures/directory-official-fees.json", "--corrections", "backend/fixtures/directory-location-corrections.json"],
  ["backend/manage.py", "sync_discovery_content"],
  ["backend/manage.py", "sync_search_landings"],
  ["backend/manage.py", "sync_public_routes"],
]) {
  const result = spawnSync(python, args, {
    env,
    stdio: "inherit",
    windowsHide: true,
  });
  if (result.status !== 0) process.exit(result.status || 1);
}
const children = [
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
      "8011",
      "--no-access-log",
    ],
    { env, stdio: "inherit", windowsHide: true },
  ),
  spawn(
    process.execPath,
    [
      path.resolve("node_modules/next/dist/bin/next"),
      "dev",
      "apps/web",
      "--hostname",
      "127.0.0.1",
      "--port",
      "3011",
    ],
    { env, stdio: "inherit", windowsHide: true },
  ),
];
let stopping = false;
function stop() {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
for (const child of children)
  child.on("exit", (code) => {
    if (!stopping) {
      stop();
      process.exitCode = code || 1;
    }
  });
