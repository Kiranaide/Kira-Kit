import { readdirSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";

const IGNORED_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  ".next",
  ".turbo",
  "out",
  "build",
  "coverage",
  ".vercel",
  ".cache",
]);

const SOURCE_FILE_RE = /\.(tsx?|jsx?)$/;

function walk(dir: string, out: string[]): void {
  let entries;

  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    if (IGNORED_DIRS.has(entry.name)) continue;

    const full = join(dir, entry.name);

    if (entry.isDirectory()) {
      walk(full, out);
    } else if (SOURCE_FILE_RE.test(entry.name)) {
      out.push(full);
    }
  }
}

/** Recursively collect TS/JS source files under `dir`, skipping build/vendor dirs. */
export function collectSourceFiles(dir: string): string[] {
  const out: string[] = [];

  walk(dir, out);

  return out;
}

function isNestedUnder(child: string, parent: string): boolean {
  const rel = relative(parent, child);

  return (
    rel === "" ||
    (rel !== ".." && !rel.startsWith(`..${sep}`) && !isAbsolute(rel))
  );
}

/** Collapse overlapping directory roots so nested subtrees are walked only once. */
export function collapseRoots(roots: readonly string[]): string[] {
  const normalized = [...new Set(roots.map((root) => resolve(root)))].sort(
    (a, b) => a.length - b.length,
  );

  const kept: string[] = [];

  for (const dir of normalized) {
    if (kept.some((parent) => isNestedUnder(dir, parent))) continue;
    kept.push(dir);
  }

  return kept;
}

/** Collect unique TS/JS source files across one or more roots without duplicate walks. */
export function collectSourceFilesInRoots(roots: readonly string[]): string[] {
  const out = new Set<string>();

  for (const root of collapseRoots(roots)) {
    for (const file of collectSourceFiles(root)) {
      out.add(file);
    }
  }

  return [...out];
}
