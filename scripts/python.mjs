import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

export const python = path.resolve(
  process.platform === "win32"
    ? ".venv/Scripts/python.exe"
    : ".venv/bin/python",
);
export function runPython(args, options = {}) {
  if (!existsSync(python))
    throw new Error("Python environment missing. Run npm run setup first.");
  const result = spawnSync(python, args, {
    stdio: "inherit",
    env: { ...process.env, DJANGO_DEBUG: process.env.DJANGO_DEBUG || "true" },
    ...options,
  });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(`Python command exited with ${result.status}`);
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve("scripts/python.mjs")
) {
  try {
    runPython(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
