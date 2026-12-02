# Theme Provider

Lightweight light/dark theme context with localStorage persistence, system preference detection, useTheme hook, and a composable ThemeToggle button decoupled from any navigation shell. Theme swaps run inside a GPU-composited View Transition with five curated variants — circle, fade, wipe, curtain, and none — plus an interruptible sun/moon icon morph.

## Install

```bash
kira-kit add @kira-kit/theme-provider
```

## Dependencies

- @tabler/icons-react
- cn

## Registry dependencies

- @kira-kit/button
- @kira-kit/theme-bootstrap
- @kira-kit/view-transition

## Usage

```tsx
import { ThemeProvider } from "@/components/ui/theme-provider";
<ThemeProvider> text</ThemeProvider>
```

## Accessibility

Built on Base UI primitives: keyboard navigation, focus management, and ARIA wiring
come from the primitive layer. Animations are gated by `useReducedMotion`.
