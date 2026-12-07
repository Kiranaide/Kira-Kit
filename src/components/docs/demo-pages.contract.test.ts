import { describe, expect, it } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

const REPO_ROOT = join(import.meta.dir, "../../..");
const COMPONENT_PAGES_DIR = join(REPO_ROOT, "src/pages/components");

const CHANGELOG_DATE_RE =
  /^\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}$/;

const HEAVY_CHROME_IMPORT_PATTERNS = [
  /code-block/,
  /modern-monaco/,
  /@uiw\/react-md-editor/,
  /echarts/,
  /recharts/,
  /@dnd-kit/,
  /\bgsap\b/,
  /@gsap\/react/,
];

const SITE_CHROME_MODULES = [
  "src/main.tsx",
  "src/router.tsx",
  "src/components/site/app-layout.tsx",
  "src/components/site/root-providers.tsx",
];

interface ParsedDemoPage {
  file: string;
  content: string;
  sourceFile: ts.SourceFile;
}

function loadComponentDemoPages(): ParsedDemoPage[] {
  const files = readdirSync(COMPONENT_PAGES_DIR)
    .filter((entry) => entry.endsWith(".tsx"))
    .sort();

  return files.map((file) => {
    const fullPath = join(COMPONENT_PAGES_DIR, file);
    const content = readFileSync(fullPath, "utf8");

    const sourceFile = ts.createSourceFile(
      fullPath,
      content,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );

    return { file, content, sourceFile };
  });
}

interface ExportSummary {
  hasDefault: boolean;
  named: string[];
}

function getExportSummary(sourceFile: ts.SourceFile): ExportSummary {
  let hasDefault = false;
  const named: string[] = [];

  for (const stmt of sourceFile.statements) {
    if (ts.isExportAssignment(stmt)) {
      hasDefault = true;
      continue;
    }

    if (ts.isExportDeclaration(stmt)) {
      named.push(stmt.getText(sourceFile));
      continue;
    }

    if (!ts.canHaveModifiers(stmt)) continue;

    const mods = ts.getModifiers(stmt) ?? [];
    const isExport = mods.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    const isDefault = mods.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword);

    if (isExport && isDefault) {
      hasDefault = true;
    } else if (isExport) {
      named.push(ts.SyntaxKind[stmt.kind]);
    }
  }

  return { hasDefault, named };
}

function findUngroupedSixPlusTabArrays(page: ParsedDemoPage): string[] {
  const violations: string[] = [];

  function checkInitializer(node: ts.Expression): void {
    const unwrapped = ts.isSatisfiesExpression(node) ? node.expression : node;

    if (
      !ts.isArrayLiteralExpression(unwrapped) ||
      unwrapped.elements.length < 6
    ) {
      return;
    }

    const objects = unwrapped.elements.filter(ts.isObjectLiteralExpression);

    const isDemoTabsArray =
      objects.length >= 6 &&
      objects.every((obj) =>
        obj.properties.some(
          (prop) =>
            ts.isPropertyAssignment(prop) &&
            prop.name.getText(page.sourceFile) === "demo",
        ),
      );

    if (!isDemoTabsArray) return;

    const missingGroupCount = objects.filter(
      (obj) =>
        !obj.properties.some(
          (prop) =>
            ts.isPropertyAssignment(prop) &&
            prop.name.getText(page.sourceFile) === "group",
        ),
    ).length;

    if (missingGroupCount > 0) {
      violations.push(
        `${page.file}: ${objects.length} tabs with ${missingGroupCount} missing group`,
      );
    }
  }

  function visit(node: ts.Node): void {
    if (ts.isVariableDeclaration(node) && node.initializer) {
      checkInitializer(node.initializer);
    }

    ts.forEachChild(node, visit);
  }

  visit(page.sourceFile);

  return violations;
}

function getStaticImportSpecifiers(filePath: string): string[] {
  const content = readFileSync(filePath, "utf8");

  const sourceFile = ts.createSourceFile(
    filePath,
    content,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );

  const specifiers: string[] = [];

  for (const stmt of sourceFile.statements) {
    if (
      ts.isImportDeclaration(stmt) &&
      ts.isStringLiteral(stmt.moduleSpecifier)
    ) {
      specifiers.push(stmt.moduleSpecifier.text);
    }
  }

  return specifiers;
}

describe("component demo page contracts", () => {
  const pages = loadComponentDemoPages();

  it("exports only a default component from every demo page", () => {
    const failures: string[] = [];

    for (const page of pages) {
      const { hasDefault, named } = getExportSummary(page.sourceFile);

      if (!hasDefault) failures.push(`${page.file}: missing default export`);

      if (named.length > 0) {
        failures.push(`${page.file}: named exports (${named.join(", ")})`);
      }
    }

    expect(failures).toEqual([]);
  });

  it("keeps PageHeader version synchronized with the latest Changelog entry", () => {
    const failures: string[] = [];

    for (const page of pages) {
      const headerMatch = /<PageHeader[\s\S]*?version=["']v?([^"']+)["']/.exec(
        page.content,
      );

      const changelogMatch = /version:\s*["']v?([^"']+)["']/.exec(page.content);

      if (!headerMatch || !changelogMatch) {
        failures.push(`${page.file}: missing PageHeader or Changelog version`);
        continue;
      }

      if (headerMatch[1] !== changelogMatch[1]) {
        failures.push(
          `${page.file}: PageHeader=${headerMatch[1]} vs Changelog=${changelogMatch[1]}`,
        );
      }
    }

    expect(failures).toEqual([]);
  });

  it("formats every Changelog date as 'DD Month YYYY'", () => {
    const badDates: string[] = [];

    for (const page of pages) {
      for (const match of page.content.matchAll(/date:\s*["']([^"']+)["']/g)) {
        const value = match[1] ?? "";

        if (!CHANGELOG_DATE_RE.test(value)) {
          badDates.push(`${page.file}: "${value}"`);
        }
      }
    }

    expect(badDates).toEqual([]);
  });

  it("groups DemoTabs whenever a page defines 6 or more tabs", () => {
    const violations = pages.flatMap(findUngroupedSixPlusTabArrays);

    expect(violations).toEqual([]);
  });

  it("includes a Stress Cases showcase on every component demo page", () => {
    const missing = pages
      .filter((page) => !/stress/i.test(page.content))
      .map((page) => page.file);

    expect(missing).toEqual([]);
  });
});

describe("site chrome performance contracts", () => {
  it("never eagerly imports heavy editors, charts, DnD, or GSAP in chrome modules", () => {
    const violations: string[] = [];

    for (const relPath of SITE_CHROME_MODULES) {
      const absPath = join(REPO_ROOT, relPath);

      if (!existsSync(absPath)) continue;

      for (const spec of getStaticImportSpecifiers(absPath)) {
        if (
          HEAVY_CHROME_IMPORT_PATTERNS.some((pattern) => pattern.test(spec))
        ) {
          violations.push(`${relPath} eagerly imports "${spec}"`);
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
