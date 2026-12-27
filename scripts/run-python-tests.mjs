#!/usr/bin/env node
/**
 * Cross-platform Python test runner (Windows + Linux + macOS).
 * Uses LENS_VIDEO_PYTHON if set, otherwise probes local venv and system Python.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function findPython() {
  if (process.env.LENS_VIDEO_PYTHON) {
    return [process.env.LENS_VIDEO_PYTHON, []];
  }
  const venvCandidates = process.platform === "win32"
    ? [path.join(repoRoot, ".venv", "Scripts", "python.exe")]
    : [path.join(repoRoot, ".venv", "bin", "python")];
  for (const candidate of venvCandidates) {
    if (fs.existsSync(candidate)) return [candidate, []];
  }
  const candidates = process.platform === "win32"
    ? [["py", ["-3"]], ["python", []], ["python3", []]]
    : [["python3", []], ["python", []]];
  for (const [cmd, prefix] of candidates) {
    const probe = spawnSync(cmd, [...prefix, "--version"], { stdio: "ignore" });
    if (probe.status === 0) return [cmd, prefix];
  }
  console.error("Could not find Python 3. Install Python 3.11+ or set LENS_VIDEO_PYTHON.");
  process.exit(1);
}

const [cmd, prefix] = findPython();
const extraArgs = process.argv.slice(2);
const args = [...prefix, "-m", "unittest", "discover", "-s", "tests", "-v", ...extraArgs];
const res = spawnSync(cmd, args, {
  cwd: repoRoot,
  stdio: "inherit",
  env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" },
});
process.exit(res.status ?? 1);
