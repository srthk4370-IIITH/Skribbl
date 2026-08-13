import bcrypt from "bcryptjs";
import { Player } from "./player";
import { WORD_HASH_COST, MAX_PLAYERS, MIN_PLAYERS } from "./config";
import { normalise, pickWord, wordShape } from "./wordplay";
import type {
  ChatEntry,
  ChatScope,
  Phase,
  PublicState,
  Settings,
  Standing,
  Stroke,
} from "./types";

let chatSeq = 0;

/**
 * Points model.
 *
 * A guesser earns on speed and loses a little to everyone who beat them: 110
 * for an instant solve down to a floor of 40 for a late one at the back of the
 * queue.
 *
 * The drawer earns on how much of the room actually solved it, over the same
 * 45-110 band. Equal ceilings on purpose — over a game everybody draws once
 * per pass of the queue, so if drawing paid less than guessing the queue would
 * be a tax, and if it paid more people would game it.
 */
export function guessPoints(order: number, secondsLeft: number, roundSeconds: number): number {
  const speed = Math.max(0, Math.min(1, secondsLeft / roundSeconds));
  const base = 60 + Math.round(speed * 50);
  const crowdTax = Math.min(20, order * 5);
  return Math.max(40, base - crowdTax);
}

/**
 * Nobody solving it scores the drawer **nothing**. A drawing no one could name
 * did not do the one job it had, and paying 45 for it — which is what the
 * floor of this curve used to do — rewarded exactly the drawings that stall a
 * room. Guessers already get zero in that case; the drawer now shares it.
 */
export function drawerPoints(correctCount: number, guesserCount: number): number {
  if (guesserCount <= 0) return 0;
  if (correctCount <= 0) return 0;
  return Math.round(45 + (correctCount / guesserCount) * 65);
}

export class Room {
  public readonly roomid: string;
  public readonly owner: string;

  public settings: Settings = { roundSeconds: 80, openQueue: true };
  public phase: Phase = "lobby";
  public round = 0;

  public players = new Map<string, Player>();
  /** Host sockets. Hosts never appear in `players` and never score. */
  public hosts = new Map<string, import("ws").WebSocket>();

  public drawerQueue: string[] = [];
  public currentDrawer: string | null = null;

  public word: string | null = null;
  /** The answer from the round that just finished, for the break screen. */
  public lastWord: string | null = null;
  /** Who drew that round, and what it earned them. Both for the break screen. */
  public lastDrawer: string | null = null;
  public lastDrawerBonus = 0;
  public wordHash: string | null = null;
  public hints: [number, number, string][] = [];
  public secondsLeft = 0;

  public chat: ChatEntry[] = [];
  public strokes: Stroke[] = [];
  public usedWords = new Set<string>();

  /** Set while a disconnected drawer is inside their grace window. */
  public drawerGrace: ReturnType<typeof setTimeout> | null = null;
  public ticker: ReturnType<typeof setInterval> | null = null;

  constructor(roomid: string, owner: string) {
    this.roomid = roomid;
    this.owner = owner;
  }

  /* ---------------------------------------------------------------- people */

  public get isFull(): boolean {
    return this.players.size >= MAX_PLAYERS;
  }

  public addPlayer(username: string): Player {
    const existing = this.players.get(username);
    if (existing) return existing;
    const player = new Player(username, this.roomid);
    this.players.set(username, player);
    return player;
  }

  public removePlayer(username: string): void {
    this.players.delete(username);
    this.drawerQueue = this.drawerQueue.filter((n) => n !== username);
  }

  public guessers(): Player[] {
    return [...this.players.values()].filter((p) => p.username !== this.currentDrawer);
  }

  /* ----------------------------------------------------------------- queue */

  public queueJoin(username: string): string | null {
    if (!this.players.has(username)) return "Only players can join the draw queue.";
    if (this.drawerQueue.includes(username)) return "You are already in the queue.";
    if (username === this.currentDrawer) return "You are drawing right now.";
    this.drawerQueue.push(username);
    return null;
  }

  public queueLeave(username: string): void {
    this.drawerQueue = this.drawerQueue.filter((n) => n !== username);
  }

  public queueMove(username: string, delta: number): void {
    const i = this.drawerQueue.indexOf(username);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= this.drawerQueue.length) return;
    const moved = this.drawerQueue[i]!;
    this.drawerQueue[i] = this.drawerQueue[j]!;
    this.drawerQueue[j] = moved;
  }

  /* ------------------------------------------------------------------ chat */

  public pushChat(
    kind: ChatEntry["kind"],
    username: string,
    body: string,
    scope: ChatScope,
  ): ChatEntry {
    const entry: ChatEntry = {
      id: `c${++chatSeq}`,
      kind,
      username,
      body,
      at: Date.now(),
      scope,
    };
    this.chat.push(entry);
    if (this.chat.length > 200) this.chat = this.chat.slice(-200);
    return entry;
  }

  /**
   * Winners-only chat opens to the whole room once the round is not running,
   * and stays open until the next round starts (which clears the log).
   */
  public canSee(entry: ChatEntry, viewer: string, isHost: boolean): boolean {
    if (entry.scope === "all") return true;
    if (isHost) return true;
    if (this.phase !== "drawing") return true;
    const player = this.players.get(viewer);
    return !!player?.guessedAt || viewer === this.currentDrawer;
  }

  /* --------------------------------------------------------------- rounds */

  public startRound(): string | null {
    if (this.phase === "drawing") return "A round is already running.";
    if (this.phase === "gameOver") return "The game is over. Start a new one first.";
    if (this.players.size < MIN_PLAYERS) {
      return `Need ${MIN_PLAYERS} players to start. There ${
        this.players.size === 1 ? "is 1" : `are ${this.players.size}`
      }.`;
    }
    // Shifted only once every other check has passed, or a refused start would
    // quietly eat somebody's turn in the queue.
    const next = this.drawerQueue.shift();
    if (!next) return "Nobody is in the draw queue.";

    const word = pickWord(this.usedWords);
    this.usedWords.add(word);

    this.round += 1;
    this.phase = "drawing";
    this.currentDrawer = next;
    this.word = word;
    this.wordHash = bcrypt.hashSync(normalise(word), WORD_HASH_COST);
    this.hints = [];
    this.secondsLeft = this.settings.roundSeconds;
    this.strokes = [];
    this.chat = [];
    this.lastWord = null;
    this.lastDrawer = null;
    this.lastDrawerBonus = 0;
    for (const player of this.players.values()) player.guessedAt = null;

    this.pushChat("system", "room", `${next} is drawing. Round ${this.round}.`, "all");
    return null;
  }

  /** Accepts a verified guess. Returns points awarded, or null if rejected. */
  public acceptGuess(username: string): number | null {
    if (this.phase !== "drawing") return null;
    if (username === this.currentDrawer) return null;
    const player = this.players.get(username);
    if (!player || player.guessedAt) return null;

    const order = this.guessers().filter((p) => p.guessedAt !== null).length;
    const points = guessPoints(order, this.secondsLeft, this.settings.roundSeconds);
    player.guessedAt = Date.now();
    player.increaseScore(points);
    this.pushChat("correct", username, String(points), "all");
    return points;
  }

  /**
   * Host-only penalty. Somebody shouted the answer across the room, or drew a
   * word in the air, or typed it into the chat for a friend — none of which a
   * server can detect, all of which a host watching the room can. Available in
   * every phase, because the host usually notices a moment after the round it
   * happened in has ended.
   *
   * Announced in the room chat rather than applied quietly: a score that moves
   * on its own with no explanation reads as a bug, and a penalty nobody sees
   * does not deter anybody.
   */
  public deductPoints(username: string, amount: number): { removed: number } | string {
    const player = this.players.get(username);
    if (!player) return "No such player in this room.";
    if (player.score === 0) return `${username} has no points to take.`;
    const removed = player.deductScore(amount);
    this.pushChat(
      "system",
      "room",
      `The host took ${removed} ${removed === 1 ? "point" : "points"} off ${username}.`,
      "all",
    );
    return { removed };
  }

  public everyoneSolved(): boolean {
    const guessers = this.guessers();
    return guessers.length > 0 && guessers.every((p) => p.guessedAt !== null);
  }

  /** Reveals one more letter. Called at the 50% and 25% marks. */
  public revealHint(): void {
    if (!this.word) return;
    const parts = this.word.split(" ");
    const candidates: [number, number, string][] = [];
    parts.forEach((part, w) => {
      [...part].forEach((ch, i) => {
        if (!this.hints.some(([hw, hi]) => hw === w && hi === i)) candidates.push([w, i, ch]);
      });
    });
    if (candidates.length <= 1) return;
    this.hints.push(candidates[Math.floor(Math.random() * candidates.length)]!);
  }

  public endRound(): { word: string | null; drawerBonus: number } {
    const solved = this.guessers().filter((p) => p.guessedAt !== null).length;
    const bonus = drawerPoints(solved, this.guessers().length);
    const drawer = this.currentDrawer ? this.players.get(this.currentDrawer) : null;
    drawer?.increaseScore(bonus);

    const word = this.word;
    this.lastWord = word;
    this.lastDrawer = this.currentDrawer;
    this.lastDrawerBonus = bonus;
    this.pushChat("system", "room", `The word was "${word}".`, "all");
    this.phase = "roundEnd";
    this.word = null;
    this.wordHash = null;
    this.hints = [];
    this.secondsLeft = 0;
    this.currentDrawer = null;
    return { word, drawerBonus: bonus };
  }

  /**
   * The drawer never came back. Nothing is scored and the round number is
   * rolled back, so the room still gets the number of rounds it was promised.
   */
  public voidRound(reason: string): void {
    this.round = Math.max(0, this.round - 1);
    this.phase = "roundEnd";
    this.word = null;
    this.wordHash = null;
    this.hints = [];
    this.secondsLeft = 0;
    this.currentDrawer = null;
    this.strokes = [];
    this.lastWord = null;
    this.lastDrawer = null;
    this.lastDrawerBonus = 0;
    for (const player of this.players.values()) player.guessedAt = null;
    this.pushChat("system", "room", reason, "all");
  }

  /** Host-only. The game runs as long as the host wants it to. */
  public endGame(): void {
    this.phase = "gameOver";
    this.word = null;
    this.wordHash = null;
    this.hints = [];
    this.secondsLeft = 0;
    this.currentDrawer = null;
    this.strokes = [];
    this.pushChat("system", "room", "The host ended the game.", "all");
  }

  /** Back to a fresh lobby with the same people. Scores go to zero. */
  public resetGame(): void {
    this.phase = "lobby";
    this.round = 0;
    this.word = null;
    this.lastWord = null;
    this.lastDrawer = null;
    this.lastDrawerBonus = 0;
    this.wordHash = null;
    this.hints = [];
    this.secondsLeft = 0;
    this.currentDrawer = null;
    this.strokes = [];
    this.chat = [];
    this.usedWords.clear();
    this.drawerQueue = [];
    for (const player of this.players.values()) {
      player.score = 0;
      player.guessedAt = null;
    }
    this.pushChat("system", "room", "New game. Scores are back to zero.", "all");
  }

  /* ---------------------------------------------------------------- canvas */

  /**
   * Strokes carry an id and are replaced rather than appended, so a resend of
   * the same in-progress stroke corrects any frame that went missing.
   */
  public upsertStroke(stroke: Stroke): void {
    const i = this.strokes.findIndex((s) => s.id === stroke.id);
    if (i >= 0) this.strokes[i] = stroke;
    else this.strokes.push(stroke);
    if (this.strokes.length > 600) this.strokes.shift();
  }

  /* ----------------------------------------------------------- standings */

  /** Dense ranking: equal scores share a rank. */
  public standings(): Standing[] {
    const sorted = [...this.players.values()].sort((a, b) => b.score - a.score);
    const out: Standing[] = [];
    let rank = 0;
    let previous: number | null = null;
    sorted.forEach((player) => {
      if (previous === null || player.score !== previous) rank += 1;
      previous = player.score;
      out.push({ rank, username: player.username, score: player.score });
    });
    return out;
  }

  /* --------------------------------------------------------------- state */

  public stateFor(viewer: string, isHost: boolean): PublicState {
    // Only the person holding the pen ever receives the answer. Not the host
    // either: one fewer screen in the room that can be read over a shoulder.
    const seesWord = viewer === this.currentDrawer;
    return {
      code: this.roomid,
      phase: this.phase,
      round: this.round,
      settings: this.settings,
      players: [...this.players.values()].map((p) => ({
        username: p.username,
        score: p.score,
        guessed: p.guessedAt !== null,
        connected: p.connected,
      })),
      drawerQueue: [...this.drawerQueue],
      currentDrawer: this.currentDrawer,
      wordHash: this.wordHash,
      wordShape: this.word ? wordShape(this.word) : [],
      hints: this.hints,
      secondsLeft: this.secondsLeft,
      chat: this.chat.filter((entry) => this.canSee(entry, viewer, isHost)),
      standings: this.standings(),
      word: seesWord ? this.word : null,
      lastWord: this.lastWord,
      lastDrawer: this.lastDrawer,
      lastDrawerBonus: this.lastDrawerBonus,
    };
  }
}
