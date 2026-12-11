import { useEffect, useState } from "react";
import { Collapsible as CollapsiblePrimitive } from "@base-ui/react/collapsible";
import { IconArrowUpRight, IconChevronDown } from "@tabler/icons-react";
import { cn } from "cn";
import {
  DocPage,
  DocSection,
  scrollToSection,
  type TocEntry,
} from "@/components/docs/doc-page";

type ChangeType =
  "added" | "changed" | "fixed" | "deprecated" | "removed" | "breaking";

interface Change {
  type: ChangeType;
  title: string;
  description?: string;
}

interface Release {
  version: string;
  date: string;
  changes: Change[];
}

const COMMIT_HISTORY_URL = "https://github.com/Kiranaide/Kira-Kit/commits/main";

const RELEASES: readonly Release[] = [
  {
    version: "0.10.0",
    date: "December 11, 2026",
    changes: [
      {
        type: "added",
        title:
          "Clearable Select, locked ColorPicker formats, Avatar typing badges, and expanded Carousel lightbox",
        description:
          "KiraSelect adds a clearable prop across single and multi-select modes, ColorPicker supports locked color formats, Avatar adds typing indicator badges and refined group controls, and CarouselLightbox expands fullscreen, slideshow, and thumbnail navigation controls.",
      },
      {
        type: "added",
        title: "CLI motion-library check and demo contract enforcement",
        description:
          "kira-kit check flags framer-motion and motion imports in favor of tw-animate-css or GSAP, and CI enforces component demo page contracts.",
      },
      {
        type: "changed",
        title: "Repository-wide UI component and hook simplification sweep",
        description:
          "Collapsed redundant render wrappers and option layers across the UI component registry and hooks while preserving public APIs.",
      },
      {
        type: "fixed",
        title:
          "CLI cross-platform paths, config BOMs, prompts, and dark-mode CSS sync",
        description:
          "Preserved Windows item paths, recognized nested dotted scan roots, handled UTF-8 BOMs and skipped redundant kira-kit.json writes, normalized CI=false/0 case-insensitively for interactive prompts, scoped @media (prefers-color-scheme: dark) token merging to blocks with :root so .dark themes stay intact, mapped the carousel exit-fullscreen Lucide icon, and bundled table-reveal CSS tokens on @kira-kit/table.",
      },
      {
        type: "fixed",
        title: "Hook lifecycle, concurrency, and SSR stability",
        description:
          "Fixed useOptimisticCommit async transition retention and overlapping rollback tracking, useMenuAction failure/success separation, useCamera gesture retention, autoStart listener cleanup, continuous voice closures, and isVoiceSupported hydration parity, plus useAnnounce, useVisibilityPause, and usePressBounce fixes.",
      },
      {
        type: "fixed",
        title: "Component accessibility, keyboard navigation, and edge cases",
        description:
          "Resolved nested interactive controls and async close-guard races in Tabs; hourCycle={12} display/input, time-bounds deadlocks, and roving listbox navigation in TimePicker; async option retention, creatable matching, and 24x24 chip-remove hit targets in Select; lightbox shortcuts, dialog naming, inert hidden chrome, and reduced-motion guards in Carousel; Cmd/Ctrl+K close toggle in Spotlight; controlled expand/collapse and ref/persistKey handling in Accordion; controlled confirm-mode sync in DatePicker; discard-guard focus restoration in Popover; and mobile 16px input floors and reduced-motion/tabular-nums polish across forms and overlays.",
      },
    ],
  },
  {
    version: "0.9.0",
    date: "December 4, 2026",
    changes: [
      {
        type: "added",
        title: "KiraChart",
        description:
          "Added Apache ECharts line and bar charts with zoom, dashboard selection, and paginated data inspection. The registry checker validates dependencies across the files shipped by a UI item.",
      },
      {
        type: "added",
        title:
          "Unified client navigation lifecycle (RouteNavigationShell & bindNavigationLifecycle)",
        description:
          "Added RouteNavigationShell, bindNavigationLifecycle, shouldRunRouteViewTransition, and unified 120ms hairline progress timing (getProgressPhase, progressDelayMs, progressFinishMs) to @kira-kit/route-loading, plus a controlled phase prop on NavigationProgress.",
      },
      {
        type: "added",
        title: "Canonical @kira-kit/theme-bootstrap lib & root test suite",
        description:
          "Extracted zero-dependency src/lib/theme-bootstrap.ts (@kira-kit/theme-bootstrap) shared by ThemeProvider and kiraBootScreen(), and added root bun run test suites covering site catalog bijection, theme bootstrap parity, installation recipe import closures, and the navigation lifecycle timeline.",
      },
      {
        type: "changed",
        title: "Single stylesheet on fresh CLI setup",
        description:
          "kira-kit init writes base styles, shared utilities, and theme tokens to the app's global stylesheet.",
      },
      {
        type: "changed",
        title: "Consolidated site route catalog & Vite-generated sitemap.xml",
        description:
          "Unified all 92 site routes, sidebar navigation, section breadcrumbs, Overview metrics, doc previous/next links, Open Graph metadata, and build-time dist/sitemap.xml generation behind src/components/site/site-catalog-data.ts (deleting tracked public/sitemap.xml), moved /components/spacer into Layout, and updated kira-kit build to report per-type item counts in public/llms.txt.",
      },
      {
        type: "changed",
        title: "Unified CLI configuration store & migrate cleanup",
        description:
          "Replaced readRawConfig/RawKiraConfig with a discriminated config loader (valid | missing | legacy | invalid) that fails fast on malformed kira-kit.json or components.json across every command, restricts kira-kit.json creation to init and migrate, validates migrated configs before writing or deleting (preserving a separate components.json when kira-kit.json already exists and deleting components.json only after it was consumed and cn rewrites/install succeed), and shares alias-aware source-root discovery across migrate and icon rewrites.",
      },
      {
        type: "changed",
        title: "Deepened CLI registry graph & item-driven installation recipes",
        description:
          "Deleted the hand-maintained lib-items.ts map and legacy SUPPORT_MODULES, indexing registry:lib modules directly from registry.json (failing fast on invalid source registries and validating sibling registry:lib relative imports), and drove all /docs/installation add commands from structured items lists.",
      },
      {
        type: "fixed",
        title: "CLI --radius cascade and saved theme preservation",
        description:
          "generateTheme() now emits --radius in both cssVars.theme and cssVars.light so preset radii override :root, kira-kit init --preset persists the applied preset's radius and surface geometry to kira-kit.json, and kira-kit theme --primary --apply inherits saved baseColor, radius, and surface from kira-kit.json unless overridden by flags.",
      },
      {
        type: "fixed",
        title: "CLI relocated lib imports and icon conversion scanning",
        description:
          "kira-kit add now rewrites relative imports between installed registry:lib items to match explicit target locations, and kira-kit theme --icon lucide --apply scans live root and sibling feature directories alongside configured roots while only advising removal of @tabler/icons-react when no imports remain.",
      },
      {
        type: "fixed",
        title: "Pre-paint theme bootstrap & cold-boot preset flash",
        description:
          "vite-boot-screen now removes the opposite .light/.dark class via @kira-kit/theme-bootstrap, hydrateThemeStudio() applies saved preset, token, and font styles synchronously before createRoot(...) (with PresetProvider syncing in useLayoutEffect), and dead kira-font* storage fallbacks were removed.",
      },
      {
        type: "fixed",
        title:
          "Registry graph collisions, RouteTransition remounts, 404 metadata, and install recipes",
        description:
          "Keyed cycle detection by canonical item name so lib/color-picker no longer shadows ui/color-picker; omitted key={transitionKey} in RouteTransition when variant='none' and baked reduced-motion styles into NavigationProgress; guarded document metadata sync against writing 404 canonical URLs; and fixed missing view-transition, use-optimistic-commit, and standalone tooltip imports in /docs/installation.",
      },
      {
        type: "added",
        title: "Route Loading & Vite Boot Screen",
        description:
          "Added the framework-agnostic kiraBootScreen() Vite plugin and getBootScreenParts() SSR helper (React, Vue, Svelte, Solid, TanStack Start, Next.js, Astro), unified RouteLoadingScreen for slow page-to-page transitions, RouteLoadingOverlay, and enhanced RouteLoadingStatus (pill, bar, minimal variants, progress hairline, elapsed counter). Install with kira-kit add route-loading.",
      },
      {
        type: "added",
        title: "TooltipProvider installation guide",
        description:
          "Added a dedicated Tooltip Provider segment with a live delay-group preview to /docs/installation, wired TooltipProvider into the full-stack RootProviders architecture and install command, and added TooltipProviderInstallationCard to /components/tooltip.",
      },
      {
        type: "fixed",
        title: "ToggleGroup selection and indicator",
        description:
          "Cancelled changes preserve the selected and submitted values. Tab enters radio groups on the checked item. The pill tracks the selection when options arrive, reorder, resize, or move during an animation.",
      },
      {
        type: "fixed",
        title: "Vite boot screen encoding",
        description:
          "The boot screen injects its theme script after the UTF-8 declaration so the declaration stays within the first 1024 bytes of the HTML.",
      },
      {
        type: "fixed",
        title: "Cold-boot theme colors",
        description:
          "The kit applies the saved preset, base color, and surface to the boot screen before mounting. The cold-boot demo uses the same route-loading component as the kit.",
      },
      {
        type: "fixed",
        title: "Route loading and completion",
        description:
          "Slow path and query changes show the loading screen. A visible screen stays up through redirects and replacement navigations and protects covered controls from pointer and keyboard input. Successful loads announce readiness after commit, and errors and not-found pages clear the status. Use the handle returned by start() to guard against stale completions.",
      },
    ],
  },
  {
    version: "0.8.0",
    date: "November 28, 2026",
    changes: [
      {
        type: "added",
        title: "DataTable presets and filters",
        description:
          'KiraDataTable provides toolbar, sidebar, and cards presets. Set view="table" to use sortable table results with any preset. The filter primitives support manual apply and live filtering.',
      },
      {
        type: "added",
        title: "DataTable result states",
        description:
          "DataTableContent shows distinct states for empty data, filtered results, and errors. It keeps existing rows visible during a refetch. KiraEmpty also supports a neutral no-data state.",
      },
      {
        type: "added",
        title: "System theme and server rendering",
        description:
          "ThemeProvider follows OS changes in system mode and accepts a controlled preference for cookie-backed apps. getThemeBootstrapScript applies the preference before paint.",
      },
      {
        type: "fixed",
        title: "Input controls",
        description:
          "Prefixes, suffixes, and action buttons stay clear of the input text. File inputs and InputGroup add-ons use consistent spacing.",
      },
      {
        type: "fixed",
        title: "DataTable column resizing",
        description:
          "Long cell text stays within resized columns. Fixed-width selection, expansion, and drag columns no longer show resize handles.",
      },
      {
        type: "fixed",
        title: "Sidebar routing and account avatars",
        description:
          "KiraSidebar destinations and SidebarUser menu links use the router adapter. A supplied account avatar renders once. The person icon still appears when an image fails to load or the avatar is omitted.",
      },
      {
        type: "fixed",
        title: "Docs preset picker",
        description:
          "The header displays the selected preset before the picker opens.",
      },
    ],
  },
  {
    version: "0.7.1",
    date: "November 27, 2026",
    changes: [
      {
        type: "changed",
        title: "kira-kit create delegates to official upstream scaffolders",
        description:
          "Replaced the bundled static starter templates (vite, next, tanstack-start, monorepo) with create-vite, create-next-app, create-astro, and @tanstack/cli followed by kira-kit init. Dropped the monorepo template and added astro.",
      },
      {
        type: "fixed",
        title: "Cleared Socket.dev tarball alerts on kira-kit",
        description:
          "Removed bundled template package.json manifests from the published CLI tarball (3 files total: README.md, dist/index.mjs, package.json) so scanners no longer attribute Next.js template postcss CVEs or caniuse-lite alerts to kira-kit.",
      },
      {
        type: "fixed",
        title: "TanStack Start stylesheet detection and --no-install create",
        description:
          "Added src/styles.css to CSS path auto-detection and added skipDeps support to init so kira-kit create --no-install wires config, CSS, and bundler setup without invoking a package manager.",
      },
    ],
  },
  {
    version: "0.7.0",
    date: "November 27, 2026",
    changes: [
      {
        type: "added",
        title: "Site-wide Spotlight search (Cmd/Ctrl+K)",
        description:
          "Added a lazy-loaded global KiraSpotlight command palette across the docs site and landing header, backed by a shared site navigation index covering Docs, Layout, Components, and quick actions (theme toggle, GitHub) with scoped filtering and keyboard shortcut triggers.",
      },
      {
        type: "added",
        title:
          "Sidebar workspace shell, print, and scroll-restoration guidance",
        description:
          "Updated the Sidebar usage example, usage notes, docs app layout, and router with h-dvh overflow-hidden, print:h-auto print:overflow-visible, #app-main, and TanStack Router scrollRestoration with scrollToTopSelectors: ['#app-main'].",
      },
      {
        type: "fixed",
        title:
          "DataTable column labels, sticky bulk-action dock, and single-line footer counts",
        description:
          "columnLabel now resolves columnDef.meta.label, string headers, and titles registered by DataTableColumnHeader before falling back to Title-Cased IDs across DataTableColumnVisibility, announcements, resize handles, pinning menus, and range filters. DataTableBulkActions with sticky unmounts at 0 selected rows (0px dead space) and animates as a centered frosted bottom dock with reduced-motion gating, while DataTableRowCount and DataTablePageCount stay single-line beside DataTablePagination.",
      },
      {
        type: "fixed",
        title: "Pagination prop forwarding and stable page-size selector width",
        description:
          "Pagination and KiraPagination now omit onPaginationChange and other hook/configuration props before spreading native attributes onto <nav>, and PaginationSizeSelector mirrors the selected page size in placeholder with tabular numerals and min-w-[3ch].",
      },
      {
        type: "fixed",
        title: "KiraSelect placeholder stability on open",
        description:
          "Single-select KiraSelect now keeps the currently selected option's label as its input placeholder while open instead of flashing 'Select...', preventing trigger width shifts in content-sized controls.",
      },
      {
        type: "fixed",
        title: "Spotlight close-button layout and OS-aware shortcut hints",
        description:
          "Moved the Spotlight close button into a dedicated flex header row beside the visible title label, honored custom title props, declared @kira-kit/dialog in spotlight's registry dependencies, resolved SpotlightItem and footer keycaps through Kbd keys grammar, and exposed aria-keyshortcuts on SpotlightTrigger.",
      },
      {
        type: "fixed",
        title: "CommandDialog breadcrumb close-button clearance",
        description:
          "Reserved trailing space on command-breadcrumb when nested pages are active in CommandDialog and padded command-input-wrapper only when no breadcrumb sits above it.",
      },
      {
        type: "fixed",
        title: "usePlatform Client Hints detection and OS-aware Kbd demos",
        description:
          "usePlatform now prefers navigator.userAgentData.platform before falling back to navigator.userAgent, and Kbd Variants and Sizes demos now render keys='mod+k' instead of hardcoded macOS ⌘K.",
      },
    ],
  },
  {
    version: "0.6.0",
    date: "November 27, 2026",
    changes: [
      {
        type: "breaking",
        title: "Dedicated kira-kit.json config and Kira-native schema",
        description:
          "Replaced components.json and /schema/components.json with kira-kit.json and /schema/kira-kit.json, moving css to the top level, grouping theme settings (preset, primary, baseColor, font, fontDisplay, fontMono, fontPreset, radius, surface) under theme, and dropping obsolete keys (style, tsx, tailwind.*, aliases.utils). Run kira-kit migrate to convert existing projects automatically.",
      },
      {
        type: "fixed",
        title: "Full-stack @types/node timer ref compatibility",
        description:
          "Widened internal timer-ref annotations to ReturnType<typeof setTimeout> / ReturnType<typeof setInterval> across input, sidebar, announcement-bar, camera, and use-camera, and added a @types/node registry typecheck project to tsc -b.",
      },
    ],
  },
  {
    version: "0.5.0",
    date: "November 27, 2026",
    changes: [
      {
        type: "breaking",
        title: "CLI runtime floor",
        description:
          "The CLI now requires Node.js 22.12.0 as the minimum supported Node version.",
      },
      {
        type: "added",
        title: "TanStack Form integration example",
        description:
          "The Field page adds a runnable example with copyable source for email validation, submission, and reset using KiraField.",
      },
      {
        type: "fixed",
        title: "KiraAccordion draggable reorder",
        description:
          "Moved the sortable drag handle out of AccordionPrimitive.Trigger into a sibling button inside AccordionPrimitive.Header so pointer and keyboard drag events are no longer swallowed by the trigger, rendered DragOverlay as a standalone trigger shell instead of an unmounted AccordionItem, and removed the duplicate onReorder call inside useAccordionDrag.",
      },
      {
        type: "breaking",
        title: "Input, Badge, Layout, and Sidebar architectural realignments",
        description:
          "Extracted otp-input, rating, and theme-provider into standalone registry items; removed InputWithLabel, InputWithButton, InputWithTooltip, InputWithDropdown, InputCluster, OTPInput, Rating, and RatingDisplay from input.tsx (breaking the input ↔ field cycle; 10 → 1 transitive dep); removed duplicate TagInput from badge.tsx and IconButtonWithTooltip from button.tsx; stripped loading/error/onRetry (Skeleton + Button) from KiraContainer, KiraGrid, KiraStack, and KiraSpacer so layout primitives remain pure leaves; and renamed badgeVariants → sidebarBadgeVariants in sidebar.tsx.",
      },
      {
        type: "changed",
        title:
          "Shared optimistic commit seam, CSS micro-motion, unified layout responsive engine, router-agnostic Sidebar, and header Preset Studio popover",
        description:
          "Added use-optimistic-commit (OptimisticFeedbackProvider + useOptimisticCommit) and Tailwind --animate-* CSS motion across button, checkbox, switch, toggle, and toggle-group (removing direct toast and GSAP micro-motion deps); unified responsive resolution in lib/layout-responsive.ts and upgraded Box and Flex onto Base UI useRender + mergeProps; added SidebarRouterProvider so Sidebar works without @tanstack/react-router; aligned command, announcement-bar, field, date-picker, and time-picker onto kit seams; dropped zod from stepper; extracted use-visibility-pause and lib/layout-storage; organized site chrome under src/components/site/ with a top-bar Preset Studio popover and appearance toggle; and adopted prefersReducedMotion() in doc pages.",
      },
      {
        type: "added",
        title:
          "Whole-graph registry cycle detection in CLI and ThemeProvider / Sidebar / Toast setup guides",
        description:
          "Added packages/cli/src/core/checks/registry-graph.ts (wired into kira-kit check and kira-kit build with unit tests) to catch circular registry dependencies before build, plus segmented setup guides for ThemeProvider, Sidebar router adapters, and Toast across Installation and component docs.",
      },
      {
        type: "fixed",
        title:
          "HoverCard viewport children wrapping and RouteError nested button",
        description:
          "Fixed HoverCardContent so PreviewCardPrimitive.Viewport wraps props.children when viewport={true} instead of rendering empty as a sibling, and replaced the nested <DialogTrigger><Button> in RouteError with <DialogTrigger render={<Button />} />.",
      },
      {
        type: "removed",
        title: "Unreferenced orphan hooks/libs and unused sonner dependency",
        description:
          "Deleted five unreferenced modules (use-spotlight, use-async-data-table, use-focus-manager, lib/live-region, lib/camera/variants) with their stale registry payloads, and removed unused sonner from package.json.",
      },
      {
        type: "changed",
        title:
          "DatePicker and TimePicker migrated onto Base UI Popover; overlay wrappers narrowed to static className/style",
        description:
          "DatePicker and TimePicker now use @base-ui/react/popover instead of native [popover='auto'] and CSS Anchor Positioning. Eleven Base UI overlay and menu wrappers (alert-dialog, command, context-menu, dialog, drawer, dropdown-menu, menubar, navigation-menu, popover, radio-group, tooltip) now accept static className/style props and style states through Base UI's native data-* attributes and cn(...), removing @kira-kit/component-utils from dialog, drawer, menubar, popover, and time-picker.",
      },
      {
        type: "removed",
        title:
          "Redundant helpers from @kira-kit/component-utils and .kira-anchored-popover CSS",
        description:
          "Removed 9 exports from src/lib/component-utils.ts (StateClassName, StateStyle, mergeClassName, mergeStyle, mergeComponentRefs, NativePopoverOptions, showNativePopover, hideNativePopover, useNativePopover), dropped its cn dependency, replaced mergeComponentRefs with React 19 cleanup-preserving ref callbacks in code-block and color-picker, and removed .kira-anchored-popover from src/index.css and all four CLI templates.",
      },
      {
        type: "changed",
        title:
          "Shared native anchored-popover and Base UI state-prop helpers in @kira-kit/component-utils",
        description:
          "Consolidated mergeClassName, mergeStyle, and useNativePopover into src/lib/component-utils.ts across all overlay components and pickers, unified .date-picker-popover and .time-picker-popover into .kira-anchored-popover in base CSS and all four CLI templates, and removed the duplicate --animate-toast-progress block and discarded useMediaQuery subscription in TimePicker.",
      },
      {
        type: "changed",
        title:
          "Memoized check AST extraction, kira-kit check -c <dir>, and centralized ClientContext",
        description:
          "checks/runner.ts now parses TypeScript imports once per file across imports-deps, base-ui-only, cn-source, and lib-resolution; cn-source uses AST lib imports instead of a regex fallback; dead-animate replaces its shared stateful /g RegExp with matchAll; kira-kit check accepts -c, --cwd; ComponentsConfig is inferred directly from componentsConfigSchema; and createClientContext() centralizes registry context creation across list, view, search, add, and engine with new command-level tests.",
      },
      {
        type: "fixed",
        title: "Consistent npm dependency installation via ensureNpmDeps",
        description:
          "init, icons, apply-fonts, and migrate now route package installs through one ensureNpmDeps helper in core/install/deps.ts, preserving pinned version ranges (including lucide-react) and checking devDependencies and peerDependencies alongside dependencies.",
      },
      {
        type: "removed",
        title:
          "Unreferenced starter scaffolding and src/lib/utils.ts pass-through",
        description:
          "Deleted dead starter files (src/App.tsx, src/components/component-example.tsx, src/components/example.tsx) and the 1-line src/lib/utils.ts pass-through.",
      },
      {
        type: "changed",
        title:
          "Unified docs article shell with mobile section navigation on all docs pages",
        description:
          "Folded MobileJumpToSection, accessible anchor focusing (hash update + focus on target section), optional section metadata, and explicit section lists into DocPage, migrating Typeset, Form, and Changelog off the duplicate DocGuidePage shell and deleting doc-guide.tsx.",
      },
      {
        type: "changed",
        title:
          "Unified registry discovery and kit CSS loading across check and build",
        description:
          "checks/runner.ts now loads registry metadata and combined kit CSS (index.css + kira-utilities.css) through core/registry/loader.ts instead of hardcoding four registry paths, and dead-animate.ts shares ANIMATE_BUILTINS with motion-css.ts.",
      },
      {
        type: "changed",
        title: "Unified CLI runtime setup and AST patching",
        description:
          "Extracted the five duplicated TypeScript/JSONC AST splice helpers from tsconfig.ts and configure-runtime.ts into core/init/ast-patch.ts, shared POSTCSS_CONFIGS from detect-runtime.ts, and collapsed init's multi-step runtime and tsconfig setup behind one setupProjectRuntime(cwd) interface.",
      },
      {
        type: "changed",
        title:
          "Unified component boundary plumbing into @kira-kit/component-utils",
        description:
          "Merged the five tiny src/lib/component-*.ts modules and the two duplicated src/components/ui/{prop-guards,content-keys}.ts files into one @kira-kit/component-utils registry item, standardizing on isFunctionProp and withOccurrenceKeys across all UI components and pruning the five legacy public/r/component-*.json payloads.",
      },
      {
        type: "changed",
        title: "Single source of truth for the theme and font studio catalog",
        description:
          "kira-kit build now emits src/themes/catalog.json directly from the CLI's WCAG-verified base colors, radius/surface presets, fonts, font pairings, and recipe defaults. The docs app consolidates presets-catalog.ts, fonts.ts, font-preview.ts, and its duplicated token cascade into one src/lib/theme-studio.ts module, removing ~600 lines of hand-mirrored definitions.",
      },
      {
        type: "fixed",
        title: "Reduced-motion route navigation",
        description:
          "The router checks the current motion preference before starting a native crossfade. The outlet supplies the CSS fade when native transition types are unavailable.",
      },
      {
        type: "fixed",
        title: "Kira Default contrast and homepage theme",
        description:
          "Corrected light and dark status and sidebar colors, added a registry build contrast check for Kira Default, and removed repeated corrections for curated presets. The homepage hero follows the selected mode and footer links align.",
      },
      {
        type: "fixed",
        title: "Unified theme and typography resolution across init and theme",
        description:
          "Flag precedence, --base-color validation, standalone token assembly, and custom primary generation now share one core/theme/apply.ts module: invalid --base-color values fail fast with a ValidationError in both commands, defaults remain geist and geist-mono, and kira-kit theme --font-mono preserves an existing fontDisplay from components.json.",
      },
      {
        type: "fixed",
        title:
          "kira-kit migrate respects -c <dir> and rewrites legacy aliases.lib",
        description:
          "migrate previously resolved source rewrites against process.cwd() instead of --cwd, double-counted files importing both clsx and tailwind-merge, and announced aliases.lib changes in --dry-run without applying them (while falsely flagging the standard @/lib alias). Both migrate and create now sit behind deep core engine modules with injectable installer/git seams and integration tests.",
      },
      {
        type: "fixed",
        title: "Consumer kira-utilities.css no longer ships docs-site CSS",
        description:
          "The 134 lines of .docs-* rules moved to a docs-only src/styles/docs.css imported solely by the docs app, so kira-kit init and kira-kit create templates ship clean consumer utilities. CLI CSS parsing, variable/rule merging, and template syncing are unified in core/css/, and kira-kit build keeps embedded assets and all four templates in sync automatically.",
      },
      {
        type: "changed",
        title: "Redesigned Typeset, Form, and Changelog pages",
        description:
          "All three pages now have mobile section navigation. Typeset shows font specimens and a visual type scale, Form demonstrates validation and recovery in a live workspace form, and Changelog groups older releases into expandable rows.",
      },
      {
        type: "changed",
        title: "Redesigned UI Preview and Overview pages",
        description:
          "/ui-preview now runs in DocPage with an interactive component playground (Button, Input, Select, Dialog with Preview/Code tabs), a 5-tier control size table, size-selectable input combinations, Demo/Worst-case input actions, menu and overlay comparisons, container and form spacing cards, side-by-side light/dark preset previews, and a mobile section-jump selector. /overview adopts DocPage with a copyable init command pill, key metrics strip, Start Here path cards, architecture pillars, a linked 6-category component catalog, and a Quickstart CLI terminal card.",
      },
      {
        type: "added",
        title:
          "kira-kit init detects your runtime and wires up Tailwind CSS v4",
        description:
          "init now reads your project (Vite, Vite + Nitro v3, TanStack Start, Next.js with Turbopack, standalone Nitro, Astro, Bun, or plain PostCSS) and installs and configures Tailwind CSS v4 for it: @tailwindcss/vite in the Vite config, @tailwindcss/postcss with a postcss.config.mjs for Next.js, Nitro and PostCSS projects, and bun-plugin-tailwind in bunfig.toml. It also adds the @/* TypeScript path (no deprecated baseUrl, JSONC comments preserved, split tsconfig.app.json handled) and, on Vite, enables native resolve.tsconfigPaths on Vite 8 or a resolve.alias on older versions. Every edit is idempotent and skips configs you already set up.",
      },
      {
        type: "fixed",
        title: "llms.txt resolves to the deployed site dynamically",
        description:
          'The Introduction page\'s "Read llms.txt" button now links to /llms.txt instead of the hardcoded kira-kit.vercel.app host, and the docs generator emits root-relative /docs/<name>.md links by default or reads platform origin env vars (SITE_URL, COOLIFY_URL, COOLIFY_FQDN, VERCEL_PROJECT_PRODUCTION_URL, VERCEL_URL, CF_PAGES_URL). Docker/nginx and Vite dev/preview middleware qualify /docs/ links to the live request origin automatically.',
      },
      {
        type: "fixed",
        title: "The whole repository lints clean under strict oxlint",
        description:
          "485 errors are gone without relaxing a rule: section dividers and name-echo comments were deleted, why-comments over the four-line cap were cut to the constraint they protect, and doc-sample strings that looked like template literals now carry reasoned suppressions. The strict @kiranaide/oxlint-kit presets are the installed config. Source changes are real but narrow: promise executors no longer resolve with the timer id, the carousel's child-index cursor avoids a React Compiler immutability violation, and two test helpers stopped reading the wall clock.",
      },
      {
        type: "changed",
        title: "Table cells hold to one line",
        description:
          "TableHead and TableCell are whitespace-nowrap now, so a column sizes to its content instead of breaking a phrase mid-word at narrow widths. The data-table bulk-action count no longer splits, and its pagination arrows default to icon-only. Long free text is yours to wrap.",
      },
      {
        type: "removed",
        title: "Invisible ellipsis placeholders in pagination",
        description:
          "The desktop range stopped padding the slots where an ellipsis would appear, so the footer is as wide as the pages it shows and edge pages carry no dead space beside the buttons.",
      },
      {
        type: "fixed",
        title: "DatePicker stops logging every selection",
        description:
          "A debug console.log left in the select handler during the mobile sheet work fired on every pick, production builds included.",
      },
      {
        type: "added",
        title: "Changelog coverage on every component page",
        description:
          "Flex gained the Changelog section it was missing, so each of the 73 pages that documents an installable component now records its own version history alongside this page. The six pattern pages (color-usage, image, layout-utilities, modal, typography, video-player) teach with existing primitives and have nothing of their own to version.",
      },
      {
        type: "fixed",
        title: "Every component animation ships with its registry item",
        description:
          "The registry build now derives per-item motion CSS from the animations each component actually uses — tokens, keyframes, var() closures, and a slot-scoped reduced-motion gate — and kira-kit add merges it into your global stylesheet even when init kept an existing theme. Calendar month-transition keyframes ship with the calendar item; re-adding is idempotent.",
      },
      {
        type: "fixed",
        title: "DatePicker and TimePicker mobile bottom sheets",
        description:
          "Sheet content centers in the full-width sheet, the preset rail hides its native scrollbar and gives presets 44px touch targets, and the sheet slides up from the bottom edge on an iOS-style curve with a faster exit and contained overscroll. Demo previews no longer reserve desktop popover height on mobile.",
      },
      {
        type: "removed",
        title: "Orphan scan-overlay-pulse-glow keyframes",
        description:
          "Unused keyframes dropped from the base stylesheet and CLI templates; the camera scan overlay keeps scan-overlay-corner-pulse.",
      },
      {
        type: "breaking",
        title: "Native install engine — no external CLI",
        description:
          "init, add, build, list, view, search, theme, and migrate now run on a self-contained registry client. init installs the kit's own base CSS and default theme with no base-theme picker; add --all installs components, hooks, and lib modules (themes and styles are excluded). React 19.2+ is required and enforced by init.",
      },
      {
        type: "added",
        title: "Route transition utilities",
        description:
          "New RouteTransition (keyed entrance with fade, fade-up, fade-down, slide-left, slide-right, zoom, and none variants — movement variants ride a gentle spring curve with ~7% overshoot at 250ms) and NavigationProgress (glowing 2px top bar with grace delay, CSS trickle, and interruptible completion) components, plus a reduced-motion-aware startViewTransition lib helper. All motion is composite-only, with a variant gallery at /components/route-transition and a choosing-a-variant guide at /docs/transitions.",
      },
      {
        type: "added",
        title: "Per-item CSS injection in the CLI",
        description:
          "Registry items can now carry a css snippet: kira-kit add route-transition merges the spring token, entrance keyframes, and view-transition tuning straight into your global stylesheet. The merge is idempotent — tokens upsert, keyframes replace, and @media blocks merge without clobbering existing rules. The TanStack Start template ships pre-wired with route transitions.",
      },
      {
        type: "changed",
        title: "Smoother docs navigation",
        description:
          "The docs app now crossfades path changes with the native View Transitions API (150ms, tuned in base CSS), falls back to the keyed entrance fade elsewhere, shows the top progress bar while routes load, and preloads lazy route chunks on hover intent.",
      },
      {
        type: "added",
        title: "Lib support modules ship with components",
        description:
          "The src/lib support modules are now registry:lib items resolved transitively, so color-picker and every other component install complete. A new lib-resolution check prevents missing-module regressions.",
      },
      {
        type: "added",
        title: "Published JSON schemas",
        description:
          "registry, registry-item, and components schemas are emitted to /schema/*.json and referenced by built payloads and new configs.",
      },
      {
        type: "added",
        title: "Font options for sans and mono",
        description:
          "init and theme accept --font (geist, inter, manrope, plus-jakarta-sans, space-grotesk, dm-sans) and --font-mono (geist-mono, jetbrains-mono, fira-code). Fonts apply to existing projects without --force — only the @fontsource imports and font tokens change, never colors. The theming page previews every pairing live, and the preview persists across pages and reloads.",
      },
      {
        type: "added",
        title: "Icon library switch: Tabler or Lucide",
        description:
          '--icon lucide rewrites icon imports at install time, keeping local names aliased so usages keep their names. Filled Tabler icons get fill="currentColor" injected and Tabler stroke-width props become strokeWidth; a few names map to approximate Lucide equivalents. Switch an existing project with kira-kit theme --icon lucide --apply, then kira-kit add --all --overwrite.',
      },
      {
        type: "removed",
        title: "Legacy public/r/index.json",
        description:
          "The stale legacy index is pruned; registry.json is the single registry index.",
      },
      {
        type: "fixed",
        title: "Code blocks follow the mono font token",
        description:
          "A --font-mono token and @fontsource-variable/geist-mono import ship with the base CSS; CodeBlock's default fontFamily is now var(--font-mono, ui-monospace, monospace) instead of a hardcoded family that was never installed.",
      },
      {
        type: "fixed",
        title: "Theming picker reflects the applied preset",
        description:
          "The theming page's preset grid, live preview, and Applied state now initialize from the site-wide preset and follow the sidebar switcher, instead of always highlighting a hardcoded preset that contradicted the active theme.",
      },
    ],
  },
  {
    version: "0.4.0",
    date: "November 19, 2026",
    changes: [
      {
        type: "added",
        title: "Spacing contract enforcement",
        description:
          "A 4px-based contract now governs control heights, gaps, padding, and radii. The CLI's spacing-scale check flags half-steps on heights, widths, gaps, and horizontal padding; optical exceptions are documented suppressions.",
      },
      {
        type: "added",
        title: "/ui-preview kitchen sink",
        description:
          "A single page rendering the contract's control ladder, gap tiers, and container metrics side by side.",
      },
      {
        type: "added",
        title: "Documentation pages",
        description:
          "New docs for introduction, installation, theming, CLI, typeset, form, and this changelog (PR #5).",
      },
      {
        type: "added",
        title: "Site-wide theme preset picker",
        description:
          "A theme preset picker with dark/light control across the docs site, backed by shared theme presets (PR #8).",
      },
      {
        type: "changed",
        title: "Control ladder alignment across the kit",
        description:
          "Button gains xl and icon-xl sizes; Input, Select, Textarea, Card, Field, and dropdown menus adopt the unified height ladder and menu-item metrics.",
      },
      {
        type: "fixed",
        title: "Sidebar FLIP context crash",
        description:
          "FLIP context access is deferred until mount, fixing a crash in the sidebar demo (PR #2).",
      },
      {
        type: "fixed",
        title: "Combobox select layout and affordance icon sizes",
        description:
          "One combobox select layout regression and contract affordance icon sizes corrected.",
      },
      {
        type: "fixed",
        title: "Build and deploy refinements",
        description:
          "Subtle theme borders, configurable deploy port, and faster builds (PR #6); deployment publishes no host port so Coolify proxy routing works (PR #7).",
      },
    ],
  },
  {
    version: "0.3.0",
    date: "November 18, 2026",
    changes: [
      {
        type: "fixed",
        title: "Input focus ring offsets",
        description:
          "Focus rings sit flush with control borders instead of offsetting outside them (PR #1).",
      },
    ],
  },
  {
    version: "0.2.1",
    date: "November 17, 2026",
    changes: [
      {
        type: "changed",
        title: "CLI commands, checks, themes, and templates refined",
        description:
          "Follow-up polish across the rewritten CLI surface after the 0.2.0 rewrite.",
      },
      {
        type: "added",
        title: "CI and deployment",
        description:
          "GitHub Actions check workflow, Docker/nginx deployment, and Vercel configuration.",
      },
      {
        type: "added",
        title: "Per-group component upgrade notes",
        description:
          "AGENTS/README refreshed; docs/*-upgrade.md notes record what changed per component group.",
      },
    ],
  },
  {
    version: "0.2.0",
    date: "November 17, 2026",
    changes: [
      {
        type: "breaking",
        title: "Package renamed: @kira-kit/cli → kira-kit",
        description:
          "The CLI is now published as kira-kit with a kira-kit bin. Node 22+ required.",
      },
      {
        type: "added",
        title: "CLI rewrite on a pinned registry core",
        description:
          "build/check/add/init delegate to a pinned registry CLI; new create, migrate, search, theme, and view commands; four embedded project templates; vitest coverage.",
      },
      {
        type: "added",
        title: "OKLCH theme engine and nine presets",
        description:
          "Generate a full light/dark palette from any primary color, verified against WCAG 2.2 AA and APCA at build time.",
      },
      {
        type: "added",
        title: "Agent-readable registry docs",
        description:
          "llms.txt and per-item markdown generated under /docs/ with every build.",
      },
      {
        type: "changed",
        title: "Registry sync: 92 items in registries-map format",
        description:
          "Components and hooks re-manifested for the registries map format; Kira* mega-components (KiraSidebar, KiraTable, KiraToaster, KiraStepper, and more) land across the catalog.",
      },
      {
        type: "removed",
        title: "Legacy build script",
        description:
          "scripts/build-registry.ts retired in favor of kira-kit build; mediapipe UMD shim dropped after the tensorflow removal.",
      },
    ],
  },
  {
    version: "Tooling",
    date: "October 19, 2026",
    changes: [
      {
        type: "changed",
        title: "ESLint migrated to oxlint",
        description:
          "Lint stack moved to oxlint with shared presets; registry build scripts updated alongside.",
      },
    ],
  },
  {
    version: "0.1.0",
    date: "January 22, 2026",
    changes: [
      {
        type: "added",
        title: "First CLI (@kira-kit/cli)",
        description:
          "Initial command-line tooling for building the component registry, with early tests and frontend optimizations.",
      },
    ],
  },
  {
    version: "Foundation",
    date: "December 2025",
    changes: [
      {
        type: "added",
        title: "Component suite and docs app",
        description:
          "First commit December 15; the comprehensive component suite, documentation pages, app layout, and routing landed through late December on Base UI, Tailwind CSS v4, and TypeScript.",
      },
    ],
  },
];

const LATEST_RELEASES = RELEASES.slice(0, 2);
const EARLIER_RELEASES = RELEASES.slice(2);

const FILTER_TYPES: readonly { value: ChangeType | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "breaking", label: "Breaking" },
  { value: "added", label: "Added" },
  { value: "changed", label: "Changed" },
  { value: "fixed", label: "Fixed" },
  { value: "removed", label: "Removed" },
];

const CHANGE_BADGE_STYLES: Record<
  ChangeType,
  { label: string; className: string }
> = {
  breaking: { label: "Breaking", className: "docs-chip-deprecated" },
  added: { label: "Added", className: "bg-primary/10 docs-accent" },
  changed: { label: "Changed", className: "docs-chip-fixed" },
  fixed: { label: "Fixed", className: "docs-chip-added" },
  deprecated: { label: "Deprecated", className: "docs-chip-deprecated" },
  removed: { label: "Removed", className: "bg-muted text-muted-foreground" },
};

const SECTIONS: readonly TocEntry[] = [
  { id: "releases", label: "Releases" },
  ...LATEST_RELEASES.map((release) => ({
    id: releaseAnchorId(release.version),
    label: release.version,
  })),
  { id: "earlier-releases", label: "Earlier releases" },
  { id: "how-we-version", label: "How we version" },
];

function releaseAnchorId(version: string) {
  return version.toLowerCase().replace(/\s+/g, "-");
}

function normalizeAnchor(hash: string) {
  return hash
    .replace(/^#/, "")
    .trim()
    .toLowerCase()
    .replace(/^v(?=\d)/, "")
    .replace(/-/g, ".");
}

function findMatchingRelease(hash: string) {
  const target = normalizeAnchor(hash);

  if (!target) return undefined;

  return RELEASES.find((release) => {
    const id = releaseAnchorId(release.version);

    return (
      id === target || id.replace(/\./g, "-") === target.replace(/\./g, "-")
    );
  });
}

function filterChanges(changes: readonly Change[], filter: ChangeType | "all") {
  return filter === "all"
    ? changes
    : changes.filter((change) => change.type === filter);
}

function ChangeRowList({ changes }: { changes: readonly Change[] }) {
  return (
    <ul className="flex flex-col divide-y divide-border border-t border-border">
      {changes.map((change) => {
        const badge = CHANGE_BADGE_STYLES[change.type];

        return (
          <li
            key={`${change.type}-${change.title}`}
            className="flex flex-col gap-1.5 py-3.5 sm:flex-row sm:items-start sm:gap-3"
          >
            <div className="flex shrink-0 sm:w-25">
              <span
                className={cn(
                  "inline-flex h-5.75 items-center rounded-lg px-2 text-xs font-semibold leading-[1.42]",
                  badge.className,
                )}
              >
                {badge.label}
              </span>
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <h3 className="text-base font-semibold leading-[1.15] tracking-[-0.35px] text-foreground">
                {change.title}
              </h3>
              {change.description && (
                <p className="text-sm leading-[1.53] text-muted-foreground">
                  {change.description}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function FilterChipsSection({
  filter,
  onFilterChange,
  totalMatches,
}: {
  filter: ChangeType | "all";
  onFilterChange: (next: ChangeType | "all") => void;
  totalMatches: number;
}) {
  return (
    <DocSection id="releases" title="Releases">
      <fieldset className="flex flex-wrap gap-1.5 border-0 p-0 sm:gap-2">
        <legend className="sr-only">Filter releases by change type</legend>
        {FILTER_TYPES.map((option) => {
          const active = filter === option.value;

          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={active ? undefined : () => onFilterChange(option.value)}
              className={cn(
                "docs-focus-ring inline-flex h-11 items-center rounded-[6px] border px-2.5 text-[13px] font-semibold leading-[1.42] transition-colors duration-150 sm:px-3.5",
                active
                  ? "border-primary bg-primary/10 docs-accent"
                  : "border-border bg-card text-foreground hover:bg-accent/50",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </fieldset>
      <p className="sr-only" aria-live="polite">
        Showing {totalMatches} matching{" "}
        {totalMatches === 1 ? "entry" : "entries"}.
      </p>
    </DocSection>
  );
}

function LatestReleaseSection({
  release,
  filter,
}: {
  release: Release;
  filter: ChangeType | "all";
}) {
  const changes = filterChanges(release.changes, filter);
  const id = releaseAnchorId(release.version);

  return (
    <DocSection id={id} title={release.version} meta={release.date}>
      {changes.length > 0 ? (
        <ChangeRowList changes={changes} />
      ) : (
        <p className="border-t border-border pt-3.5 text-sm leading-[1.53] text-muted-foreground">
          No {filter} entries in {release.version}.
        </p>
      )}
    </DocSection>
  );
}

function EarlierReleaseRow({
  release,
  changes,
  open,
  onOpenChange,
  filterActive,
}: {
  release: Release;
  changes: readonly Change[];
  open: boolean;
  onOpenChange: (next: boolean) => void;
  filterActive: boolean;
}) {
  const anchorId = releaseAnchorId(release.version);

  return (
    <CollapsiblePrimitive.Root
      id={anchorId}
      open={open}
      onOpenChange={onOpenChange}
      className="scroll-mt-20"
    >
      <CollapsiblePrimitive.Trigger className="docs-focus-ring flex min-h-11 w-full items-center gap-2.5 py-2.5 text-left transition-colors duration-150 hover:bg-muted/30">
        <span className="w-21.75 shrink-0 font-mono text-[13px] font-semibold leading-[1.42] docs-accent sm:w-27.5">
          {release.version}
        </span>
        <span className="min-w-0 flex-1 text-[13px] leading-[1.53] text-muted-foreground">
          {release.date}
          {filterActive && (
            <span className="ml-2 font-mono text-xs text-foreground/75">
              ({changes.length})
            </span>
          )}
        </span>
        <IconChevronDown
          aria-hidden="true"
          className={cn(
            "size-3.75 shrink-0 text-muted-foreground transition-transform duration-150 motion-reduce:transition-none",
            open && "rotate-180",
          )}
        />
      </CollapsiblePrimitive.Trigger>

      <CollapsiblePrimitive.Panel className="overflow-hidden">
        <div className="pb-3">
          <ChangeRowList changes={changes} />
        </div>
      </CollapsiblePrimitive.Panel>
    </CollapsiblePrimitive.Root>
  );
}

function EarlierReleasesSection({
  filter,
  expandedVersions,
  onToggleVersion,
}: {
  filter: ChangeType | "all";
  expandedVersions: ReadonlySet<string>;
  onToggleVersion: (version: string, nextOpen: boolean) => void;
}) {
  const visibleReleases = EARLIER_RELEASES.flatMap((release) => {
    const changes = filterChanges(release.changes, filter);

    return changes.length > 0 ? [{ release, changes }] : [];
  });

  return (
    <DocSection id="earlier-releases" title="Earlier releases">
      {visibleReleases.length > 0 ? (
        <div className="flex flex-col divide-y divide-border border-t border-border">
          {visibleReleases.map(({ release, changes }) => (
            <EarlierReleaseRow
              key={release.version}
              release={release}
              changes={changes}
              open={expandedVersions.has(release.version)}
              onOpenChange={(next) => onToggleVersion(release.version, next)}
              filterActive={filter !== "all"}
            />
          ))}
        </div>
      ) : (
        <p className="border-t border-border pt-3.5 text-sm leading-[1.53] text-muted-foreground">
          No {filter} entries in earlier releases.
        </p>
      )}
    </DocSection>
  );
}

function HowWeVersionSection() {
  return (
    <DocSection
      id="how-we-version"
      title="How we version"
      description="The CLI uses Changesets. Installed components are source files you own. Check the component’s page for item-level history."
    >
      <a
        href={COMMIT_HISTORY_URL}
        target="_blank"
        rel="noreferrer"
        className="docs-focus-ring inline-flex min-h-11 w-fit items-center gap-1.5 rounded-[6px] text-sm font-semibold leading-[1.42] docs-accent underline-offset-4 hover:underline"
      >
        <span>Browse full commit history on GitHub</span>
        <IconArrowUpRight aria-hidden="true" className="size-3.75" />
      </a>
    </DocSection>
  );
}

export default function ChangelogPage() {
  const [filter, setFilter] = useState<ChangeType | "all">("all");

  const [expandedVersions, setExpandedVersions] = useState<ReadonlySet<string>>(
    () => {
      if (typeof window === "undefined") return new Set();

      const matched = findMatchingRelease(window.location.hash);

      return matched ? new Set([matched.version]) : new Set();
    },
  );

  useEffect(() => {
    const syncHash = () => {
      const matched = findMatchingRelease(window.location.hash);

      if (!matched) return;

      const anchorId = releaseAnchorId(matched.version);

      setExpandedVersions((current) =>
        current.has(matched.version)
          ? current
          : new Set([...current, matched.version]),
      );

      window.requestAnimationFrame(() => scrollToSection(anchorId));
    };

    syncHash();
    window.addEventListener("hashchange", syncHash);

    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

  const totalMatches = RELEASES.reduce(
    (sum, release) => sum + filterChanges(release.changes, filter).length,
    0,
  );

  const handleToggleVersion = (version: string, nextOpen: boolean) => {
    setExpandedVersions((current) => {
      const next = new Set(current);

      if (nextOpen) next.add(version);
      else next.delete(version);

      return next;
    });
  };

  return (
    <DocPage
      title="Changelog"
      crumb="Changelog"
      description="Follow changes to the registry and CLI. Check breaking changes before updating local components."
      sections={SECTIONS}
    >
      <FilterChipsSection
        filter={filter}
        onFilterChange={(next) => {
          setFilter(next);
          setExpandedVersions(
            new Set(
              next === "all"
                ? []
                : EARLIER_RELEASES.map(({ version }) => version),
            ),
          );
        }}
        totalMatches={totalMatches}
      />

      {LATEST_RELEASES.map((release) => (
        <LatestReleaseSection
          key={release.version}
          release={release}
          filter={filter}
        />
      ))}

      <EarlierReleasesSection
        filter={filter}
        expandedVersions={expandedVersions}
        onToggleVersion={handleToggleVersion}
      />

      <HowWeVersionSection />
    </DocPage>
  );
}
