import { describe, expect, it } from "bun:test";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import uiRegistry from "@/components/ui/registry.json";
import {
  applyDocumentMeta,
  COMPONENT_PAGE_COUNT,
  getDocNeighbors,
  getRouteMeta,
  getSectionCrumb,
  NOT_FOUND_SITE_TITLE,
  renderSitemapXml,
  SITE_CATALOG,
  UNROUTED_UI_REGISTRY_ALLOWLIST,
  type LinkTagLike,
  type MetaDocumentLike,
  type MetaTagLike,
} from "@/components/site/site-catalog-data";

const PAGES_ROOT = join(import.meta.dir, "../../pages");

function listTsxStems(dir: string): string[] {
  return readdirSync(dir)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => file.replace(/\.tsx$/, ""))
    .sort();
}

interface FakeMetaDocument {
  doc: MetaDocumentLike;
  metas: Map<string, MetaTagLike>;
  canonical: LinkTagLike;
}

function createFakeDocument(): FakeMetaDocument {
  const metas = new Map<string, MetaTagLike>([
    ['meta[name="description"]', { content: "initial-desc" }],
    ['meta[property="og:title"]', { content: "initial-og-title" }],
    ['meta[property="og:description"]', { content: "initial-og-desc" }],
    ['meta[property="og:url"]', { content: "https://kit.kiranaide.my.id/" }],
    ['meta[name="twitter:title"]', { content: "initial-tw-title" }],
    ['meta[name="twitter:description"]', { content: "initial-tw-desc" }],
  ]);

  const canonical: LinkTagLike = { href: "https://kit.kiranaide.my.id/" };

  const doc: MetaDocumentLike = {
    title: "Initial",
    querySelector(selector: string) {
      if (selector === 'link[rel="canonical"]') return canonical;

      return metas.get(selector) ?? null;
    },
  };

  return { doc, metas, canonical };
}

describe("site catalog bijection & registry coverage", () => {
  it("matches every page file under src/pages/ with zero drift", () => {
    const expectedPageFiles = [
      "landing",
      "overview",
      "ui-preview",
      ...listTsxStems(join(PAGES_ROOT, "docs")).map((stem) => `docs/${stem}`),
      ...listTsxStems(join(PAGES_ROOT, "components")).map(
        (stem) => `components/${stem}`,
      ),
    ].sort();

    const catalogPageFiles = SITE_CATALOG.map((entry) => entry.pageFile).sort();

    expect(catalogPageFiles).toEqual(expectedPageFiles);
    expect(new Set(SITE_CATALOG.map((entry) => entry.to)).size).toBe(
      SITE_CATALOG.length,
    );
    expect(COMPONENT_PAGE_COUNT).toBe(
      listTsxStems(join(PAGES_ROOT, "components")).length,
    );
  });

  it("accounts for every registry:ui item via catalog or explicit allowlist", () => {
    const routedRegistryNames = new Set(
      SITE_CATALOG.flatMap((entry) =>
        entry.registryName ? [entry.registryName] : [],
      ),
    );

    const allowlist = new Set<string>(UNROUTED_UI_REGISTRY_ALLOWLIST);
    const registryNames = uiRegistry.items.map((item) => item.name);

    const missing = registryNames.filter(
      (name) => !routedRegistryNames.has(name) && !allowlist.has(name),
    );

    const staleAllowlist = [...allowlist].filter((name) =>
      routedRegistryNames.has(name),
    );

    expect(missing).toEqual([]);
    expect(staleAllowlist).toEqual([]);
  });

  it("provides explicit titles, non-empty descriptions, and layout grouping for spacer", () => {
    expect(getRouteMeta("/docs/cli")?.title).toBe("CLI — Kira Kit Docs");
    expect(getRouteMeta("/ui-preview")?.title).toBe("UI Preview — Kira Kit");
    expect(getSectionCrumb("/components/spacer")).toEqual({
      label: "Layout",
      to: "/components/box",
    });
    expect(getSectionCrumb("/components/button")).toEqual({
      label: "Components",
      to: "/components/button",
    });
    expect(getSectionCrumb("/docs/cli")).toEqual({
      label: "Documentation",
      to: "/docs/introduction",
    });

    for (const entry of SITE_CATALOG) {
      const meta = getRouteMeta(entry.to);

      expect(meta?.description.trim().length ?? 0).toBeGreaterThan(20);
    }
  });
});

describe("site catalog neighbors, sitemap, and 404 metadata guard", () => {
  it("derives doc previous/next neighbors automatically from catalog order", () => {
    expect(getDocNeighbors("/docs/introduction")).toEqual({
      previous: undefined,
      next: { to: "/docs/installation", label: "Installation" },
    });
    expect(getDocNeighbors("/docs/cli")).toEqual({
      previous: { to: "/docs/transitions", label: "Transitions" },
      next: { to: "/docs/typeset", label: "Typeset" },
    });
    expect(getDocNeighbors("/docs/changelog")).toEqual({
      previous: { to: "/docs/form", label: "Form" },
      next: undefined,
    });
    expect(getDocNeighbors("/overview")).toEqual({});
  });

  it("renders a sitemap covering every live route in the catalog", () => {
    const xml = renderSitemapXml();

    const locMatches = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
      (match) => match[1],
    );

    expect(locMatches).toHaveLength(SITE_CATALOG.length);
    expect(locMatches).toContain("https://kit.kiranaide.my.id/docs/cli");
    expect(locMatches).toContain(
      "https://kit.kiranaide.my.id/components/spacer",
    );
  });

  it("syncs Open Graph tags on healthy routes and preserves canonical on 404", () => {
    const { doc, metas, canonical } = createFakeDocument();

    applyDocumentMeta(doc, "/docs/cli", true);

    expect(doc.title).toBe("CLI — Kira Kit Docs");
    expect(canonical.href).toBe("https://kit.kiranaide.my.id/docs/cli");
    expect(metas.get('meta[property="og:title"]')?.content).toBe(
      "CLI — Kira Kit Docs",
    );
    expect(metas.get('meta[property="og:url"]')?.content).toBe(
      "https://kit.kiranaide.my.id/docs/cli",
    );

    applyDocumentMeta(doc, "/does-not-exist", false);

    expect(doc.title).toBe(NOT_FOUND_SITE_TITLE);
    expect(canonical.href).toBe("https://kit.kiranaide.my.id/docs/cli");
    expect(metas.get('meta[property="og:url"]')?.content).toBe(
      "https://kit.kiranaide.my.id/docs/cli",
    );
  });
});
