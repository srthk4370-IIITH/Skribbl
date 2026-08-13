import type { Transition, Variants } from "motion/react";

/**
 * Shared motion vocabulary. Every animation in the app pulls from here so the
 * whole product moves with one personality: fast, sharp, slightly mechanical.
 * Nothing here exceeds 300ms except deliberate storytelling reveals.
 */

export const EASE_OUT = [0.23, 1, 0.32, 1] as const;
export const EASE_IN_OUT = [0.77, 0, 0.175, 1] as const;

/** UI feedback: presses, toggles, hover commits. */
export const snap: Transition = { duration: 0.16, ease: EASE_OUT };

/** Panels, popovers, entering surfaces. */
export const enter: Transition = { duration: 0.24, ease: EASE_OUT };

/** Scroll reveals and section storytelling. Longer is allowed here. */
export const reveal: Transition = { duration: 0.6, ease: EASE_OUT };

/** Physical things: queue cards reordering, score chips landing. */
export const springy: Transition = { type: "spring", duration: 0.5, bounce: 0.22 };

/** Interruptible drag/gesture settle. Keeps velocity when retargeted. */
export const settle: Transition = { type: "spring", stiffness: 420, damping: 38, mass: 0.9 };

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 18 },
  shown: { opacity: 1, y: 0 },
};

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  shown: { opacity: 1 },
};

/** Parent orchestrator. Children must live in the same client tree. */
export const stagger = (gap = 0.05, delay = 0): Variants => ({
  hidden: {},
  shown: { transition: { staggerChildren: gap, delayChildren: delay } },
});

export const viewportOnce = { once: true, amount: 0.35 } as const;
