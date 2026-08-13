/** Mirrors backend/src/utils/types.ts. The server is the only writer. */

export type Identity = { username: string; isAdmin: boolean };

export type Phase = "lobby" | "drawing" | "roundEnd" | "gameOver";

export type ChatEntry = {
  id: string;
  kind: "system" | "correct" | "chat";
  username: string;
  body: string;
  at: number;
  scope: "all" | "winners";
};

export type PlayerView = {
  username: string;
  score: number;
  guessed: boolean;
  connected: boolean;
};

export type Settings = {
  roundSeconds: number;
  openQueue: boolean;
};

export type Standing = { rank: number; username: string; score: number };

export type Stroke = {
  /** Stable per stroke, so a resend replaces rather than duplicates. */
  id: string;
  points: { x: number; y: number }[];
  colour: string;
  width: number;
  erase: boolean;
};

export type RoomState = {
  code: string;
  phase: Phase;
  round: number;
  settings: Settings;
  players: PlayerView[];
  drawerQueue: string[];
  currentDrawer: string | null;
  /** bcrypt hash of the current word. Guessers check against this locally. */
  wordHash: string | null;
  /** One length per word, so "design system" is [6, 6]. */
  wordShape: number[];
  hints: [number, number, string][];
  secondsLeft: number;
  chat: ChatEntry[];
  standings: Standing[];
  /** Only ever populated for the drawer. Nobody else, host included. */
  word: string | null;
  /** The answer to the round that just ended. Null while a round runs. */
  lastWord: string | null;
  /** Who drew that round, and what it paid them. Both for the break screen. */
  lastDrawer: string | null;
  lastDrawerBonus: number;
};

/** A guess the client rendered locally because it never left the browser. */
export type LocalGuess = {
  id: string;
  body: string;
  at: number;
};
