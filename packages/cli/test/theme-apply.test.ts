import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { init } from "../src/commands/init";
import { theme } from "../src/commands/theme";
import {
  mergeCssVarsText,
  parseDeclarations,
  topLevelBlocks,
} from "../src/core/css/stylesheet";
import { resolveThemeSelection } from "../src/core/theme/apply";
import { PRESETS } from "../src/core/theme/presets";
import { generateTheme } from "../src/core/theme/theme";
import { BASE_CSS } from "../src/generated/assets";
import { ValidationError } from "../src/lib/errors";
import type { DepInstaller } from "../src/core/install/deps";

const tempDirs: string[] = [];

const noopInstaller: DepInstaller = {
  async install() {},
};

function makeProject(): string {
  const dir = mkdtempSync(join(tmpdir(), "kira-theme-apply-"));
  tempDirs.push(dir);
  mkdirSync(join(dir, "src"), { recursive: true });
  writeFileSync(
    join(dir, "package.json"),
    JSON.stringify({
      name: "demo-app",
      dependencies: { react: "^19.2.0", "react-dom": "^19.2.0" },
    }),
  );

  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();

    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("resolveThemeSelection & CLI consistency", () => {
  it("defaults to geist sans and geist-mono when no flags or config exist", () => {
    const dir = makeProject();
    const selection = resolveThemeSelection(dir, {});

    expect(selection.sans.name).toBe("geist");
    expect(selection.mono.name).toBe("geist-mono");
    expect(selection.display).toBeUndefined();
    expect(selection.iconLibrary).toBe("tabler");
  });

  it("rejects unknown --base-color consistently in both init and theme --primary", async () => {
    const dir = makeProject();

    await expect(
      init({
        cwd: dir,
        baseColor: "not-a-color",
        force: false,
        yes: true,
        installer: noopInstaller,
      }),
    ).rejects.toThrow(ValidationError);

    await expect(
      theme({
        cwd: dir,
        primary: "#e2694a",
        baseColor: "not-a-color",
        apply: false,
        installer: noopInstaller,
      }),
    ).rejects.toThrow(ValidationError);
  });

  it("preserves existing fontDisplay from kira-kit.json when theme updates --font-mono", async () => {
    const dir = makeProject();

    writeFileSync(
      join(dir, "kira-kit.json"),
      JSON.stringify(
        {
          css: "src/index.css",
          theme: {
            baseColor: "neutral",
            font: "inter",
            fontDisplay: "newsreader",
            fontMono: "geist-mono",
          },
        },
        null,
        2,
      ),
    );
    writeFileSync(join(dir, "src/index.css"), BASE_CSS);

    const code = await theme({
      cwd: dir,
      fontMono: "jetbrains-mono",
      apply: true,
      installer: noopInstaller,
    });

    expect(code).toBe(0);

    const updated = JSON.parse(
      readFileSync(join(dir, "kira-kit.json"), "utf-8"),
    );

    expect(updated.theme.font).toBe("inter");
    expect(updated.theme.fontDisplay).toBe("newsreader");
    expect(updated.theme.fontMono).toBe("jetbrains-mono");
  });
});

describe("theme cascade & saved token inheritance", () => {
  it("emits preset --radius in both @theme and :root so BASE_CSS radius is overridden", () => {
    const phaseLine = PRESETS.find((preset) => preset.name === "phase-line");

    expect(phaseLine).toBeDefined();

    if (!phaseLine) return;

    const generated = generateTheme(phaseLine);

    expect(generated.item.cssVars?.theme?.["--radius"]).toBe("0rem");
    expect(generated.item.cssVars?.light?.["--radius"]).toBe("0rem");

    const merged = mergeCssVarsText(BASE_CSS, generated.item.cssVars ?? {});

    const rootBlock = topLevelBlocks(merged).find(
      (block) => block.selector === ":root",
    );

    expect(rootBlock).toBeDefined();

    if (!rootBlock) return;

    const rootVars = Object.fromEntries(
      parseDeclarations(merged.slice(rootBlock.open + 1, rootBlock.close)),
    );

    expect(rootVars["--radius"]).toBe("0rem");
  });

  it("preserves saved baseColor, radius, and surface when running theme --primary --apply", async () => {
    const dir = makeProject();

    writeFileSync(
      join(dir, "kira-kit.json"),
      JSON.stringify(
        {
          css: "src/index.css",
          theme: {
            preset: "phase-line",
            baseColor: "slate",
            radius: "sharp",
            surface: "tactile",
          },
        },
        null,
        2,
      ),
    );
    writeFileSync(join(dir, "src/index.css"), BASE_CSS);

    const code = await theme({
      cwd: dir,
      primary: "#e2694a",
      apply: true,
      installer: noopInstaller,
    });

    expect(code).toBe(0);

    const updated = JSON.parse(
      readFileSync(join(dir, "kira-kit.json"), "utf-8"),
    );

    expect(updated.theme.primary).toBe("#e2694a");
    expect(updated.theme.baseColor).toBe("slate");
    expect(updated.theme.radius).toBe("sharp");
    expect(updated.theme.surface).toBe("tactile");
  });
});

describe("init --preset geometry persistence", () => {
  it("persists preset geometry on init --preset so subsequent --primary recolor preserves it", async () => {
    const dir = makeProject();

    await init({ cwd: dir, yes: true, skipDeps: true, force: true });
    await theme({
      cwd: dir,
      apply: true,
      radius: "sharp",
      surface: "elevated",
      installer: noopInstaller,
    });
    await init({
      cwd: dir,
      yes: true,
      skipDeps: true,
      force: true,
      preset: "cryostat",
    });

    const readRootVars = () => {
      const config = JSON.parse(
        readFileSync(join(dir, "kira-kit.json"), "utf-8"),
      );

      const css = readFileSync(join(dir, config.css), "utf-8");

      const rootBlock = topLevelBlocks(css).find(
        (block) => block.selector === ":root",
      );

      expect(rootBlock).toBeDefined();

      return {
        config,
        vars: Object.fromEntries(
          parseDeclarations(
            css.slice((rootBlock?.open ?? 0) + 1, rootBlock?.close ?? 0),
          ),
        ),
      };
    };

    const afterPreset = readRootVars();

    expect(afterPreset.config.theme.preset).toBe("cryostat");
    expect(afterPreset.config.theme.radius).toBe("crisp");
    expect(afterPreset.config.theme.surface).toBe("tactile");

    await theme({
      cwd: dir,
      apply: true,
      primary: "#e2694a",
      installer: noopInstaller,
    });

    const afterRecolor = readRootVars();

    expect(afterRecolor.config.theme.primary).toBe("#e2694a");
    expect(afterRecolor.config.theme.radius).toBe("crisp");
    expect(afterRecolor.config.theme.surface).toBe("tactile");
    expect(afterRecolor.vars["--radius"]).toBe(afterPreset.vars["--radius"]);
    expect(afterRecolor.vars["--shadow-card"]).toBe(
      afterPreset.vars["--shadow-card"],
    );
  });
});
