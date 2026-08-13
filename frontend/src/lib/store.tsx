import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import bcrypt from "bcryptjs";
import * as api from "./api";
import type { Identity, PlayerView, RoomState, Stroke } from "./types";

/** Same normalisation the server uses before hashing. */
export function normalise(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export type ConnectionStatus = "idle" | "connecting" | "open" | "closed";

/** Canvas traffic bypasses React state: it would re-render the tree per frame. */
export type CanvasEvent =
  | { type: "stroke"; stroke: Stroke }
  | { type: "replay"; strokes: Stroke[] }
  | { type: "clear" };

export type Outbound =
  | { type: "queue:join" }
  | { type: "queue:leave" }
  | { type: "queue:add"; username: string }
  | { type: "queue:remove"; username: string }
  | { type: "queue:move"; username: string; delta: -1 | 1 }
  | { type: "settings"; patch: Partial<RoomState["settings"]> }
  | { type: "round:start" }
  | { type: "round:end" }
  | { type: "game:end" }
  | { type: "game:reset" }
  | { type: "score:deduct"; payload: { username: string; amount: number } }
  | { type: "guess"; value: string }
  | { type: "chat"; body: string }
  | { type: "stroke"; stroke: Stroke }
  | { type: "canvas:sync"; strokes: Stroke[] }
  | { type: "canvas:clear" }
  | { type: "canvas:undo" };

type Store = {
  identity: Identity | null;
  room: RoomState | null;
  status: ConnectionStatus;
  error: string | null;
  /** Transient server complaint, e.g. "Guess it first." */
  notice: string | null;
  me: PlayerView | null;
  isDrawing: boolean;
  isHost: boolean;
  setIdentity: (identity: Identity | null) => void;
  connect: (code: string) => void;
  disconnect: () => void;
  send: (message: Outbound) => void;
  subscribeCanvas: (fn: (event: CanvasEvent) => void) => () => void;
  clearNotice: () => void;
};

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [identity, setIdentityState] = useState<Identity | null>(null);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const socket = useRef<WebSocket | null>(null);
  const canvasSubs = useRef(new Set<(event: CanvasEvent) => void>());
  const wanted = useRef<string | null>(null);
  const retry = useRef<ReturnType<typeof setTimeout> | null>(null);

  // A stored token means a refresh comes back as the same person, with score.
  useEffect(() => {
    api.restoreSession().then((found) => {
      if (found) setIdentityState(found);
    });
  }, []);

  const emitCanvas = useCallback((event: CanvasEvent) => {
    for (const fn of canvasSubs.current) fn(event);
  }, []);

  const open = useCallback(
    (code: string) => {
      if (socket.current && socket.current.readyState <= WebSocket.OPEN) return;
      setStatus("connecting");
      const ws = new WebSocket(api.socketUrl(code));
      socket.current = ws;

      ws.onopen = () => {
        setStatus("open");
        setError(null);
      };

      ws.onmessage = (event) => {
        let data: any;
        try {
          data = JSON.parse(event.data);
        } catch {
          return;
        }
        switch (data.type) {
          case "state":
            setRoom(data.room as RoomState);
            return;
          case "tick":
            setRoom((prev) => (prev ? { ...prev, secondsLeft: data.secondsLeft } : prev));
            return;
          case "stroke":
            emitCanvas({ type: "stroke", stroke: data.stroke });
            return;
          case "canvas:replay":
            emitCanvas({ type: "replay", strokes: data.strokes });
            return;
          case "canvas:clear":
          case "round:end":
          case "round:void":
            emitCanvas({ type: "clear" });
            return;
          case "error":
            setNotice(String(data.message));
            return;
          default:
            return;
        }
      };

      ws.onclose = (event) => {
        socket.current = null;
        setStatus("closed");
        // 4000-range codes are refusals from our own handler. Do not retry them.
        if (event.code >= 4000 && event.code < 5000) {
          setError(event.reason || "The room refused the connection.");
          wanted.current = null;
          return;
        }
        if (wanted.current) {
          retry.current = setTimeout(() => open(wanted.current!), 1200);
        }
      };
    },
    [emitCanvas],
  );

  const connect = useCallback(
    (code: string) => {
      wanted.current = code;
      api.store.setRoom(code);
      open(code);
    },
    [open],
  );

  const disconnect = useCallback(() => {
    wanted.current = null;
    if (retry.current) clearTimeout(retry.current);
    retry.current = null;
    socket.current?.close(1000, "left");
    socket.current = null;
    setRoom(null);
    setStatus("idle");
    api.store.clearRoom();
  }, []);

  useEffect(
    () => () => {
      if (retry.current) clearTimeout(retry.current);
      socket.current?.close();
    },
    [],
  );

  const send = useCallback((message: Outbound) => {
    const ws = socket.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify(message));
  }, []);

  const subscribeCanvas = useCallback((fn: (event: CanvasEvent) => void) => {
    canvasSubs.current.add(fn);
    return () => {
      canvasSubs.current.delete(fn);
    };
  }, []);

  const setIdentity = useCallback((next: Identity | null) => {
    setIdentityState(next);
    if (!next) api.store.clearToken();
  }, []);

  const clearNotice = useCallback(() => setNotice(null), []);

  const me = useMemo(
    () => room?.players.find((p) => p.username === identity?.username) ?? null,
    [room, identity],
  );

  const value = useMemo<Store>(
    () => ({
      identity,
      room,
      status,
      error,
      notice,
      me,
      isHost: !!identity?.isAdmin,
      isDrawing: !!identity && room?.currentDrawer === identity.username,
      setIdentity,
      connect,
      disconnect,
      send,
      subscribeCanvas,
      clearNotice,
    }),
    [
      identity,
      room,
      status,
      error,
      notice,
      me,
      setIdentity,
      connect,
      disconnect,
      send,
      subscribeCanvas,
      clearNotice,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useStore must be used inside <StoreProvider>");
  return ctx;
}

export type GuessResult = "correct" | "wrong" | "idle";

/**
 * Guesses are checked in the browser against the broadcast bcrypt hash, so a
 * wrong guess costs the server nothing. Only a match is sent, and the server
 * still verifies it before scoring.
 */
export function useGuessCheck() {
  const { room, send } = useStore();
  return useCallback(
    async (raw: string): Promise<GuessResult> => {
      const guess = normalise(raw);
      if (!guess || !room?.wordHash) return "idle";
      const match = await bcrypt.compare(guess, room.wordHash);
      if (!match) return "wrong";
      send({ type: "guess", value: guess });
      return "correct";
    },
    [room?.wordHash, send],
  );
}
