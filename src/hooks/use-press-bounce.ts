"use client";

import * as React from "react";
import gsap from "gsap";

import { useReducedMotion } from "@/hooks/use-reduced-motion";

/**
 * Press micro-interaction: <150ms, transform only, reduced-motion gated,
 * interruptible (§5 — `overwrite: "auto"` cancels any in-flight tween).
 */
export function usePressBounce(
  ref: React.RefObject<HTMLElement | null>,
  enabled: boolean,
): () => void {
  const reducedMotion = useReducedMotion();
  const activeElementRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(
    () => () => {
      if (activeElementRef.current) {
        gsap.killTweensOf(activeElementRef.current);
        activeElementRef.current = null;
      }
    },
    [],
  );

  return React.useCallback(() => {
    const element = ref.current;

    if (!enabled || reducedMotion || !element) return;

    activeElementRef.current = element;
    gsap.fromTo(
      element,
      { scale: 1 },
      {
        scale: 0.95,
        duration: 0.075,
        ease: "power2.out",
        yoyo: true,
        repeat: 1,
        overwrite: "auto",
        clearProps: "transform",
      },
    );
  }, [enabled, reducedMotion, ref]);
}
