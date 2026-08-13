import { WORDS } from "./words";

/**
 * Everything the game does *with* the word list. The list itself lives in
 * `words.ts` and is nothing but data, so it can be edited without reading any
 * of this.
 */

/** Words are compared in this shape: lowercase, single-spaced, trimmed. */
export function normalise(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Picks a word the room has not used yet. Falls back to reuse if exhausted. */
export function pickWord(used: Set<string>): string {
  const pool = WORDS.filter((w) => !used.has(w));
  const source = pool.length > 0 ? pool : WORDS;
  return source[Math.floor(Math.random() * source.length)]!;
}

/** Shape of the word for the guessers' letter slots: one length per word. */
export function wordShape(word: string): number[] {
  return normalise(word)
    .split(" ")
    .map((part) => part.length);
}
