import type { WebSocket } from "ws";

export class Player {
  public readonly username: string;
  public score = 0;
  /** Socket is null while the player is disconnected but still seated. */
  public websocket: WebSocket | null = null;
  public connected = false;
  /** Round-local. Timestamp of the accepted guess, or null. */
  public guessedAt: number | null = null;
  public readonly roomid: string;

  constructor(username: string, roomid: string) {
    this.username = username;
    this.roomid = roomid;
  }

  public increaseScore(points: number): void {
    this.score += points;
  }

  /**
   * Host penalty. Returns how much actually came off, which is less than what
   * was asked for when it would have taken the player below zero.
   *
   * Scores never go negative: the standings bar on the results screen is drawn
   * as a fraction of the top score, so a negative would render inside-out, and
   * "minus forty" is not a thing anybody wants to explain at a party.
   */
  public deductScore(points: number): number {
    const removed = Math.min(this.score, Math.max(0, points));
    this.score -= removed;
    return removed;
  }

  public getScore(): number {
    return this.score;
  }

  public getUsername(): string {
    return this.username;
  }

  public attach(ws: WebSocket): void {
    this.websocket = ws;
    this.connected = true;
  }

  public detach(): void {
    this.websocket = null;
    this.connected = false;
  }
}
