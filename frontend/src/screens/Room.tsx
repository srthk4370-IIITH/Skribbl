import { useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Copy, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { enter, reveal, snap, springy } from "@/lib/motion";
import { Button, Logo, Panel } from "@/components/primitives";
import { DrawCanvas } from "@/components/game/Canvas";
import { GuessFeed } from "@/components/game/GuessFeed";
import { DrawerQueue, HostDeck, PlayerRail, RoundHUD } from "@/components/game/panels";
import { useStore } from "@/lib/store";

/* -------------------------------------------------------------------------- */

function RoomCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(id);
  }, [copied]);

  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(code);
        setCopied(true);
      }}
      className="type-num group flex items-center gap-2 border border-line px-3 py-1.5 text-[13px] tracking-[0.2em] text-ink uppercase transition-colors duration-150 hover:border-ink-dim active:scale-[0.98]"
    >
      {code}
      <AnimatePresence mode="wait" initial={false}>
        {copied ? (
          <motion.span
            key="done"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={snap}
          >
            <Check size={13} strokeWidth={2} className="text-correct" />
          </motion.span>
        ) : (
          <motion.span
            key="copy"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={snap}
          >
            <Copy size={13} strokeWidth={2} className="text-ink-faint" />
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}

function RoomBar() {
  const { room, identity, isHost, status, disconnect } = useStore();
  const navigate = useNavigate();
  if (!room || !identity) return null;

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-line px-3 sm:gap-4 sm:px-4 lg:px-6">
      <div className="flex min-w-0 items-center gap-3 sm:gap-5">
        {/* Below ~380px the code and Leave are what a player needs; the mark
            is the thing that gives way. */}
        <Logo className="text-[15px] max-[380px]:hidden" />
        <RoomCode code={room.code} />
      </div>
      <div className="flex shrink-0 items-center gap-2 sm:gap-4">
        {status !== "open" && (
          <span className="type-label text-signal">
            {status === "connecting" ? "Reconnecting" : "Offline"}
          </span>
        )}
        <span className="type-label hidden text-ink-faint sm:block">
          {isHost ? "Host" : identity.username}
        </span>
        <button
          type="button"
          onClick={() => {
            disconnect();
            navigate("/");
          }}
          className="type-label flex items-center gap-2 border border-line px-3 py-2 text-ink-dim transition-colors duration-150 hover:border-signal hover:text-signal active:scale-[0.98]"
        >
          <LogOut size={13} strokeWidth={2} />
          Leave
        </button>
      </div>
    </header>
  );
}

/* -------------------------------------------------------------------------- */
/* Lobby                                                                       */
/* -------------------------------------------------------------------------- */

function Lobby() {
  const { room, isHost } = useStore();
  const reduce = useReducedMotion();
  if (!room) return null;

  return (
    <div className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-10 lg:px-8 lg:py-16">
      <div className="grid gap-10 lg:grid-cols-[1fr_360px] lg:gap-14">
        <div>
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={reveal}
          >
            <p className="type-label text-signal">
              {isHost ? "You are hosting" : "Waiting on the host"}
            </p>
            <h1 className="type-display mt-5 text-[40px] leading-[1.02] lg:text-[64px]">
              {room.code}
            </h1>
            <p className="mt-5 max-w-[48ch] text-[15px] leading-relaxed text-ink-dim">
              {isHost
                ? "Share the code, order the queue, then start the first round."
                : "Put your name in the draw queue if you want a turn. The host starts the game."}
            </p>
          </motion.div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2">
            <Panel title={`In the room (${room.players.length})`}>
              <div className="max-h-[340px] overflow-y-auto">
                <PlayerRail />
              </div>
            </Panel>
            <Panel title={`Draw queue (${room.drawerQueue.length})`} className="max-h-[460px]">
              <DrawerQueue />
            </Panel>
          </div>

          <Panel title="Room chat" className="mt-6 h-[280px]">
            <GuessFeed />
          </Panel>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          {isHost ? (
            <Panel title="Room controls">
              <HostDeck />
            </Panel>
          ) : (
            <Panel title="How a round runs">
              <ol className="flex flex-col">
                {[
                  "The first name in the queue gets a word.",
                  "Everyone else types guesses against the clock.",
                  "Guessers earn on speed, the drawer earns on how many solved it.",
                ].map((step, i) => (
                  <li
                    key={step}
                    className="flex gap-4 border-b border-line px-4 py-4 last:border-b-0"
                  >
                    <span className="type-num text-[12px] text-signal">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="text-[14px] leading-relaxed text-ink-dim">{step}</span>
                  </li>
                ))}
              </ol>
            </Panel>
          )}
        </aside>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Live round                                                                  */
/* -------------------------------------------------------------------------- */

function Stage() {
  const { room, isHost, isDrawing } = useStore();
  const [tab, setTab] = useState<"guesses" | "room">("guesses");
  if (!room) return null;

  /**
   * The drawer cannot type a guess — their input reads "You are drawing" and
   * is disabled — so the bottom panel is worth far less to them than paper is.
   * They get it at a quarter of the screen instead of a third, and the canvas
   * takes the difference. Guessers keep the taller feed, which is the half of
   * the screen they are actually working in.
   */
  const drawing = isDrawing && room.phase === "drawing";

  return (
    /**
     * Desktop: three columns, everything visible at once. Phones: the canvas
     * takes what is left of the viewport and the tabbed panel takes a fixed
     * slice at the bottom, so the guess box is always under your thumb rather
     * than a scroll away from the drawing you are trying to name.
     */
    <div
      className={cn(
        "grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[260px_1fr_320px] lg:grid-rows-1",
        drawing
          ? "grid-rows-[minmax(0,1fr)_minmax(0,25dvh)]"
          : "grid-rows-[minmax(0,1fr)_minmax(0,34dvh)]",
      )}
    >
      <aside className="hidden min-h-0 flex-col border-r border-line lg:flex">
        <Panel title="Up next" className="min-h-0 flex-1 border-0 border-b">
          <DrawerQueue />
        </Panel>
        <Panel
          title="Scores"
          className="min-h-0 flex-[1.2] border-0"
          bodyClassName="overflow-y-auto"
        >
          <PlayerRail />
        </Panel>
      </aside>

      <section className="flex min-h-0 flex-col">
        <RoundHUD />
        <DrawCanvas
          canDraw={isDrawing && room.phase === "drawing"}
          resetKey={`${room.round}-${room.phase}`}
          className="min-h-0 flex-1"
        />
      </section>

      {/* Phones lose the left rail, so the queue and scores move into a tab
          next to the guess feed rather than disappearing. */}
      <div className="flex min-h-0 flex-col border-t border-line lg:hidden">
        <div className="flex shrink-0 border-b border-line">
          {(["guesses", "room"] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              aria-pressed={tab === key}
              className={cn(
                "type-label h-11 flex-1 transition-colors duration-150",
                tab === key ? "bg-surface-2 text-ink" : "text-ink-faint",
              )}
            >
              {key === "guesses" ? "Guesses" : "Queue and scores"}
            </button>
          ))}
        </div>
        {tab === "guesses" ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <GuessFeed />
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto">
            {isHost && <HostDeck />}
            <DrawerQueue />
            <PlayerRail />
          </div>
        )}
      </div>

      <aside className="hidden min-h-0 flex-col border-line lg:flex lg:border-l">
        {isHost ? (
          <>
            <Panel title="Room controls" className="border-0 border-b">
              <HostDeck />
            </Panel>
            <Panel title="Guess feed" className="min-h-0 flex-1 border-0">
              <GuessFeed />
            </Panel>
          </>
        ) : (
          <Panel title="Guesses" className="min-h-0 flex-1 border-0">
            <GuessFeed />
          </Panel>
        )}
      </aside>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Between rounds                                                              */
/* -------------------------------------------------------------------------- */

function RoundBreak() {
  const { room, isHost, send } = useStore();
  const reduce = useReducedMotion();
  const [dismissed, setDismissed] = useState(false);
  if (!room || dismissed) return null;

  const solved = room.players.filter((p) => p.guessed);

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={enter}
      className="fixed inset-0 z-40 flex items-center justify-center bg-void/92 p-5 backdrop-blur-sm"
    >
      <motion.div
        initial={reduce ? false : { opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ ...enter, delay: 0.05 }}
        className="w-full max-w-[520px] border border-line bg-surface"
      >
        <div className="border-b border-line px-6 py-5">
          <p className="type-label text-ink-faint">
            {room.lastWord ? `Round ${room.round} is done` : "Round voided"}
          </p>
          <p className="type-display mt-3 text-[30px] break-words text-ink">
            {room.lastWord ?? "The drawer dropped"}
          </p>
          {/* The drawer's own result. Without this the one person the round was
              built around is the only one told nothing — and now that an
              unguessed drawing pays zero, they would not know why. */}
          {room.lastWord && room.lastDrawer && (
            <p className="type-num mt-3 text-[13px] text-ink-dim">
              <span className="text-signal">{room.lastDrawer}</span>
              {room.lastDrawerBonus > 0
                ? ` drew it, and takes +${room.lastDrawerBonus}`
                : " drew it. Nobody got there, so it pays nothing."}
            </p>
          )}
        </div>

        <ul className="max-h-[260px] overflow-y-auto">
          {solved.length === 0 && (
            <li className="px-6 py-8 text-center text-[14px] text-ink-dim">
              {room.lastWord ? "Nobody got that one." : "Nothing was scored, and the round does not count."}
            </li>
          )}
          {solved.map((p, i) => (
            <motion.li
              key={p.username}
              initial={reduce ? false : { opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ ...springy, delay: 0.1 + i * 0.05 }}
              className="flex items-center justify-between border-b border-line px-6 py-3 last:border-b-0"
            >
              <span className="type-num text-[13px]">{p.username}</span>
              <span className="type-num text-[13px] text-correct">{p.score}</span>
            </motion.li>
          ))}
        </ul>

        <div className="flex gap-3 border-t border-line px-6 py-5">
          <Button size="lg" variant="ghost" onClick={() => setDismissed(true)}>
            Back to the room
          </Button>
          {isHost && (
            <Button size="lg" className="flex-1" onClick={() => send({ type: "round:start" })}>
              Start round {room.round + 1}
            </Button>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* Final standings                                                             */
/* -------------------------------------------------------------------------- */

function Results() {
  const { room, isHost, send, disconnect } = useStore();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  if (!room) return null;

  const top = room.standings[0]?.score || 1;
  const winners = room.standings.filter((s) => s.rank === 1).map((s) => s.username);

  return (
    <div className="mx-auto w-full max-w-[900px] flex-1 px-5 py-14 lg:py-24">
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={reveal}
      >
        <p className="type-label text-signal">
          {room.round} {room.round === 1 ? "round" : "rounds"} played
        </p>
        <h1 className="type-display mt-5 text-[40px] leading-[1] lg:text-[64px]">
          {winners.length > 1 ? `${winners.join(" and ")} tie` : `${winners[0] ?? "nobody"} wins`}
        </h1>
      </motion.div>

      <ol className="mt-14 flex flex-col">
        {room.standings.map((row, i) => (
          <motion.li
            key={row.username}
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: i * 0.05, ease: [0.23, 1, 0.32, 1] }}
            className="relative flex items-center gap-5 border-b border-line px-1 py-5"
          >
            {/* Bar is scaled, not sized, so it never touches layout. */}
            <motion.span
              aria-hidden
              initial={reduce ? false : { scaleX: 0 }}
              animate={{ scaleX: Math.max(0.02, row.score / top) }}
              transition={{ duration: 0.7, delay: 0.15 + i * 0.05, ease: [0.23, 1, 0.32, 1] }}
              className={cn(
                "absolute inset-y-0 left-0 w-full origin-left",
                row.rank === 1 ? "bg-signal/18" : "bg-surface-2",
              )}
            />
            <span className="type-num relative w-8 text-[13px] text-ink-faint">
              {String(row.rank).padStart(2, "0")}
            </span>
            <span
              className={cn(
                "type-num relative flex-1 truncate text-[17px]",
                row.rank === 1 ? "text-signal" : "text-ink",
              )}
            >
              {row.username}
            </span>
            <span className="type-num relative text-[18px]">{row.score}</span>
          </motion.li>
        ))}
      </ol>

      <div className="mt-12 flex flex-wrap gap-3">
        {isHost && (
          <Button size="lg" onClick={() => send({ type: "game:reset" })}>
            New game, same room
          </Button>
        )}
        <Button
          size="lg"
          variant={isHost ? "ghost" : "primary"}
          onClick={() => {
            disconnect();
            navigate("/");
          }}
        >
          Leave
        </Button>
      </div>

      {!isHost && (
        <p className="type-num mt-6 text-[13px] text-ink-faint">
          Stay put if the host is starting another game. Your seat is held.
        </p>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function Waiting({ message, action }: { message: string; action?: React.ReactNode }) {
  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center gap-6 px-5 text-center">
      <Logo className="text-[16px]" />
      <p className="type-num max-w-[40ch] text-[14px] text-ink-dim">{message}</p>
      {action}
    </main>
  );
}

export default function Room() {
  const { code } = useParams();
  const navigate = useNavigate();
  const { room, identity, status, error, connect } = useStore();

  // Covers a refresh: the token is still in storage, so reopen the socket.
  useEffect(() => {
    if (code && identity && status === "idle") connect(code);
  }, [code, identity, status, connect]);

  if (!identity && status === "idle") {
    // Session restore is asynchronous; give it a beat before bouncing.
    return <SessionGate />;
  }

  if (error) {
    return (
      <Waiting
        message={error}
        action={
          <Button size="lg" onClick={() => navigate("/join")}>
            Try again
          </Button>
        }
      />
    );
  }

  if (!room) return <Waiting message="Connecting to the room." />;

  const live = room.phase !== "lobby" && room.phase !== "gameOver";

  return (
    <main
      className={cn(
        "flex min-h-[100dvh] flex-col",
        // While a round is live the whole board is pinned to the viewport, on
        // every size, so the drawing tools and the guess box never fall below
        // the fold. 100dvh rather than 100vh: the layout has to give way when
        // a phone's on-screen keyboard comes up, not hide behind it.
        live && "h-[100dvh] min-h-0 overflow-hidden",
      )}
    >
      <RoomBar />
      {room.phase === "lobby" && <Lobby />}
      {room.phase === "drawing" && <Stage />}
      {room.phase === "roundEnd" && (
        <>
          <Stage />
          <AnimatePresence>
            <RoundBreak key={room.round} />
          </AnimatePresence>
        </>
      )}
      {room.phase === "gameOver" && <Results />}
    </main>
  );
}

/** Waits one tick for the stored token to be validated before redirecting. */
function SessionGate() {
  const { identity } = useStore();
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setExpired(true), 900);
    return () => window.clearTimeout(id);
  }, []);

  if (identity) return <Waiting message="Restoring your session." />;
  if (expired) return <Navigate to="/join" replace />;
  return <Waiting message="Restoring your session." />;
}
