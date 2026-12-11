# Kira Kit V2

Enterprise UI kit built on `@base-ui/react`, distributed as a source registry.

## Commands

- Package manager: `bun` for this repo; `packages/cli` targets Node 22+ ESM with its own `node_modules`.
- Verify changes: `bun run check && bun run check:pages && bun run test`
- CLI tests: `cd packages/cli && bun run test`
- Full production/registry build (when component imports, registry metadata, or CSS tokens change): `bun run build`

## Domain Judgment Rules (Not Enforced by Checks)

- **Demo page sync**: On any user-visible change to `src/components/ui/<name>.tsx` (public API, props, variants, behavior, visuals, a11y, bug fixes), sync `src/pages/components/<name>.tsx` following `src/pages/components/accordion.tsx`. Keep `DemoWrapper` code snippets, `KeyboardShortcuts` (note Base UI vs Kira additions), `UsageBlock`, `FeatureGrid`, and `APIReference` truthful to runtime behavior. Internal-only refactors do not require demo edits.
- **Versioning & changelogs**: Use per-component semver on the demo page (`x.y.Z` patch for fixes/a11y/visual tweaks, `x.Y.0` minor for new props/variants/features, `X.0.0` major for breaking changes). Update root `CHANGELOG.md` and `src/pages/docs/changelog.tsx` only for cross-cutting/CLI changes or breaking changes.
- **New component pages**: Create `src/pages/components/<name>.tsx` and register it in `SITE_CATALOG` (`src/components/site/site-catalog-data.ts`); routes and sidebar links derive from `SITE_CATALOG`.
- **Performance**: Never hide `<h1>`/hero behind scroll-reveal `opacity: 0`; reserve `min-h-*` on lazy containers; use `CodePanel` for static snippets.
