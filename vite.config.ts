import fs from "node:fs";
import path from "path";
import tailwindcss from "@tailwindcss/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import { defineConfig, type Plugin } from "vite";
import { visualizer } from "rollup-plugin-visualizer";
import {
  kiraBootScreen,
  type BootScreenPalette,
} from "./src/lib/vite-boot-screen.ts";
import { renderSitemapXml } from "./src/components/site/site-catalog-data.ts";
import themeCatalog from "./src/themes/catalog.json" with { type: "json" };
import themeRegistry from "./src/themes/registry.json" with { type: "json" };

function bootPalette(
  tokens: Record<string, string | undefined>,
): BootScreenPalette {
  return {
    background: tokens["--background"],
    foreground: tokens["--foreground"],
    muted: tokens["--muted-foreground"],
    primary: tokens["--primary"],
    primaryForeground: tokens["--primary-foreground"],
    border: tokens["--border"],
  };
}

function bootPalettes(
  themes: readonly {
    name: string;
    light: Record<string, string | undefined>;
    dark: Record<string, string | undefined>;
  }[],
) {
  return Object.fromEntries(
    themes.map(({ name, light, dark }) => [
      name,
      { light: bootPalette(light), dark: bootPalette(dark) },
    ]),
  );
}

type LlmsMiddlewareServer = {
  use: (
    fn: (
      req: {
        url?: string;
        headers: Record<string, string | string[] | undefined>;
      },
      res: {
        setHeader: (name: string, value: string) => void;
        end: (body: string) => void;
      },
      next: () => void,
    ) => void,
  ) => void;
};

function attachLlmsOriginMiddleware(
  middlewares: LlmsMiddlewareServer,
  filePath: string,
) {
  middlewares.use((req, res, next) => {
    const pathname = req.url?.split("?")[0];

    if (pathname !== "/llms.txt" || !fs.existsSync(filePath)) {
      next();

      return;
    }

    const rawHost = req.headers.host;
    const host = Array.isArray(rawHost) ? rawHost[0] : rawHost;
    const rawProto = req.headers["x-forwarded-proto"];

    const proto =
      (Array.isArray(rawProto) ? rawProto[0] : rawProto)
        ?.split(",")[0]
        ?.trim() || "http";

    const content = fs.readFileSync(filePath, "utf-8");

    const body = host
      ? content.replaceAll("](/docs/", `](${proto}://${host}/docs/`)
      : content;

    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache");
    res.end(body);
  });
}

// Qualify root-relative /docs/ links in llms.txt with the live request origin
// during local `vite` dev and `vite preview` runs.
function llmsOriginPlugin(): Plugin {
  return {
    name: "kira-llms-origin",
    configureServer(server) {
      attachLlmsOriginMiddleware(
        server.middlewares,
        path.resolve(import.meta.dirname, "public/llms.txt"),
      );
    },
    configurePreviewServer(server) {
      attachLlmsOriginMiddleware(
        server.middlewares,
        path.resolve(import.meta.dirname, "dist/llms.txt"),
      );
    },
  };
}

function preloadGeistFontPlugin(): Plugin {
  return {
    name: "kira-preload-geist-font",
    transformIndexHtml: {
      order: "post",
      handler(html, ctx) {
        const bundle = ctx.bundle;

        if (!bundle) return html;

        const fontFile = Object.keys(bundle).find(
          (file) =>
            file.startsWith("assets/geist-latin-wght-normal-") &&
            file.endsWith(".woff2"),
        );

        if (!fontFile) return html;

        return [
          {
            tag: "link",
            attrs: {
              rel: "preload",
              href: `/${fontFile}`,
              as: "font",
              type: "font/woff2",
              crossorigin: "",
            },
            injectTo: "head-prepend",
          },
        ];
      },
    },
  };
}

// Bundle analysis is opt-in (`ANALYZE=1 bun run build`) so normal and CI builds
// don't pay the visualizer's generateBundle cost or try to open a browser.
const analyze = process.env.ANALYZE === "1" || process.env.ANALYZE === "true";

function sitemapPlugin(): Plugin {
  return {
    name: "kira-sitemap",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split("?")[0] !== "/sitemap.xml") {
          next();

          return;
        }

        res.setHeader("Content-Type", "application/xml; charset=utf-8");
        res.setHeader("Cache-Control", "no-cache");
        res.end(renderSitemapXml());
      });
    },
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "sitemap.xml",
        source: renderSitemapXml(),
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    llmsOriginPlugin(),
    sitemapPlugin(),
    kiraBootScreen({
      mark: "K",
      title: "Kira Kit",
      subtitle: "Loading component registry…",
      variant: "branded",
      mountSelector: "#root",
      themeStorageKey: "kira-theme",
      colorPreferences: [
        {
          storageKey: "kira-preset",
          palettes: bootPalettes(
            themeRegistry.items.map(({ name, cssVars }) => ({
              name,
              light: { ...cssVars.light, ...cssVars.theme },
              dark: { ...cssVars.dark, ...cssVars.theme },
            })),
          ),
        },
        {
          storageKey: "kira-base-color",
          palettes: bootPalettes(themeCatalog.baseColors),
        },
        {
          storageKey: "kira-surface",
          palettes: bootPalettes(themeCatalog.surfacePresets),
        },
      ],
    }),
    preloadGeistFontPlugin(),
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
    ...(analyze
      ? [
          visualizer({
            filename: "dist/stats.html",
            gzipSize: true,
            brotliSize: true,
            template: "treemap",
          }),
        ]
      : []),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  build: {
    // This showcase ships heavy code tooling (Monaco, the Markdown editor,
    // Shiki grammars) as lazy bundles that load on demand, so none affect
    // first paint. Rolldown's automatic splitting isolates each dynamic import;
    // manual maxSize groups were tried and caused circular-chunk init errors.
    chunkSizeWarningLimit: 1600,
    rolldownOptions: {
      onwarn(warning, defaultHandler) {
        // "use client" / "use no memo" are intentional React directives (the
        // latter keeps TanStack Virtual out of React Compiler). Rolldown can't
        // preserve module-level directives in bundled output, but these are
        // handled by the React plugin/compiler, so the warning is noise.
        if (warning.code === "MODULE_LEVEL_DIRECTIVE") return;
        defaultHandler(warning);
      },
    },
  },
});
