import { spawnSync } from "node:child_process";
import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  readdirSync,
  copyFileSync,
} from "node:fs";
import { randomBytes } from "node:crypto";
import { runPython } from "./python.mjs";

if (!existsSync(".env")) {
  const example = readFileSync(".env.example", "utf8").replace(
    "generate-a-secret-with-npm-run-setup",
    randomBytes(48).toString("hex"),
  );
  writeFileSync(".env", example, { mode: 0o600 });
  console.log(
    "Created local environment configuration. No user account or ad account was created.",
  );
}
if (!existsSync(".venv")) {
  const result = spawnSync(
    process.env.PYTHON || "python",
    ["-m", "venv", ".venv"],
    { stdio: "inherit" },
  );
  if (result.status !== 0) process.exit(result.status || 1);
}
runPython([
  "-m",
  "pip",
  "install",
  "-r",
  "backend/requirements.lock",
  "--disable-pip-version-check",
]);
runPython(["backend/manage.py", "migrate"]);
runPython(["backend/manage.py", "bootstrap_platform"]);
if (existsSync("backend/fixtures/public-content.json"))
  runPython([
    "backend/manage.py",
    "import_legacy_content",
    "--fixture",
    "backend/fixtures/public-content.json",
  ]);
if (existsSync("backend/fixtures/college-profiles.json"))
  runPython(["backend/manage.py", "import_college_profiles", "--fixture", "backend/fixtures/college-profiles.json"]);
if (existsSync("backend/fixtures/national-directory.json"))
  runPython([
    "backend/manage.py", "import_national_directory",
    "--fixture", "backend/fixtures/national-directory.json",
    "--aliases", "backend/fixtures/directory-aliases.json",
    "--official-updates", "backend/fixtures/directory-official-fees.json",
    "--corrections", "backend/fixtures/directory-location-corrections.json",
  ]);
runPython(["backend/manage.py", "sync_discovery_content"]);
runPython(["backend/manage.py", "sync_search_landings"]);
runPython(["backend/manage.py", "sync_public_routes"]);
mkdirSync("apps/web/public", { recursive: true });
if (existsSync("public"))
  for (const file of readdirSync("public"))
    if (/\.(png|webp|jpg|jpeg|ico|svg)$/i.test(file))
      copyFileSync(`public/${file}`, `apps/web/public/${file}`);
console.log(
  "Platform ready. Create the initial owner with npm run owner, then start with npm run dev.",
);
