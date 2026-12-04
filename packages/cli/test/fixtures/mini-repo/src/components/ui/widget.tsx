import { cn } from "cn";
import { widgetLabel } from "./widget-label";

export function Widget({ className }: { className?: string }) {
  return (
    <div
      data-slot="widget"
      aria-label={widgetLabel()}
      className={cn("h-6 w-6 bg-primary", className)}
    />
  );
}
