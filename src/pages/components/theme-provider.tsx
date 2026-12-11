import type { ComponentProps as ReactComponentProps } from "react";
import * as React from "react";
import { IconDeviceDesktop, IconMoon, IconSun } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import {
  ThemeToggle,
  getThemeBootstrapScript,
  useTheme,
  type ThemePreference,
  type ThemeTransitionVariant,
} from "@/components/ui/theme-provider";
import {
  APIReference,
  Changelog,
  ComponentPage,
  DemoTabs,
  DemoWrapper,
  FeatureGrid,
  KeyboardShortcuts,
  PageHeader,
  UsageBlock,
} from "@/components/docs";
import { ThemeProviderInstallationCard } from "@/components/docs/segmented-installation-guide";

function BasicToggleDemo() {
  const { theme, preference } = useTheme();

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <ThemeToggle variant="outline" />
        <ThemeToggle variant="outline" showLabel={false} />
        <ThemeToggle variant="secondary" size="sm" />
      </div>
      <output className="text-xs text-muted-foreground">
        Resolved:{" "}
        <span className="font-mono font-medium text-foreground">{theme}</span> ·
        Preference:{" "}
        <span className="font-mono font-medium text-foreground">
          {preference}
        </span>
      </output>
    </div>
  );
}

const basicToggleCode = `import { ThemeToggle } from "@/components/ui/theme-provider";

export function ThemeActions() {
  return (
    <div className="flex items-center gap-3">
      <ThemeToggle variant="outline" />
      <ThemeToggle variant="outline" showLabel={false} />
      <ThemeToggle variant="secondary" size="sm" />
    </div>
  );
}`;

function CustomHookDemo() {
  const { theme, preference, setTheme, toggleTheme } = useTheme();

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant={preference === "light" ? "default" : "outline"}
          aria-pressed={preference === "light"}
          onClick={(event) => setTheme("light", { event })}
        >
          <IconSun className="size-4" aria-hidden />
          Light
        </Button>
        <Button
          type="button"
          size="sm"
          variant={preference === "dark" ? "default" : "outline"}
          aria-pressed={preference === "dark"}
          onClick={(event) => setTheme("dark", { event })}
        >
          <IconMoon className="size-4" aria-hidden />
          Dark
        </Button>
        <Button
          type="button"
          size="sm"
          variant={preference === "system" ? "default" : "outline"}
          aria-pressed={preference === "system"}
          onClick={(event) => setTheme("system", { event })}
        >
          <IconDeviceDesktop className="size-4" aria-hidden />
          System
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={toggleTheme}>
          Toggle
        </Button>
      </div>
      <output className="text-xs text-muted-foreground">
        Preference:{" "}
        <span className="font-mono font-medium text-foreground">
          {preference}
        </span>{" "}
        → Applied class on <code className="font-mono">&lt;html&gt;</code>:{" "}
        <span className="font-mono font-medium text-foreground">.{theme}</span>
      </output>
    </div>
  );
}

const customHookCode = `import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/ui/theme-provider";

export function ThemeSwitcher() {
  const { theme, preference, setTheme, toggleTheme } = useTheme();

  return (
    <div className="flex items-center gap-2">
      <Button
        variant={preference === "light" ? "default" : "outline"}
        onClick={(event) => setTheme("light", { event })}
      >
        Light
      </Button>
      <Button
        variant={preference === "dark" ? "default" : "outline"}
        onClick={(event) => setTheme("dark", { event })}
      >
        Dark
      </Button>
      <Button
        variant={preference === "system" ? "default" : "outline"}
        onClick={(event) => setTheme("system", { event })}
      >
        System
      </Button>
      {/* toggleTheme accepts the click event directly for an origin-aware reveal */}
      <Button variant="ghost" onClick={toggleTheme}>
        Toggle ({theme})
      </Button>
    </div>
  );
}`;

function TransitionVariantsDemo() {
  const { theme, setTheme } = useTheme();

  const [variant, setVariant] =
    React.useState<ThemeTransitionVariant>("circle");

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex flex-wrap items-center justify-center gap-1">
        {transitionVariantChoices.map((choice) => (
          <Button
            key={choice}
            type="button"
            size="sm"
            variant={variant === choice ? "default" : "outline"}
            aria-pressed={variant === choice}
            onClick={() => setVariant(choice)}
          >
            {choice}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button
          type="button"
          size="sm"
          onClick={(event) =>
            setTheme(theme === "light" ? "dark" : "light", {
              event,
              variant,
            })
          }
        >
          Toggle
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={(event) => setTheme("light", { event, variant })}
        >
          <IconSun className="size-4" aria-hidden />
          Light
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={(event) => setTheme("dark", { event, variant })}
        >
          <IconMoon className="size-4" aria-hidden />
          Dark
        </Button>
      </div>
      <output className="text-center text-xs text-muted-foreground">
        Active variant:{" "}
        <span className="font-mono font-medium text-foreground">{variant}</span>{" "}
        · click the right half of the page to reverse the sweep direction.
      </output>
    </div>
  );
}

const transitionVariantsCode = `import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  useTheme,
  type ThemeTransitionVariant,
} from "@/components/ui/theme-provider";

const variants = ["circle", "fade", "wipe", "curtain", "none"] satisfies readonly ThemeTransitionVariant[];

export function TransitionPicker() {
  const { theme, setTheme } = useTheme();
  const [variant, setVariant] =
    useState<ThemeTransitionVariant>("circle");

  return (
    <div className="flex flex-wrap items-center gap-2">
      {variants.map((choice) => (
        <Button
          key={choice}
          size="sm"
          variant={variant === choice ? "default" : "outline"}
          aria-pressed={variant === choice}
          onClick={() => setVariant(choice)}
        >
          {choice}
        </Button>
      ))}
      <Button
        size="sm"
        onClick={(event) =>
          setTheme(theme === "light" ? "dark" : "light", {
            event,
            variant,
          })
        }
      >
        Toggle
      </Button>
    </div>
  );
}`;

function SsrBootstrapDemo() {
  const [cookieMode, setCookieMode] = React.useState(true);

  const [initialTheme, setInitialTheme] =
    React.useState<ThemePreference>("system");

  const script = React.useMemo(
    () =>
      cookieMode
        ? getThemeBootstrapScript({ initialTheme, storageKey: null })
        : getThemeBootstrapScript({
            defaultTheme: initialTheme,
            storageKey: "kira-theme",
          }),
    [cookieMode, initialTheme],
  );

  return (
    <div className="flex w-full max-w-xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={cookieMode ? "default" : "outline"}
            aria-pressed={cookieMode}
            onClick={() => setCookieMode(true)}
          >
            SSR Cookie (storageKey=null)
          </Button>
          <Button
            type="button"
            size="sm"
            variant={cookieMode ? "outline" : "default"}
            aria-pressed={!cookieMode}
            onClick={() => setCookieMode(false)}
          >
            localStorage Fallback
          </Button>
        </div>
        <div className="flex items-center gap-1">
          {preferenceChoices.map((choice) => (
            <Button
              key={choice}
              type="button"
              size="sm"
              variant={initialTheme === choice ? "secondary" : "ghost"}
              aria-pressed={initialTheme === choice}
              onClick={() => setInitialTheme(choice)}
            >
              {choice}
            </Button>
          ))}
        </div>
      </div>
      <pre className="overflow-x-auto rounded-lg border border-border bg-muted/40 p-3 font-mono text-xs text-foreground">
        <code>{script}</code>
      </pre>
      <output className="text-xs text-muted-foreground">
        {cookieMode
          ? "Cookie mode skips localStorage reads/writes so stale storage can never flash over server-rendered HTML."
          : "Storage mode reads localStorage first, preserves 'system' preferences, and falls back to defaultTheme."}
      </output>
    </div>
  );
}

const ssrBootstrapCode = `import {
  ThemeProvider,
  getThemeBootstrapScript,
  type ThemePreference,
} from "@/components/ui/theme-provider";

// 1. Place in <head> before paint (TanStack Start, Next.js, Remix)
export function HeadThemeScript({ cookieTheme }: { cookieTheme: ThemePreference }) {
  return (
    <script
      dangerouslySetInnerHTML={{
        __html: getThemeBootstrapScript({
          initialTheme: cookieTheme,
          storageKey: null,
        }),
      }}
    />
  );
}

// 2. Own persistence via controlled value + onThemeChange with storageKey={null}
export function AppShell({
  cookieTheme,
  setCookieTheme,
  children,
}: {
  cookieTheme: ThemePreference;
  setCookieTheme: (next: ThemePreference) => void;
  children: React.ReactNode;
}) {
  return (
    <ThemeProvider
      value={cookieTheme}
      storageKey={null}
      onThemeChange={(preference) => setCookieTheme(preference)}
    >
      {children}
    </ThemeProvider>
  );
}`;

function StressDemo() {
  const { theme, preference } = useTheme();

  return (
    <div className="max-w-xs space-y-4">
      <div className="space-y-2">
        <p className="text-sm font-medium">
          Narrow sidebar container with full-width toggle and long descriptive
          context copy
        </p>
        <ThemeToggle variant="outline" />
      </div>
      <div className="flex items-center justify-between gap-2 rounded-lg border border-border p-3">
        <span className="truncate text-xs text-muted-foreground">
          Disabled control ({preference} → {theme})
        </span>
        <ThemeToggle variant="outline" showLabel={false} disabled />
      </div>
      <div className="space-y-2">
        <ThemeToggle variant="secondary" disabled />
      </div>
    </div>
  );
}

const stressCode = `import { ThemeToggle, useTheme } from "@/components/ui/theme-provider";

export function StressDemo() {
  const { theme, preference } = useTheme();

  return (
    <div className="max-w-xs space-y-4">
      <ThemeToggle variant="outline" />
      <div className="flex items-center justify-between gap-2 rounded-lg border border-border p-3">
        <span className="truncate text-xs text-muted-foreground">
          Disabled control ({preference} → {theme})
        </span>
        <ThemeToggle variant="outline" showLabel={false} disabled />
      </div>
      <ThemeToggle variant="secondary" disabled />
    </div>
  );
}`;

const usageCode = `import {
  ThemeProvider,
  ThemeToggle,
  getThemeBootstrapScript,
} from "@/components/ui/theme-provider";

export function App({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider defaultTheme="system" storageKey="kira-theme">
      <header className="flex justify-end p-4">
        <ThemeToggle showLabel={false} />
      </header>
      {children}
    </ThemeProvider>
  );
}

// Optional <head> snippet for zero-flash first paint:
// getThemeBootstrapScript({ defaultTheme: "system", storageKey: "kira-theme" })`;

export default function ThemeProviderPage() {
  return (
    <ComponentPage>
      <PageHeader
        title="Theme Provider"
        version="v1.2.2"
        description="SSR-safe light, dark, and system theme context with live OS change tracking, controlled cookie support, a pre-paint bootstrap script helper, and five GPU-composited View Transition variants for theme swaps."
      />

      <FeatureGrid
        features={themeProviderFeatures}
        description="Capabilities built into Kira Kit."
      />

      <DemoTabs defaultValue="toggle" tabs={themeProviderDemoTabs} />

      <ThemeProviderInstallationCard />

      <KeyboardShortcuts
        shortcuts={themeProviderShortcuts}
        description="Keyboard navigation and activation bindings."
      />

      <UsageBlock
        code={usageCode}
        title="Usage"
        description="Wrap your root route once and read or update the theme preference anywhere below."
        notes={[
          {
            label: "Controlled / SSR cookie mode",
            body: "Pass value={cookieTheme}, onThemeChange={saveCookie}, and storageKey={null} so your server cookie stays authoritative with zero localStorage reads or writes.",
          },
          {
            label: "Pre-paint bootstrap script",
            body: "Call getThemeBootstrapScript({ initialTheme, defaultTheme, storageKey }) in <head> so first paint matches ThemeProvider without hand-rolled script drift.",
          },
          {
            label: "ThemeToggle vs useTheme",
            body: "Use ThemeToggle for ready-made sidebar rows or icon-only header buttons; call useTheme() when building 3-way Light / Dark / System switchers.",
          },
          {
            label: "Anchoring the reveal",
            body: "onClick={toggleTheme} already forwards the click, and setTheme(theme, { event }) anchors the reveal to the control. Omit both — Spotlight, effects — and the circle variant falls back to a short crossfade.",
          },
          {
            label: "Transition variants",
            body: 'Set transitionVariant on ThemeProvider to pick the motion for the whole app: "circle" (radial bloom), "fade" (180ms crossfade), "wipe" (horizontal sweep), "curtain" (vertical sweep), or "none" (instant). Pass variant per call to override it.',
          },
        ]}
      />

      <APIReference
        sections={themeProviderApi}
        description="Props, return values, and defaults for ThemeProvider, useTheme, ThemeToggle, and getThemeBootstrapScript."
      />

      <Changelog
        entries={themeProviderChangelog}
        title="Changelog"
        description="Version history for Theme Provider."
      />
    </ComponentPage>
  );
}

const preferenceChoices = ["system", "light", "dark"] as const;

const transitionVariantChoices = [
  "circle",
  "fade",
  "wipe",
  "curtain",
  "none",
] satisfies readonly ThemeTransitionVariant[];

const themeProviderFeatures = [
  {
    title: "Native system preference & live OS sync",
    description:
      'Separates user preference ("light" | "dark" | "system") from resolved theme ("light" | "dark") and subscribes to prefers-color-scheme changes automatically.',
  },
  {
    title: "SSR & cookie authoritative mode",
    description:
      "Pass controlled value + onThemeChange with storageKey={null} to disable localStorage completely and prevent stale storage from flashing over server cookies.",
  },
  {
    title: "Pre-paint bootstrap script helper",
    description:
      "Exports getThemeBootstrapScript() so SSR frameworks can inject a synchronized <head> script with identical resolution rules and zero flash.",
  },
  {
    title: "Origin-aware reveal & interruptible icon morph",
    description:
      "Theme swaps run inside a GPU-composited View Transition with five curated variants — a 380ms circular bloom, a 180ms crossfade, 340ms wipe, 360ms curtain, or none — plus a sun/moon morph that reverses mid-flight instead of restarting.",
  },
] satisfies ReactComponentProps<typeof FeatureGrid>["features"];

const themeProviderDemoTabs = [
  {
    value: "toggle",
    label: "ThemeToggle",
    demo: (
      <DemoWrapper
        title="Built-in ThemeToggle"
        description="Supports labeled sidebar rows and compact icon-only header buttons."
        code={basicToggleCode}
      >
        <BasicToggleDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "hook",
    label: "useTheme Hook",
    demo: (
      <DemoWrapper
        title="Programmatic 3-way control with useTheme"
        description='Read resolved theme and preference, call setTheme("light" | "dark" | "system"), or toggle directly.'
        code={customHookCode}
      >
        <CustomHookDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "ssr",
    label: "SSR & Cookies",
    demo: (
      <DemoWrapper
        title="SSR cookie mode & getThemeBootstrapScript"
        description="Inspect the exact pre-paint script generated for cookie-backed SSR or localStorage apps."
        code={ssrBootstrapCode}
      >
        <SsrBootstrapDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "variants",
    label: "Transitions",
    demo: (
      <DemoWrapper
        title="Transition variants"
        description="Pick a variant, then swap the theme to compare all five motions live."
        code={transitionVariantsCode}
      >
        <TransitionVariantsDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "stress",
    label: "Stress Cases",
    demo: (
      <DemoWrapper
        title="Stress Cases"
        description="Long context labels, disabled toggles, and narrow max-w-xs containers."
        code={stressCode}
      >
        <StressDemo />
      </DemoWrapper>
    ),
  },
] satisfies ReactComponentProps<typeof DemoTabs>["tabs"];

const themeProviderShortcuts = [
  {
    keys: "Tab",
    description: "Moves focus to ThemeToggle with the kit focus-visible ring.",
  },
  {
    keys: "Enter / Space",
    description:
      "Toggles between light and dark mode using native Button semantics.",
  },
] satisfies ReactComponentProps<typeof KeyboardShortcuts>["shortcuts"];

const themeProviderApi = [
  {
    title: "ThemeProvider",
    props: [
      {
        prop: "children",
        type: "React.ReactNode",
        default: "-",
        description: "Application tree that consumes theme state.",
      },
      {
        prop: "defaultTheme",
        type: '"light" | "dark" | "system"',
        default: '"system"',
        description:
          'Fallback preference when no controlled value or stored preference exists. "system" tracks prefers-color-scheme live.',
      },
      {
        prop: "value",
        type: '"light" | "dark" | "system"',
        default: "-",
        description:
          "Authoritative controlled/SSR preference (for example, read from a server cookie). Takes precedence over localStorage.",
      },
      {
        prop: "onThemeChange",
        type: "(preference: ThemePreference, resolved: ResolvedTheme) => void",
        default: "-",
        description:
          "Callback fired when setTheme or toggleTheme is invoked, receiving both the next preference and resolved theme.",
      },
      {
        prop: "storageKey",
        type: "string | null | false",
        default: '"kira-theme"',
        description:
          "localStorage key used to persist user preference. Pass null or false to disable localStorage reads and writes.",
      },
      {
        prop: "disableTransition",
        type: "boolean",
        default: "false",
        description:
          "Commits theme changes without a View Transition, for environments where the reveal fights a surrounding animation.",
      },
      {
        prop: "transitionVariant",
        type: '"circle" | "fade" | "wipe" | "curtain" | "none"',
        default: '"circle"',
        description:
          "Theme swap motion for every change: radial bloom, unanchored crossfade, horizontal wipe, vertical curtain, or instant. Overridable per call via ThemeChangeOptions.variant.",
      },
    ],
  },
  {
    title: "ThemeChangeOptions",
    props: [
      {
        prop: "event",
        type: "ThemeTransitionEventLike | null",
        default: "-",
        description:
          "Activation that anchors the reveal circle. Pointer clicks use clientX/clientY; keyboard activation falls back to the button centre.",
      },
      {
        prop: "origin",
        type: "{ x: number; y: number }",
        default: "-",
        description:
          "Explicit viewport origin in CSS pixels. Takes precedence over event.",
      },
      {
        prop: "animate",
        type: "boolean",
        default: "true",
        description:
          "Pass false to commit this one change instantly while leaving transitions enabled globally.",
      },
      {
        prop: "variant",
        type: '"circle" | "fade" | "wipe" | "curtain" | "none"',
        default: "ThemeProvider transitionVariant",
        description:
          "Transition style for this one change. Wins over ThemeProvider's transitionVariant unless disableTransition or animate: false is set.",
      },
    ],
  },
  {
    title: "useTheme()",
    props: [
      {
        prop: "theme",
        type: '"light" | "dark"',
        default: "-",
        description:
          "Resolved concrete theme currently applied to document.documentElement.",
      },
      {
        prop: "preference",
        type: '"light" | "dark" | "system"',
        default: "-",
        description:
          "Active stored, controlled, or fallback preference before OS resolution.",
      },
      {
        prop: "setTheme",
        type: "(theme: ThemePreference, options?: ThemeChangeOptions) => void",
        default: "-",
        description:
          'Sets light, dark, or system preference without overwriting "system" with the resolved OS class. Pass the click event as { event } to anchor the reveal circle.',
      },
      {
        prop: "toggleTheme",
        type: "(trigger?: ThemeToggleTrigger) => void",
        default: "-",
        description:
          "Switches to the opposite resolved theme (light ↔ dark) and stores the explicit choice. Accepts a React or DOM mouse event directly, so onClick={toggleTheme} is origin-aware.",
      },
    ],
  },
  {
    title: "ThemeToggle",
    props: [
      {
        prop: "showLabel",
        type: "boolean",
        default: "true",
        description:
          'Displays "Dark mode" / "Light mode" beside the icon; set false for an icon-only button.',
      },
      {
        prop: "variant",
        type: 'ButtonProps["variant"]',
        default: '"ghost"',
        description: "Visual variant forwarded directly to kit Button.",
      },
      {
        prop: "size",
        type: 'ButtonProps["size"]',
        default: '"default" | "icon"',
        description:
          'Button size; defaults to "default" when showLabel is true and "icon" when false.',
      },
      {
        prop: "className",
        type: "string",
        default: "-",
        description: "Additional CSS classes merged with the toggle button.",
      },
    ],
  },
  {
    title: "getThemeBootstrapScript(options?)",
    props: [
      {
        prop: "initialTheme",
        type: '"light" | "dark" | "system"',
        default: "-",
        description:
          "Authoritative SSR preference (for example, from a server cookie). Skips localStorage when set.",
      },
      {
        prop: "defaultTheme",
        type: '"light" | "dark" | "system"',
        default: '"system"',
        description:
          "Fallback preference used when initialTheme is omitted and localStorage has no valid value.",
      },
      {
        prop: "storageKey",
        type: "string | null | false",
        default: '"kira-theme"',
        description:
          "localStorage key to read when initialTheme is omitted. Pass null or false to omit localStorage access entirely.",
      },
    ],
  },
] satisfies ReactComponentProps<typeof APIReference>["sections"];

const themeProviderChangelog = [
  {
    version: "1.2.2",
    date: "11 December 2026",
    changes: [
      {
        type: "fixed",
        title:
          "Resync toggle state on controlled rejection and skipped transitions",
        description:
          "Reconciled pending View Transition and toggle tracking refs when a controlled parent defers or rejects a theme change or when the browser skips a View Transition before running the update callback.",
      },
    ],
  },
  {
    version: "1.2.1",
    date: "03 December 2026",
    changes: [
      {
        type: "fixed",
        title:
          "Latest theme write and rapid double toggles win over queued transitions",
        description:
          "Sequential setTheme calls and rapid toggleTheme clicks now supersede older queued View Transition snapshots in controlled, uncontrolled, and reduced-motion modes.",
      },
    ],
  },
  {
    version: "1.2.0",
    date: "30 November 2026",
    changes: [
      {
        type: "added",
        title: "Origin-aware View Transition for theme swaps",
        description:
          "Theme changes now run inside document.startViewTransition with a circular reveal clipped from the clicked control (380ms, cubic-bezier(0.23, 1, 0.32, 1)) or a 180ms crossfade when no trigger exists, driven by the new startThemeTransition helper in @kira-kit/view-transition.",
      },
      {
        type: "added",
        title: "Curated transition variants: circle, fade, wipe, curtain, none",
        description:
          'Added ThemeTransitionVariant plus transitionVariant on ThemeProvider and variant on ThemeChangeOptions. "circle" blooms from the trigger (380ms), "fade" crossfades (180ms), "wipe" sweeps horizontally (340ms, direction follows the click), "curtain" sweeps vertically (360ms), and "none" swaps instantly. All clip-path variants share one reveal CSS rule.',
      },
      {
        type: "added",
        title: "ThemeChangeOptions and event-aware toggleTheme",
        description:
          "setTheme accepts { event, origin, animate } and toggleTheme accepts a React or DOM mouse event directly, so onClick={toggleTheme} gets the reveal origin with no wrapper. ThemeProvider gains disableTransition.",
      },
      {
        type: "changed",
        title: "Interruptible sun/moon icon morph",
        description:
          "ThemeToggle keeps both icons mounted and cross-rotates them with CSS transitions, so a rapid second click reverses the morph mid-flight instead of restarting from a keyframe.",
      },
      {
        type: "fixed",
        title: "Removed split-frame colour desync during theme switches",
        description:
          "Per-element colour transitions are suspended while data-theme-transition is set, so headers, buttons, and borders no longer lag 150ms behind the page luminance change. Rapid clicks cancel stale transitions instead of leaving the attribute behind.",
      },
    ],
  },
  {
    version: "1.1.0",
    date: "28 November 2026",
    changes: [
      {
        type: "added",
        title: 'Native "system" preference with live OS change tracking',
        description:
          'Added ThemePreference ("light" | "dark" | "system"), ResolvedTheme ("light" | "dark"), preference on useTheme(), and a matchMedia change subscription that updates <html> without overwriting "system" in localStorage.',
      },
      {
        type: "added",
        title: "Controlled SSR cookie mode and getThemeBootstrapScript helper",
        description:
          "Added controlled value, onThemeChange, and storageKey={null | false} props to ThemeProvider plus getThemeBootstrapScript() for zero-flash pre-paint SSR bootstrapping.",
      },
      {
        type: "fixed",
        title: "Prevented stale localStorage from overriding SSR theme state",
        description:
          "Controlled value now takes precedence over localStorage, defaultTheme defaults to 'system', and hydration uses useSyncExternalStore snapshots to avoid flashes and mismatches.",
      },
    ],
  },
  {
    version: "1.0.0",
    date: "26 November 2026",
    changes: [
      {
        type: "added",
        title: "Extracted standalone theme-provider module",
        description:
          "Moved ThemeProvider, useTheme, and ThemeToggle out of sidebar.tsx into a dedicated registry item with its own documentation page.",
      },
    ],
  },
] satisfies ReactComponentProps<typeof Changelog>["entries"];
