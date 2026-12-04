import type { Check, CheckContext, Finding, SourceFile } from "./types";

function needsDataSlot(file: SourceFile, ctx: CheckContext) {
  if (file.name.startsWith("hooks/") || file.name.startsWith("lib/")) {
    return false;
  }

  const item = ctx.items.get(file.name);

  return !(
    item?.type === "registry:ui" &&
    item.files.length > 1 &&
    file.path.endsWith(".ts") &&
    file.name !== `ui/${item.name}`
  );
}

/**
 * Check 4: `data-slot` on the root of every component, and cva users export
 * their `*Variants`.
 */
export const dataSlotAndCva: Check = (file, ctx) => {
  // Demo pages are route views, not registry UI components — they render
  // examples rather than owning component root slots or named *Variants exports.
  if (file.name.startsWith("pages/")) return [];

  const findings: Finding[] = [];
  const content = file.content;

  // Hooks and lib modules render no DOM, so they can't carry data-slot attributes.
  // Accept both JSX (`data-slot=`) and createElement (`"data-slot":`) forms.
  if (
    needsDataSlot(file, ctx) &&
    !content.includes("data-slot=") &&
    !/["']data-slot["']\s*:/.test(content)
  ) {
    findings.push({
      checkId: "data-slot-cva",
      severity: "warning",
      file: file.name,
      message: "no `data-slot=` found in component file.",
    });
  }

  const usesCva =
    content.includes("class-variance-authority") || /\bcva\s*\(/.test(content);

  const exportsVariants =
    /export\s+(?:const|function|var)\s+\w*Variants/.test(content) ||
    /export\s*\{[^}]*Variants/.test(content);

  if (usesCva && !exportsVariants) {
    findings.push({
      checkId: "data-slot-cva",
      severity: "warning",
      file: file.name,
      message: "uses cva but exports no `*Variants`.",
    });
  }

  return findings;
};
