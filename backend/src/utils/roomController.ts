import type { WebSocket } from "ws";
import { Room } from "./room";
import { CODE_ALPHABET, CODE_LENGTH, DRAWER_GRACE_MS } from "./config";
import { releaseUsername } from "./data";
import type { Stroke } from "./types";

/**
 * Owns every room, every socket attached to a room, and the round clock.
 * All state is in memory: rooms die with the process, which is intended.
 */
export class RoomController {
  public static rooms = new Map<string, Room>();

  /* ----------------------------------------------------------------- rooms */

  public static newCode(): string {
    let code = "";
    do {
      code = Array.from(
        { length: CODE_LENGTH },
        () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)],
      ).join("");
    } while (RoomController.rooms.has(code));
    return code;
  }

  public static createRoom(owner: string): Room {
    const room = new Room(RoomController.newCode(), owner);
    RoomController.rooms.set(room.roomid, room);
    return room;
  }

  public static destroyRoom(roomid: string): void {
    const room = RoomController.rooms.get(roomid);
    if (!room) return;
    if (room.ticker) clearInterval(room.ticker);
    if (room.drawerGrace) clearTimeout(room.drawerGrace);
    // Usernames are held for reconnects while the room lives. Once it is gone,
    // the names go back into circulation.
    for (const username of room.players.keys()) releaseUsername(username);
    RoomController.rooms.delete(roomid);
  }

  /* ---------------------------------------------------------------- sending */

  private static send(ws: WebSocket | null | undefined, payload: unknown): void {
    if (!ws || ws.readyState !== ws.OPEN) return;
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      /* socket died between the check and the write */
    }
  }

  public static toUser(room: Room, username: string, payload: unknown): void {
    RoomController.send(room.players.get(username)?.websocket, payload);
    RoomController.send(room.hosts.get(username), payload);
  }

  public static broadcast(room: Room, payload: unknown, exclude?: string): void {
    for (const player of room.players.values()) {
      if (player.username === exclude) continue;
      RoomController.send(player.websocket, payload);
    }
    for (const [username, ws] of room.hosts) {
      if (username === exclude) continue;
      RoomController.send(ws, payload);
    }
  }

  /** Strokes are droppable. A client that is behind loses frames, not chat. */
  public static broadcastStroke(room: Room, stroke: Stroke, exclude: string): void {
    const payload = JSON.stringify({ type: "stroke", stroke });
    const targets: (WebSocket | undefined)[] = [
      ...[...room.players.values()]
        .filter((p) => p.username !== exclude)
        .map((p) => p.websocket ?? undefined),
      ...[...room.hosts.entries()].filter(([u]) => u !== exclude).map(([, ws]) => ws),
    ];
    for (const ws of targets) {
      if (!ws || ws.readyState !== ws.OPEN) continue;
      if (ws.bufferedAmount > 512 * 1024) continue;
      try {
        ws.send(payload);
      } catch {
        /* ignore */
      }
    }
  }

  /** Every viewer gets their own view, because the word is viewer-specific. */
  public static pushState(room: Room): void {
    for (const player of room.players.values()) {
      RoomController.send(player.websocket, {
        type: "state",
        room: room.stateFor(player.username, false),
      });
    }
    for (const [username, ws] of room.hosts) {
      RoomController.send(ws, { type: "state", room: room.stateFor(username, true) });
    }
  }

  /* ---------------------------------------------------------------- rounds */

  public static startRound(room: Room): string | null {
    const problem = room.startRound();
    if (problem) return problem;

    RoomController.pushState(room);
    RoomController.startTicker(room);
    return null;
  }

  private static startTicker(room: Room): void {
    if (room.ticker) clearInterval(room.ticker);
    room.ticker = setInterval(() => {
      if (room.phase !== "drawing") {
        RoomController.stopTicker(room);
        return;
      }
      room.secondsLeft -= 1;

      const total = room.settings.roundSeconds;
      if (room.secondsLeft === Math.floor(total * 0.5) || room.secondsLeft === Math.floor(total * 0.25)) {
        room.revealHint();
        RoomController.pushState(room);
      }

      if (room.secondsLeft <= 0) {
        RoomController.endRound(room);
        return;
      }
      RoomController.broadcast(room, { type: "tick", secondsLeft: room.secondsLeft });
    }, 1000);
  }

  private static stopTicker(room: Room): void {
    if (room.ticker) clearInterval(room.ticker);
    room.ticker = null;
  }

  public static endGame(room: Room): void {
    RoomController.stopTicker(room);
    room.endGame();
    RoomController.broadcast(room, { type: "canvas:clear" });
    RoomController.pushState(room);
  }

  public static resetGame(room: Room): void {
    RoomController.stopTicker(room);
    room.resetGame();
    RoomController.broadcast(room, { type: "canvas:clear" });
    RoomController.pushState(room);
  }

  public static endRound(room: Room): void {
    if (room.phase !== "drawing") return;
    RoomController.stopTicker(room);
    const { word } = room.endRound();
    RoomController.broadcast(room, { type: "round:end", word });
    RoomController.pushState(room);
  }

  /* ------------------------------------------------------- connect/detach */

  /**
   * A second connection under the same name replaces the first.
   *
   * The one being replaced is closed here, deliberately and with a 4000-range
   * code, which both clients treat as a refusal they must not retry. Leaving it
   * open instead produced the worst bug in the game: the old socket would later
   * fire `close`, and `detach` would tear down the registration belonging to the
   * *new* one. The surviving tab then sat there receiving nothing, looking
   * frozen — and it hit hosts hardest, because they are the ones with two tabs
   * open, and a host who stops receiving state cannot start the next round.
   */
  public static attach(room: Room, username: string, isHost: boolean, ws: WebSocket): void {
    if (isHost) {
      const previous = room.hosts.get(username);
      // Register first, close second. `close()` can emit `close` synchronously,
      // and if it does before the new socket is in the map, `detach` sees the
      // old socket as the current one, passes its own guard, and tears the
      // registration down — with no hosts and no players that destroys the
      // room outright. Measured: reversing these two lines took the room from
      // alive to a 404 the instant a host opened a second tab.
      room.hosts.set(username, ws);
      if (previous && previous !== ws) previous.close(4000, "Opened somewhere else");
    } else {
      const player = room.addPlayer(username);
      const previous = player.websocket;
      player.attach(ws);
      if (previous && previous !== ws) previous.close(4000, "Opened somewhere else");
      // The drawer made it back inside the grace window.
      if (room.drawerGrace && room.currentDrawer === username) {
        clearTimeout(room.drawerGrace);
        room.drawerGrace = null;
        room.pushChat("system", "room", `${username} reconnected. Round resumes.`, "all");
      }
    }

    RoomController.send(ws, {
      type: "state",
      room: room.stateFor(username, isHost),
    });
    if (room.strokes.length > 0) {
      RoomController.send(ws, { type: "canvas:replay", strokes: room.strokes });
    }
    RoomController.pushState(room);
  }

  /**
   * `ws` is the socket that actually closed. A close arriving from a connection
   * that has already been replaced must be ignored entirely, or it evicts the
   * live one — see `attach`.
   */
  public static detach(room: Room, username: string, isHost: boolean, ws: WebSocket): void {
    if (isHost) {
      if (room.hosts.get(username) !== ws) return;
      room.hosts.delete(username);
      if (room.hosts.size === 0 && room.players.size === 0) {
        RoomController.destroyRoom(room.roomid);
        return;
      }
      RoomController.pushState(room);
      return;
    }

    const player = room.players.get(username);
    if (!player) return;
    if (player.websocket !== ws) return;
    player.detach();

    // Seat is kept so the player can come back with their score intact.
    if (room.phase === "lobby") {
      room.queueLeave(username);
    }

    if (room.currentDrawer === username && room.phase === "drawing") {
      room.pushChat(
        "system",
        "room",
        `${username} dropped. Waiting ${DRAWER_GRACE_MS / 1000}s before voiding the round.`,
        "all",
      );
      if (room.drawerGrace) clearTimeout(room.drawerGrace);
      room.drawerGrace = setTimeout(() => {
        room.drawerGrace = null;
        if (room.currentDrawer !== username || room.phase !== "drawing") return;
        RoomController.stopTicker(room);
        room.voidRound(`Round voided: ${username} did not come back.`);
        RoomController.broadcast(room, { type: "round:void" });
        RoomController.pushState(room);
      }, DRAWER_GRACE_MS);
    }

    const anyoneLeft =
      room.hosts.size > 0 || [...room.players.values()].some((p) => p.connected);
    if (!anyoneLeft) {
      RoomController.destroyRoom(room.roomid);
      return;
    }

    RoomController.pushState(room);
  }
}
