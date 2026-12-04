import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { compile } from "tailwindcss";
import { expect, it } from "vitest";
import { init } from "../src/commands/init";
import { BASE_CSS, UTILITIES_CSS } from "../src/generated/assets";

const REPO_ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const UTILITIES_IMPORT = "./kira-utilities.css";

const VARIANTS = {
  open: '&:where([data-state="open"]), &:where([data-open]:not([data-open="false"]))',
  closed:
    '&:where([data-state="closed"]), &:where([data-closed]:not([data-closed="false"]))',
  checked:
    '&:where([data-state="checked"]), &:where([data-checked]:not([data-checked="false"]))',
  unchecked:
    '&:where([data-state="unchecked"]), &:where([data-unchecked]:not([data-unchecked="false"]))',
  selected: '&:where([data-selected="true"])',
  disabled:
    '&:where([data-disabled="true"]), &:where([data-disabled]:not([data-disabled="false"]))',
  active:
    '&:where([data-state="active"]), &:where([data-active]:not([data-active="false"]))',
  horizontal: '&:where([data-orientation="horizontal"])',
  vertical: '&:where([data-orientation="vertical"])',
};

const PACKAGE_STYLESHEETS = new Map([
  ["tailwindcss", "tailwindcss/index.css"],
  ["tw-animate-css", "tw-animate-css/dist/tw-animate.css"],
  ["@fontsource-variable/geist", "@fontsource-variable/geist/index.css"],
  [
    "@fontsource-variable/geist-mono",
    "@fontsource-variable/geist-mono/index.css",
  ],
]);

const CANDIDATES = [
  ...Object.keys(VARIANTS).map((name) => "data-" + name + ":bg-primary"),
  "md:data-open:scroll-fade-y",
  "hover:data-active:bg-primary",
  "scroll-fade-y",
  "scroll-fade-s",
  "shimmer",
  "dark:shimmer",
  "motion-safe:animate-route-fade-up",
];

function expandVariants(css: string): string {
  for (const [name, selector] of Object.entries(VARIANTS)) {
    const directive = "@custom-variant data-" + name;

    css = css.replace(
      new RegExp(directive + " [^\\n]+;"),
      directive + " {\n  " + selector + " { @slot; }\n}",
    );
  }

  return css;
}

async function buildFixture(css: string, utilities = UTILITIES_CSS) {
  const compiler = await compile(css + '\n@source not inline("scroll-fade");', {
    base: REPO_ROOT,
    async loadStylesheet(id, base) {
      if (id === UTILITIES_IMPORT)
        return { path: id, base, content: utilities };

      const file = PACKAGE_STYLESHEETS.get(id);

      const path = file
        ? join(REPO_ROOT, "node_modules", file)
        : resolve(base, id);

      return { path, base: dirname(path), content: readFileSync(path, "utf8") };
    },
  });

  return compiler.build(CANDIDATES);
}

it("preserves state variants and independent scroll-fade-y in fresh init CSS", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "kira-init-css-"));

  try {
    writeFileSync(
      join(cwd, "package.json"),
      JSON.stringify({
        name: "consumer",
        dependencies: { react: "^19.2.0", "react-dom": "^19.2.0" },
      }),
    );
    expect(await init({ cwd, yes: true, skipDeps: true, force: false })).toBe(
      0,
    );

    const css = readFileSync(join(cwd, "src/index.css"), "utf8");
    const expanded = expandVariants(css);
    const actual = await buildFixture(css);

    expect(expanded).not.toBe(css);
    expect(actual).toBe(await buildFixture(expanded));
    expect(actual).toContain('[data-state="open"]');
    expect(actual).toContain(".scroll-fade-y");
    expect(actual).toContain("@supports not (animation-timeline: scroll())");
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

it("preserves compiled CSS for the two-file registry layout", async () => {
  const expanded = expandVariants(UTILITIES_CSS);

  expect(expanded).not.toBe(UTILITIES_CSS);
  expect(await buildFixture(BASE_CSS)).toBe(
    await buildFixture(BASE_CSS, expanded),
  );
});
