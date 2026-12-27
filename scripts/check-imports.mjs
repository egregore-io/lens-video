#!/usr/bin/env node
/**
 * Verify plugin UI source imports only `@lens/plugin`, permitted runtime/test
 * packages, and local relative paths within this repository — never Lens
 * internal `@/...` paths or relative escapes outside the plugin folder.
 */
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const uiDir = path.join(repoRoot, "ui");

const ALLOWED_PROD_PACKAGES = new Set(["@lens/plugin", "react", "react-dom", "lucide-react"]);
const ALLOWED_TEST_PACKAGES = new Set([
  ...ALLOWED_PROD_PACKAGES,
  "vitest",
  "@testing-library/react",
]);

const IMPORT_RE = /(?:import|export)\s+(?:[^"'`]*?\s+from\s+)?["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g;

const violations = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
      continue;
    }
    if (!/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(entry.name)) continue;
    const rel = path.relative(repoRoot, full).replace(/\\/g, "/");
    const isTest = /\.test\.(ts|tsx|js|jsx)$/.test(entry.name);
    const allowed = isTest ? ALLOWED_TEST_PACKAGES : ALLOWED_PROD_PACKAGES;
    const text = fs.readFileSync(full, "utf8");
    for (const match of text.matchAll(IMPORT_RE)) {
      const spec = match[1] || match[2];
      if (!spec) continue;
      if (spec.startsWith("@/")) {
        violations.push(`${rel}: forbidden Lens internal import "${spec}"`);
        continue;
      }
      if (spec.startsWith(".")) {
        const resolved = path.resolve(path.dirname(full), spec);
        if (!resolved.startsWith(repoRoot + path.sep) && resolved !== repoRoot) {
          violations.push(`${rel}: relative import escapes repository "${spec}"`);
        }
        continue;
      }
      const pkgName = spec.startsWith("@")
        ? spec.split("/").slice(0, 2).join("/")
        : spec.split("/")[0];
      if (!allowed.has(pkgName)) {
        violations.push(`${rel}: disallowed package import "${spec}"`);
      }
    }
  }
}

walk(uiDir);

if (violations.length > 0) {
  console.error("Plugin import boundary check failed:");
  for (const line of violations) console.error(`  - ${line}`);
  process.exit(1);
}
console.log("Plugin import boundary check passed (0 violations).");
