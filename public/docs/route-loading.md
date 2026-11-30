# Route Loading

Framework-agnostic Vite cold-boot plugin & SSR helpers plus unified RouteLoadingScreen, passive scrim overlay, and status indicator for slow navigations. Pairs kiraBootScreen() / getBootScreenParts() with createRouteLoading, RouteLoadingScreen, RouteLoadingOverlay, and RouteLoadingStatus.

## Install

```bash
kira-kit add @kira-kit/route-loading
```

## Dependencies

- class-variance-authority
- cn

## Registry dependencies

- @kira-kit/vite-boot-screen

## Usage

```tsx
import { RouteLoading } from "@/components/ui/route-loading";
<RouteLoading> text</RouteLoading>
```

## Accessibility

Built on Base UI primitives: keyboard navigation, focus management, and ARIA wiring
come from the primitive layer. Animations are gated by `useReducedMotion`.
