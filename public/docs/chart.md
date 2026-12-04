# Chart

Responsive Apache ECharts covering Cartesian, pie, financial, and matrix plots with interactive legends, linked time viewports, exact data tables, annotations, and bounded dense-data rendering.

## Install

```bash
kira-kit add @kira-kit/chart
```

## Dependencies

- @tabler/icons-react
- class-variance-authority
- cn
- echarts

## Registry dependencies

- @kira-kit/button
- @kira-kit/skeleton
- @kira-kit/use-reduced-motion

## Usage

```tsx
import { Chart } from "@/components/ui/chart";
<Chart> text</Chart>
```

## Accessibility

Built on Base UI primitives: keyboard navigation, focus management, and ARIA wiring
come from the primitive layer. Animations are gated by `useReducedMotion`.
