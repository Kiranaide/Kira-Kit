import { extractImports, type ExtractedImports } from "../registry/extract";

export interface SourceFile {
  /** Display name, e.g. "ui/button" or "hooks/use-reduced-motion". */
  name: string;
  /** Absolute or repo-relative path. */
  path: string;
  content: string;
  /** Memoized AST imports populated once per file by the runner. */
  imports?: ExtractedImports;
}

/** Return memoized imports when populated by the runner, else parse on demand. */
export function getImports(file: SourceFile): ExtractedImports {
  return file.imports ?? extractImports(file.content, file.path);
}

export interface CheckContext {
  /** Combined src/index.css (or equivalent) for animation token checks. */
  indexCss: string;
  /** Registry metadata by item name (for checks 1 and 10). */
  items: Map<string, ItemMeta>;
  /** Imports by canonical name for UI items that distribute several files. */
  uiItemImports?: Map<string, ExtractedImports[]>;
  /** Consumer icon library; lucide imports count as tabler declarations. */
  iconLibrary?: string;
}

export interface ItemMeta {
  /** Canonical registry item name (e.g. "color-picker" vs "color-picker-lib"). */
  name: string;
  /** Registry item type (e.g. "registry:ui", "registry:lib", "registry:hook"). */
  type?: string;
  dependencies: string[];
  registryDependencies: string[];
  /** File paths (like "ui/button.tsx") owned by the item. */
  files: string[];
  description: string;
  categories: string[];
}

export type Severity = "error" | "warning";

export interface Finding {
  checkId: string;
  severity: Severity;
  file: string;
  line?: number;
  col?: number;
  message: string;
}

export type Check = (file: SourceFile, ctx: CheckContext) => Finding[];

export const BUILTIN_IMPORTS = new Set([
  "react",
  "react-dom",
  "react/jsx-runtime",
  "react/jsx-dev-runtime",
]);
