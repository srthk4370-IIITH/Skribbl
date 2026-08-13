export type Phase = "lobby" | "drawing" | "roundEnd" | "gameOver";

export type ChatScope = "all" | "winners";

export type ChatEntry = {
  id: string;
  kind: "system" | "correct" | "chat";
  username: string;
  body: string;
  at: number;
  scope: ChatScope;
};

export type Point = { x: number; y: number };

export type Stroke = {
  /** Stable per stroke, so a resend replaces rather than duplicates. */
  id: string;
  points: Point[];
  colour: string;
  width: number;
  erase: boolean;
};

export type Settings = {
  roundSeconds: number;
  openQueue: boolean;
};

export type Standing = {
  rank: number;
  username: string;
  score: number;
};

/** What a given viewer is allowed to see. The word is the only secret. */
export type PublicState = {
  code: string;
  phase: Phase;
  round: number;
  settings: Settings;
  players: { username: string; score: number; guessed: boolean; connected: boolean }[];
  drawerQueue: string[];
  currentDrawer: string | null;
  wordHash: string | null;
  wordShape: number[];
  /** Letters the server has revealed so far: [wordIndex, letterIndex, char]. */
  hints: [number, number, string][];
  secondsLeft: number;
  chat: ChatEntry[];
  standings: Standing[];
  /** Present only for the drawer. Nobody else, host included. */
  word: string | null;
  /** The answer to the round that just ended. Null while a round runs. */
  lastWord: string | null;
  /** Who drew that round, and what it paid them. Both for the break screen. */
  lastDrawer: string | null;
  lastDrawerBonus: number;
};
