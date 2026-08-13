/**
 * Display-only mirror of the scoring maths in backend/src/utils/room.ts.
 * Used by the landing page so people can play with the model. The server is the
 * only thing that actually awards points; keep these two in step.
 */

export function guessPoints(order: number, secondsLeft: number, roundSeconds: number): number {
  const speed = Math.max(0, Math.min(1, secondsLeft / roundSeconds));
  const base = 60 + Math.round(speed * 50);
  const crowdTax = Math.min(20, order * 5);
  return Math.max(40, base - crowdTax);
}

/** Nobody solving it scores the drawer nothing. See the server for why. */
export function drawerPoints(correctCount: number, guesserCount: number): number {
  if (guesserCount <= 0) return 0;
  if (correctCount <= 0) return 0;
  return Math.round(45 + (correctCount / guesserCount) * 65);
}
