// Game room logic over websockets. One socket per person, authenticated with
// the same JWT the REST routes use.
import type { IncomingMessage } from "http";
import { WebSocket, WebSocketServer } from "ws";
import { verifyToken } from "../auth/auth";
import { RoomController } from "../utils/roomController";
import { normalise } from "../utils/wordplay";
import {
  canvasValidation,
  chatValidation,
  deductValidation,
  settingsValidation,
  strokeValidation,
} from "../utils/validation";
import {
  CANVAS_BURST,
  CANVAS_REFILL_TOKENS,
  MAX_PLAYERS,
  RATE_BURST,
  RATE_REFILL_MS,
  RATE_REFILL_TOKENS,
} from "../utils/config";
import type { Room } from "../utils/room";

function fail(ws: WebSocket, message: string): void {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify({ type: "error", message }));
}

/** Per-socket token bucket. Over-budget messages are dropped, not answered. */
function makeBucket(burst: number, refill: number) {
  let tokens = burst;
  let last = Date.now();
  return () => {
    const now = Date.now();
    const refills = Math.floor((now - last) / RATE_REFILL_MS);
    if (refills > 0) {
      tokens = Math.min(burst, tokens + refills * refill);
      last = now;
    }
    if (tokens <= 0) return false;
    tokens -= 1;
    return true;
  };
}

/** Canvas frames are already throttled client-side and are cheap to relay. */
const CANVAS_TYPES = new Set(["stroke", "canvas:sync", "canvas:clear", "canvas:undo"]);

export function roomWebsocket(wss: WebSocketServer): void {
  wss.on("connection", (ws: WebSocket, req: IncomingMessage) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const identity = verifyToken(url.searchParams.get("token") ?? undefined);
    const roomid = (url.searchParams.get("room") ?? "").toUpperCase();

    if (!identity) {
      ws.close(4001, "Invalid token");
      return;
    }
    const room = RoomController.rooms.get(roomid);
    if (!room) {
      ws.close(4004, "Room not found");
      return;
    }

    const { username, isAdmin } = identity;
    const seated = room.players.has(username);

    if (!isAdmin && !seated && room.phase !== "lobby") {
      ws.close(4009, "Game already started");
      return;
    }
    if (!isAdmin && !seated && room.isFull) {
      ws.close(4010, `Room is full (${MAX_PLAYERS})`);
      return;
    }

    RoomController.attach(room, username, isAdmin, ws);

    // Two budgets. Chat and commands are cheap and rare; canvas frames arrive
    // 25 times a second by design and must not be starved by the same bucket.
    const allowCommand = makeBucket(RATE_BURST, RATE_REFILL_TOKENS);
    const allowCanvas = makeBucket(CANVAS_BURST, CANVAS_REFILL_TOKENS);

    ws.on("message", (raw) => {
      let data: any;
      try {
        data = JSON.parse(raw.toString());
      } catch {
        return fail(ws, "Malformed message.");
      }
      if (!data || typeof data.type !== "string") return;

      const allowed = CANVAS_TYPES.has(data.type) ? allowCanvas : allowCommand;
      if (!allowed()) return;

      handle(room, ws, username, isAdmin, data);
    });

    ws.on("close", () => {
      RoomController.detach(room, username, isAdmin, ws);
    });

    ws.on("error", () => {
      RoomController.detach(room, username, isAdmin, ws);
    });
  });
}

function handle(
  room: Room,
  ws: WebSocket,
  username: string,
  isAdmin: boolean,
  data: any,
): void {
  switch (data.type) {
    /* ------------------------------------------------------------- queue */

    case "queue:join": {
      if (isAdmin) return fail(ws, "Hosts do not draw.");
      if (!room.settings.openQueue) return fail(ws, "The host closed self queueing.");
      const problem = room.queueJoin(username);
      if (problem) return fail(ws, problem);
      RoomController.pushState(room);
      return;
    }

    case "queue:leave": {
      if (isAdmin) return;
      room.queueLeave(username);
      RoomController.pushState(room);
      return;
    }

    case "queue:add": {
      if (!isAdmin) return fail(ws, "Only the host can add someone.");
      const problem = room.queueJoin(String(data.username ?? ""));
      if (problem) return fail(ws, problem);
      RoomController.pushState(room);
      return;
    }

    case "queue:remove": {
      if (!isAdmin) return fail(ws, "Only the host can remove someone.");
      room.queueLeave(String(data.username ?? ""));
      RoomController.pushState(room);
      return;
    }

    case "queue:move": {
      if (!isAdmin) return fail(ws, "Only the host can reorder the queue.");
      room.queueMove(String(data.username ?? ""), data.delta === -1 ? -1 : 1);
      RoomController.pushState(room);
      return;
    }

    /* ---------------------------------------------------------- settings */

    case "settings": {
      if (!isAdmin) return fail(ws, "Only the host can change the room.");
      if (room.phase === "drawing") return fail(ws, "Not while a round is running.");
      const patch = settingsValidation(data.patch);
      if (!patch.success) return fail(ws, "Those settings are out of range.");
      room.settings = { ...room.settings, ...patch.data };
      RoomController.pushState(room);
      return;
    }

    /* ------------------------------------------------------------ rounds */

    case "round:start": {
      if (!isAdmin) return fail(ws, "Only the host can start a round.");
      const problem = RoomController.startRound(room);
      if (problem) return fail(ws, problem);
      return;
    }

    case "round:end": {
      if (!isAdmin) return fail(ws, "Only the host can end a round.");
      RoomController.endRound(room);
      return;
    }

    case "game:end": {
      if (!isAdmin) return fail(ws, "Only the host can end the game.");
      RoomController.endGame(room);
      return;
    }

    case "game:reset": {
      if (!isAdmin) return fail(ws, "Only the host can start a new game.");
      RoomController.resetGame(room);
      return;
    }

    /* ------------------------------------------------------------ penalties */

    case "score:deduct": {
      if (!isAdmin) return fail(ws, "Only the host can take points off.");
      const parsed = deductValidation(data.payload);
      if (!parsed.success) return fail(ws, "That is not a number of points.");
      const outcome = room.deductPoints(parsed.data.username, parsed.data.amount);
      if (typeof outcome === "string") return fail(ws, outcome);
      RoomController.broadcast(room, {
        type: "score:deducted",
        username: parsed.data.username,
        points: outcome.removed,
      });
      RoomController.pushState(room);
      return;
    }

    /* ------------------------------------------------------------ guesses */

    case "guess": {
      // The client only sends a guess that already passed bcrypt.compare
      // against the broadcast hash. The server is still the authority.
      if (isAdmin) return fail(ws, "Hosts do not guess.");
      if (room.phase !== "drawing" || !room.word) return;
      if (username === room.currentDrawer) return;
      if (normalise(String(data.value ?? "")) !== normalise(room.word)) {
        return fail(ws, "That guess did not check out.");
      }
      const points = room.acceptGuess(username);
      if (points === null) return;

      RoomController.broadcast(room, { type: "correct", username, points });
      RoomController.pushState(room);
      if (room.everyoneSolved()) RoomController.endRound(room);
      return;
    }

    /* --------------------------------------------------------------- chat */

    case "chat": {
      const body = chatValidation(data.body);
      if (!body.success) return;

      if (isAdmin) {
        room.pushChat("chat", username, body.data, "all");
        RoomController.pushState(room);
        return;
      }

      const player = room.players.get(username);
      if (!player) return;

      if (room.phase === "drawing") {
        if (username === room.currentDrawer) {
          return fail(ws, "The drawer cannot talk during the round.");
        }
        if (!player.guessedAt) return fail(ws, "Guess it first.");
      }

      room.pushChat("chat", username, body.data, "winners");
      RoomController.pushState(room);
      return;
    }

    /* ------------------------------------------------------------- canvas */

    case "stroke": {
      if (room.phase !== "drawing" || username !== room.currentDrawer) return;
      const stroke = strokeValidation(data.stroke);
      if (!stroke.success) return;
      room.upsertStroke(stroke.data);
      RoomController.broadcastStroke(room, stroke.data, username);
      return;
    }

    /**
     * The drawer periodically sends the whole canvas. Any stroke frame that was
     * dropped in transit is corrected here, so a watcher can never end up with
     * a permanently different drawing.
     */
    case "canvas:sync": {
      if (room.phase !== "drawing" || username !== room.currentDrawer) return;
      const strokes = canvasValidation(data.strokes);
      if (!strokes.success) return;
      room.strokes = strokes.data;
      RoomController.broadcast(room, { type: "canvas:replay", strokes: room.strokes }, username);
      return;
    }

    case "canvas:clear": {
      if (room.phase !== "drawing" || username !== room.currentDrawer) return;
      room.strokes = [];
      RoomController.broadcast(room, { type: "canvas:clear" }, username);
      return;
    }

    case "canvas:undo": {
      if (room.phase !== "drawing" || username !== room.currentDrawer) return;
      room.strokes.pop();
      RoomController.broadcast(room, { type: "canvas:replay", strokes: room.strokes }, username);
      return;
    }

    default:
      return;
  }
}
