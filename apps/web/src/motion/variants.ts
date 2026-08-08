import type { Variants } from "framer-motion";

const DURATION = 0.45;
const DURATION_SHORT = 0.35;
const EASE: "easeOut" = "easeOut";
const Y = 16;

/** Fade + slight lift; collapses to static when reduced motion is preferred. */
export function fadeUpVariants(reduced: boolean): Variants {
  if (reduced) {
    return { hidden: { opacity: 1, y: 0 }, visible: { opacity: 1, y: 0 } };
  }
  return {
    hidden: { opacity: 0, y: Y },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: DURATION, ease: EASE }
    }
  };
}

/** Parent for staggered children. */
export function staggerContainer(reduced: boolean): Variants {
  if (reduced) {
    return { hidden: {}, visible: { transition: { staggerChildren: 0 } } };
  }
  return {
    hidden: {},
    visible: {
      transition: { staggerChildren: 0.08, delayChildren: 0.06 }
    }
  };
}

/** Child under staggerContainer; same motion as fade-up. */
export function staggerItem(reduced: boolean): Variants {
  return fadeUpVariants(reduced);
}

/** Scroll-reveal sections (whileInView). */
export function inViewSectionVariants(reduced: boolean): Variants {
  return fadeUpVariants(reduced);
}

export const inViewViewport = { once: true, amount: 0.2 } as const;

/** Full-page shell fade (auth/register). */
export function mainPageVariants(reduced: boolean): Variants {
  if (reduced) {
    return { hidden: { opacity: 1 }, visible: { opacity: 1 } };
  }
  return {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { duration: DURATION_SHORT, ease: EASE }
    }
  };
}

/** Form card: subtle scale + slide from right on desktop. */
export function authCardVariants(reduced: boolean): Variants {
  if (reduced) {
    return { hidden: { opacity: 1, scale: 1, x: 0 }, visible: { opacity: 1, scale: 1, x: 0 } };
  }
  return {
    hidden: { opacity: 0, scale: 0.98, x: 12 },
    visible: {
      opacity: 1,
      scale: 1,
      x: 0,
      transition: { duration: DURATION, ease: EASE, delay: 0.05 }
    }
  };
}
