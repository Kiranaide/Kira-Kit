import { dirname, posix, relative } from "node:path";
import ts from "typescript";

/** Consumer import aliases (kira-kit.json `aliases`), with defaults. */
export interface ImportAliases {
  components: string;
  ui: string;
  hooks: string;
  lib: string;
  utils?: string;
}

/** Longest prefixes first so "@/components/ui/" beats "@/components/". */
const PREFIX_RULES: Array<[string, keyof Omit<ImportAliases, "utils">]> = [
  ["@/components/ui/", "ui"],
  ["@/hooks/", "hooks"],
  ["@/lib/", "lib"],
  ["@/components/", "components"],
];

const TS_EXT_RE = /\.(tsx|ts|mts|cts)$/;
const JS_EXT_RE = /\.(jsx|js|mjs|cjs)$/;
const ANY_MOD_EXT_RE = /\.(tsx|ts|mts|cts|jsx|js|mjs|cjs)$/;

function rewriteSpecifier(specifier: string, aliases: ImportAliases): string {
  if (specifier === "@/lib/utils" && aliases.utils) return aliases.utils;

  for (const [prefix, key] of PREFIX_RULES) {
    if (specifier.startsWith(prefix)) {
      return `${aliases[key]}/${specifier.slice(prefix.length)}`;
    }
  }

  return specifier;
}

/**
 * Rewrite kit-internal "@/…" import specifiers to the consumer's aliases.
 * Handles both quote styles; npm specifiers (incl. `cn`) are untouched.
 */
export function rewriteImports(
  content: string,
  aliases: ImportAliases,
): string {
  return content.replace(
    /(["'])@\/[^"']*\1/g,
    (match: string, quote: string) =>
      quote + rewriteSpecifier(match.slice(1, -1), aliases) + quote,
  );
}

function formatRelocatedSpecifier(
  originalSpecifier: string,
  fromTarget: string,
  toTarget: string,
): string {
  let rel = relative(dirname(fromTarget), toTarget).replaceAll("\\", "/");
  const jsExt = originalSpecifier.match(JS_EXT_RE)?.[0];

  if (TS_EXT_RE.test(originalSpecifier)) {
    // Keep the target's TypeScript extension.
  } else if (jsExt) {
    rel = rel.replace(TS_EXT_RE, jsExt);
  } else {
    rel = rel.replace(TS_EXT_RE, "");

    if (rel.endsWith("/index") && !originalSpecifier.endsWith("/index")) {
      rel = rel.slice(0, -"/index".length);
    }
  }

  return rel.startsWith(".") ? rel : `./${rel}`;
}

function collectModuleSpecifierLiterals(
  sourceFile: ts.SourceFile,
): ts.StringLiteral[] {
  const literals: ts.StringLiteral[] = [];

  const visit = (node: ts.Node): void => {
    if (
      ts.isImportDeclaration(node) &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      literals.push(node.moduleSpecifier);
    } else if (
      ts.isExportDeclaration(node) &&
      node.moduleSpecifier !== undefined &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      literals.push(node.moduleSpecifier);
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length > 0 &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      // SAFETY: guarded by ts.isStringLiteral above.
      literals.push(node.arguments[0] as ts.StringLiteral);
    }

    ts.forEachChild(node, visit);
  };

  visit(sourceFile);

  return literals;
}

interface TextEdit {
  start: number;
  end: number;
  text: string;
}

function planRelativeEdit(
  literal: ts.StringLiteral,
  sourceFile: ts.SourceFile,
  content: string,
  sourceDir: string,
  targetPath: string,
  installedTargets: ReadonlyMap<string, string>,
): TextEdit | null {
  const specifier = literal.text;

  if (!specifier.startsWith(".")) return null;

  const resolved = posix.normalize(posix.join(sourceDir, specifier));

  const depTarget =
    installedTargets.get(resolved) ??
    installedTargets.get(resolved.replace(ANY_MOD_EXT_RE, ""));

  if (!depTarget) return null;

  const nextSpecifier = formatRelocatedSpecifier(
    specifier,
    targetPath,
    depTarget,
  );

  if (nextSpecifier === specifier) return null;

  const start = literal.getStart(sourceFile);
  const quote = content[start] === "'" ? "'" : '"';
  const escapedSpecifier = nextSpecifier.replaceAll(quote, `\\${quote}`);

  return {
    start,
    end: literal.getEnd(),
    text: `${quote}${escapedSpecifier}${quote}`,
  };
}

/**
 * Rewrite relative imports whose target file in the install plan was relocated
 * (e.g. via an explicit `file.target`), preserving quote style and extension
 * conventions.
 */
export function rewriteRelativeImports(
  content: string,
  fileName: string,
  sourcePath: string,
  targetPath: string,
  installedTargets: ReadonlyMap<string, string>,
): string {
  if (installedTargets.size === 0) return content;

  const sourceFile = ts.createSourceFile(
    fileName,
    content,
    ts.ScriptTarget.Latest,
    true,
    fileName.endsWith(".ts") ? ts.ScriptKind.TS : ts.ScriptKind.TSX,
  );

  const sourceDir = posix.dirname(sourcePath);
  const edits: TextEdit[] = [];

  for (const literal of collectModuleSpecifierLiterals(sourceFile)) {
    const edit = planRelativeEdit(
      literal,
      sourceFile,
      content,
      sourceDir,
      targetPath,
      installedTargets,
    );

    if (edit) edits.push(edit);
  }

  if (edits.length === 0) return content;

  let next = content;

  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    next = next.slice(0, edit.start) + edit.text + next.slice(edit.end);
  }

  return next;
}

/** Prepend a "use client" directive unless one already leads the file. */
export function prependUseClient(content: string): string {
  if (/^\s*(["'])use client\1/.test(content)) return content;

  return `"use client";\n\n${content}`;
}
