import * as React from "react";

interface UseAnnounceOptions {
  /** Default politeness level */
  defaultPoliteness?: "polite" | "assertive";
  /** Debounce rapid announcements (ms) */
  debounceMs?: number;
}

interface AnnounceOptions {
  /** Politeness level for this announcement */
  politeness?: "polite" | "assertive";
}

function createAnnouncementRegion(politeness: "polite" | "assertive") {
  const region = document.createElement("div");
  region.setAttribute("role", politeness === "polite" ? "status" : "alert");
  region.setAttribute("aria-live", politeness);
  region.setAttribute("aria-atomic", "true");
  region.className = "sr-only";
  region.style.cssText = `
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  `;
  document.body.appendChild(region);

  return region;
}

type Politeness = "polite" | "assertive";

interface ChannelTimers {
  timeout: ReturnType<typeof setTimeout> | null;
  raf: number | null;
}

function cancelChannel(timers: ChannelTimers) {
  if (timers.timeout !== null) {
    clearTimeout(timers.timeout);
    timers.timeout = null;
  }

  if (timers.raf !== null) {
    cancelAnimationFrame(timers.raf);
    timers.raf = null;
  }
}

export function useAnnounce(options: UseAnnounceOptions = {}) {
  const { defaultPoliteness = "polite", debounceMs = 100 } = options;

  const politeRef = React.useRef<HTMLDivElement | null>(null);
  const assertiveRef = React.useRef<HTMLDivElement | null>(null);

  const timersRef = React.useRef<Record<Politeness, ChannelTimers>>({
    polite: { timeout: null, raf: null },
    assertive: { timeout: null, raf: null },
  });

  React.useEffect(() => {
    const politeRegion = createAnnouncementRegion("polite");
    const assertiveRegion = createAnnouncementRegion("assertive");
    const timers = timersRef.current;
    politeRef.current = politeRegion;
    assertiveRef.current = assertiveRegion;

    return () => {
      politeRegion.remove();
      assertiveRegion.remove();
      politeRef.current = null;
      assertiveRef.current = null;
      cancelChannel(timers.polite);
      cancelChannel(timers.assertive);
    };
  }, []);

  const announce = React.useCallback(
    (message: string, announceOptions?: AnnounceOptions) => {
      const politeness = announceOptions?.politeness ?? defaultPoliteness;

      const region =
        politeness === "assertive" ? assertiveRef.current : politeRef.current;

      if (!region) return;

      const channel = timersRef.current[politeness];
      cancelChannel(channel);
      const delay = Math.max(0, Number.isFinite(debounceMs) ? debounceMs : 0);

      channel.timeout = setTimeout(() => {
        channel.timeout = null;
        region.textContent = "";
        channel.raf = requestAnimationFrame(() => {
          channel.raf = null;

          if (region.isConnected) region.textContent = message;
        });
      }, delay);
    },
    [defaultPoliteness, debounceMs],
  );

  const announcePolite = React.useCallback(
    (message: string) => announce(message, { politeness: "polite" }),
    [announce],
  );

  const announceAssertive = React.useCallback(
    (message: string) => announce(message, { politeness: "assertive" }),
    [announce],
  );

  const clear = React.useCallback(() => {
    cancelChannel(timersRef.current.polite);
    cancelChannel(timersRef.current.assertive);

    if (politeRef.current) politeRef.current.textContent = "";

    if (assertiveRef.current) assertiveRef.current.textContent = "";
  }, []);

  return {
    announce,
    announcePolite,
    announceAssertive,
    clear,
  };
}

export type { UseAnnounceOptions, AnnounceOptions };
