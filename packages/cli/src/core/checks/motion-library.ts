import { getImports, type Check, type Finding } from "./types";

const FORBIDDEN_MOTION = /^(framer-motion|motion\/react)(\/|$)/;

/** Check 14: Motion library — flag Framer Motion imports (use tw-animate-css or GSAP). */
export const motionLibrary: Check = (file) => {
  const { external } = getImports(file);
  const findings: Finding[] = [];

  for (const entry of external) {
    if (FORBIDDEN_MOTION.test(entry.specifier)) {
      findings.push({
        checkId: "motion-library",
        severity: "error",
        file: file.name,
        line: entry.line,
        message: `imports "${entry.specifier}" — use tw-animate-css or GSAP, not Framer Motion.`,
      });
    }
  }

  return findings;
};
