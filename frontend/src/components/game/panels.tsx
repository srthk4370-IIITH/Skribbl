import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronDown, ChevronUp, Crown, Minus, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { enter, snap, springy } from "@/lib/motion";
import { Ticker } from "@/components/primitives";
import { WordSlots } from "@/components/Doodle";
import { useStore } from "@/lib/store";

/**
 * Mirrors MIN_PLAYERS in backend/src/utils/config.ts. The server refuses a
 * start below this either way; this only decides what the host is told before
 * they press the button.
 */
const MIN_PLAYERS = 3;

/* -------------------------------------------------------------------------- */
/* Scores                                                                      */
/* -------------------------------------------------------------------------- */

export function PlayerRail() {
  const { room, identity } = useStore();
  const reduce = useReducedMotion();
  if (!room) return null;

  const byName = new Map(room.players.map((p) => [p.username, p]));

  return (
    <ul className="flex flex-col">
      {room.standings.map((row) => {
        const player = byName.get(row.username);
        const isMe = row.username === identity?.username;
        const isDrawer = row.username === room.currentDrawer;
        return (
          <motion.li
            key={row.username}
            layout={!reduce}
            transition={springy}
            className={cn(
              "flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0",
              isMe && "bg-surface-2",
              player && !player.connected && "opacity-45",
            )}
          >
            <span className="type-num w-6 shrink-0 text-[12px] text-ink-faint">
              {String(row.rank).padStart(2, "0")}
            </span>
            <span
              className={cn(
                "type-num min-w-0 flex-1 truncate text-[13px]",
                isDrawer ? "text-signal" : "text-ink",
              )}
            >
              {row.username}
            </span>
            {player && !player.connected && (
              <span className="type-label shrink-0 text-[9px] text-ink-faint">away</span>
            )}
            {isDrawer && <Crown size={13} strokeWidth={2} className="shrink-0 text-signal" />}
            {player?.guessed && !isDrawer && (
              <motion.span
                initial={reduce ? false : { scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={snap}
                className="h-1.5 w-1.5 shrink-0 bg-correct"
                aria-label="Guessed this round"
              />
            )}
            {/* Plain text, not a Ticker: this row is inside a `layout`
                animation, and Motion's scale correction warps a child that
                clips its own overflow. The reorder is the animation. */}
            <span className="type-num w-12 shrink-0 text-right text-[13px]">{row.score}</span>
          </motion.li>
        );
      })}
    </ul>
  );
}

/* -------------------------------------------------------------------------- */
/* Drawer queue                                                                */
/* -------------------------------------------------------------------------- */

export function DrawerQueue() {
  const { room, identity, isHost, send } = useStore();
  const reduce = useReducedMotion();
  if (!room || !identity) return null;

  const queued = room.drawerQueue.includes(identity.username);
  const canSelfQueue = !isHost && room.settings.openQueue;
  const myPlace = room.drawerQueue.indexOf(identity.username);

  return (
    <div className="flex min-h-0 flex-col">
      <ul className="min-h-0 flex-1 overflow-y-auto">
        <AnimatePresence initial={false}>
          {room.drawerQueue.map((name, i) => (
            <motion.li
              key={name}
              layout={!reduce}
              initial={reduce ? false : { opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 12 }}
              transition={springy}
              className={cn(
                "flex items-center gap-3 border-b border-line px-4 py-3",
                i === 0 && "bg-surface-2",
                name === identity.username && "border-l-2 border-l-signal",
              )}
            >
              <span
                className={cn(
                  "type-num w-6 shrink-0 text-[12px]",
                  i === 0 ? "text-signal" : "text-ink-faint",
                )}
              >
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="type-num min-w-0 flex-1 truncate text-[13px]">{name}</span>

              {isHost && (
                <span className="flex items-center gap-1">
                  <QueueAction
                    label={`Move ${name} up`}
                    disabled={i === 0}
                    onClick={() => send({ type: "queue:move", username: name, delta: -1 })}
                  >
                    <ChevronUp size={13} strokeWidth={2} />
                  </QueueAction>
                  <QueueAction
                    label={`Move ${name} down`}
                    disabled={i === room.drawerQueue.length - 1}
                    onClick={() => send({ type: "queue:move", username: name, delta: 1 })}
                  >
                    <ChevronDown size={13} strokeWidth={2} />
                  </QueueAction>
                  <QueueAction
                    label={`Remove ${name} from the queue`}
                    onClick={() => send({ type: "queue:remove", username: name })}
                  >
                    <X size={13} strokeWidth={2} />
                  </QueueAction>
                </span>
              )}
            </motion.li>
          ))}
        </AnimatePresence>

        {room.drawerQueue.length === 0 && (
          <li className="px-4 py-10 text-center">
            <p className="type-num text-[13px] text-ink-dim">Nobody is queued.</p>
            <p className="mt-2 text-[13px] text-ink-faint">
              Rounds cannot start until someone puts their name down.
            </p>
          </li>
        )}
      </ul>

      {isHost && <HostQueueAdd />}

      {canSelfQueue && (
        <div className="flex flex-col gap-2 border-t border-line p-3">
          {queued && (
            <p className="type-num text-center text-[12px] text-ink-dim">
              {myPlace === 0 ? "You draw next." : `You are ${myPlace + 1} in line.`}
            </p>
          )}
          <button
            type="button"
            onClick={() => send({ type: queued ? "queue:leave" : "queue:join" })}
            className={cn(
              "type-label flex h-11 w-full items-center justify-center gap-2 border transition-colors duration-150 active:scale-[0.98]",
              queued
                ? "border-line text-ink-dim hover:border-signal hover:text-signal"
                : "border-signal bg-signal text-void hover:border-ink hover:bg-ink",
            )}
          >
            {queued ? <Minus size={13} strokeWidth={2} /> : <Plus size={13} strokeWidth={2} />}
            {queued ? "Leave queue" : "Put me in the queue"}
          </button>
        </div>
      )}
    </div>
  );
}

/** Hosts can seat someone who is not queueing for themselves. */
function HostQueueAdd() {
  const { room, send } = useStore();
  if (!room) return null;
  const options = room.players
    .map((p) => p.username)
    .filter((name) => !room.drawerQueue.includes(name) && name !== room.currentDrawer);

  if (options.length === 0) return null;

  return (
    <div className="border-t border-line p-3">
      <label className="type-label mb-2 block text-ink-faint" htmlFor="queue-add">
        Add a player
      </label>
      <select
        id="queue-add"
        value=""
        onChange={(e) => {
          if (e.target.value) send({ type: "queue:add", username: e.target.value });
        }}
        className="type-num h-10 w-full border border-line bg-void px-2 text-[16px] text-ink focus:border-ink focus:outline-none sm:text-[13px]"
      >
        <option value="">Pick someone</option>
        {options.map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
      </select>
    </div>
  );
}

function QueueAction({
  children,
  label,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-6 w-6 items-center justify-center border border-line text-ink-dim transition-colors duration-150 hover:border-ink hover:text-ink active:scale-[0.92] disabled:opacity-25"
    >
      {children}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* Round heads-up display                                                      */
/* -------------------------------------------------------------------------- */

function formatClock(seconds: number) {
  const safe = Math.max(0, seconds);
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

export function RoundHUD() {
  const { room, isDrawing, me } = useStore();
  const reduce = useReducedMotion();
  if (!room) return null;

  const total = room.settings.roundSeconds;
  const left = room.secondsLeft;
  const progress = total > 0 ? Math.max(0, left / total) : 0;
  const urgent = left <= 10 && left > 0;

  return (
    <div className="shrink-0 border-b border-line bg-surface">
      {/* Every row this wraps to on a phone is a row taken off the canvas, so
          the gaps and padding come down before anything else does. */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-3 py-2.5 sm:gap-x-8 sm:gap-y-3 sm:px-5 sm:py-4">
        <div className="flex flex-col gap-1">
          <span className="type-label text-ink-faint">Round</span>
          <span className="type-num text-[15px]">{room.round || "-"}</span>
        </div>

        <div className="flex min-w-0 flex-col gap-1">
          <span className="type-label text-ink-faint">Drawing</span>
          <span className="type-num truncate text-[15px] text-signal">
            {room.currentDrawer ?? "nobody"}
          </span>
        </div>

        {/* On a phone this is pushed to its own full-width row, so the slots
            get the whole screen and the meta above them stays on one line.
            Left to wrap on its own it produced three ragged rows and ate the
            canvas. From sm up it goes back to being the middle column. */}
        <div className="order-last w-full min-w-0 sm:order-none sm:min-w-[200px] sm:flex-1">
          {room.phase !== "drawing" && room.lastWord ? (
            <div className="flex flex-col gap-1.5">
              <span className="type-label text-ink-faint">The word was</span>
              <span className="type-display text-[20px] text-ink">{room.lastWord}</span>
            </div>
          ) : room.word && isDrawing ? (
            <div className="flex flex-col gap-1.5">
              <span className="type-label text-ink-faint">Your word</span>
              <span className="type-display text-[20px] text-ink">{room.word}</span>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              <span className={cn("type-label", me?.guessed ? "text-correct" : "text-ink-faint")}>
                {me?.guessed
                  ? "You got it"
                  : room.wordShape.length > 1
                    ? `${room.wordShape.length} words`
                    : "The word"}
              </span>
              <WordSlots shape={room.wordShape} hints={room.hints} />
            </div>
          )}
        </div>

        <div className="ml-auto flex shrink-0 flex-col items-end gap-1">
          <span className="type-label text-ink-faint">Time</span>
          {/* The clock changes every second. Animating it would make the one
              number people stare at feel laggy, so it just updates. */}
          <span
            className={cn(
              "type-num text-[20px] leading-none tabular-nums sm:text-[24px]",
              urgent ? "text-signal" : "text-ink",
            )}
          >
            {formatClock(left)}
          </span>
        </div>
      </div>

      {/* scaleX rather than width: transform only, stays off the layout path. */}
      <div className="h-[3px] w-full bg-line/50">
        <motion.div
          className={cn("h-full origin-left", urgent ? "bg-signal" : "bg-ink")}
          style={{ transform: `scaleX(${progress})` }}
          transition={reduce ? { duration: 0 } : { duration: 1, ease: "linear" }}
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Host controls                                                               */
/* -------------------------------------------------------------------------- */

export function HostDeck() {
  const { room, send } = useStore();
  const [confirmEnd, setConfirmEnd] = useState(false);
  if (!room) return null;

  const running = room.phase === "drawing";
  const finished = room.phase === "gameOver";
  const short = MIN_PLAYERS - room.players.length;
  const canStart = room.drawerQueue.length > 0 && short <= 0 && !finished;

  return (
    <div className="flex flex-col gap-4 p-4">
      <Stepper
        label="Seconds per round"
        value={room.settings.roundSeconds}
        min={30}
        max={180}
        step={10}
        disabled={running}
        onChange={(roundSeconds) => send({ type: "settings", patch: { roundSeconds } })}
      />

      <label className="flex items-center justify-between gap-4 border border-line px-4 py-3">
        <span className="type-label text-ink-dim">Players may self queue</span>
        <button
          type="button"
          role="switch"
          aria-checked={room.settings.openQueue}
          onClick={() => send({ type: "settings", patch: { openQueue: !room.settings.openQueue } })}
          className={cn(
            "relative h-6 w-11 border transition-colors duration-150",
            room.settings.openQueue ? "border-signal bg-signal/25" : "border-line bg-void",
          )}
        >
          <motion.span
            layout
            transition={snap}
            className={cn(
              "absolute top-1/2 block h-4 w-4 -translate-y-1/2",
              room.settings.openQueue ? "right-1 bg-signal" : "left-1 bg-ink-faint",
            )}
          />
        </button>
      </label>

      <AnimatePresence mode="wait" initial={false}>
        {finished ? (
          <motion.button
            key="new"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={enter}
            type="button"
            onClick={() => send({ type: "game:reset" })}
            className="type-label h-12 border border-signal bg-signal text-void transition-colors duration-150 hover:border-ink hover:bg-ink active:scale-[0.98]"
          >
            New game
          </motion.button>
        ) : running ? (
          <motion.button
            key="endround"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={enter}
            type="button"
            onClick={() => send({ type: "round:end" })}
            className="type-label h-12 border border-signal bg-signal text-void transition-colors duration-150 hover:border-ink hover:bg-ink active:scale-[0.98]"
          >
            End round now
          </motion.button>
        ) : (
          <motion.button
            key="start"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={enter}
            type="button"
            disabled={!canStart}
            onClick={() => send({ type: "round:start" })}
            className="type-label h-12 border border-signal bg-signal text-void transition-colors duration-150 hover:border-ink hover:bg-ink active:scale-[0.98] disabled:pointer-events-none disabled:opacity-35"
          >
            {room.round === 0 ? "Start game" : "Start next round"}
          </motion.button>
        )}
      </AnimatePresence>

      {/* Only explain the disabled start button, not the other two states, and
          name the reason that is actually blocking rather than both. */}
      {!canStart && !finished && !running && (
        <p className="type-num text-[12px] text-ink-faint">
          {short > 0
            ? `${MIN_PLAYERS} players needed to start. ${short} more to go.`
            : "Add at least one name to the queue first."}
        </p>
      )}

      <PenaltyBox />

      {/* Ending the game shows everyone the standings and cannot be undone,
          so it asks once rather than sitting one click away from the primary. */}
      {!finished && room.round > 0 && (
        <div className="mt-2 border-t border-line pt-4">
          <AnimatePresence mode="wait" initial={false}>
            {confirmEnd ? (
              <motion.div
                key="confirm"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={enter}
                className="flex flex-col gap-2"
              >
                <p className="type-num text-[12px] text-ink-dim">
                  End the game and show the final standings?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmEnd(false)}
                    className="type-label h-10 flex-1 border border-line text-ink-dim transition-colors duration-150 hover:border-ink hover:text-ink active:scale-[0.98]"
                  >
                    Keep playing
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      send({ type: "game:end" });
                      setConfirmEnd(false);
                    }}
                    className="type-label h-10 flex-1 border border-signal bg-signal text-void transition-colors duration-150 hover:border-ink hover:bg-ink active:scale-[0.98]"
                  >
                    End game
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.button
                key="ask"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={enter}
                type="button"
                onClick={() => setConfirmEnd(true)}
                className="type-label h-10 w-full border border-line text-ink-dim transition-colors duration-150 hover:border-signal hover:text-signal active:scale-[0.98]"
              >
                End game
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}

/**
 * Host penalty.
 *
 * The server cannot see somebody shouting the answer across the room, mouthing
 * it at a friend, or drawing it in the air. The host can. This is the only
 * thing in the game that moves a score by hand, so it states the exact
 * consequence on the button and announces itself in the room chat — a score
 * that changes silently reads as a bug.
 *
 * Scores never go below zero, so asking for more than somebody has simply
 * empties them.
 */
function PenaltyBox() {
  const { room, send } = useStore();
  const [who, setWho] = useState("");
  const [amount, setAmount] = useState(25);
  if (!room) return null;

  const scored = room.standings.filter((s) => s.score > 0);
  const target = scored.find((s) => s.username === who);
  // The list changes as people score, so a stale selection is possible.
  const valid = !!target && amount >= 1;
  const willTake = target ? Math.min(target.score, amount) : 0;

  if (scored.length === 0) {
    return (
      <div className="border-t border-line pt-4">
        <p className="type-label text-ink-faint">Nobody has points to take yet</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 border-t border-line pt-4">
      <label className="type-label text-ink-dim" htmlFor="penalty-who">
        Take points off
      </label>
      <div className="flex gap-2">
        <select
          id="penalty-who"
          value={who}
          onChange={(e) => setWho(e.target.value)}
          className="type-num h-10 min-w-0 flex-1 border border-line bg-void px-2 text-[16px] text-ink focus:border-ink focus:outline-none sm:text-[13px]"
        >
          <option value="">Pick someone</option>
          {scored.map((s) => (
            <option key={s.username} value={s.username}>
              {s.username} ({s.score})
            </option>
          ))}
        </select>
        <input
          type="number"
          min={1}
          max={10000}
          value={amount}
          aria-label="Points to take off"
          onChange={(e) => setAmount(Math.max(1, Math.floor(Number(e.target.value) || 0)))}
          className="type-num h-10 w-20 shrink-0 border border-line bg-void px-2 text-[16px] text-ink focus:border-ink focus:outline-none sm:text-[13px]"
        />
      </div>
      <button
        type="button"
        disabled={!valid}
        onClick={() => {
          send({ type: "score:deduct", payload: { username: who, amount } });
          setWho("");
        }}
        className="type-label h-10 border border-line text-ink-dim transition-colors duration-150 hover:border-signal hover:text-signal active:scale-[0.98] disabled:pointer-events-none disabled:opacity-35"
      >
        {valid ? `Take ${willTake} off ${target!.username}` : "Take points off"}
      </button>
    </div>
  );
}

function Stepper({
  label,
  value,
  min,
  max,
  step = 1,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  onChange: (n: number) => void;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-4 border border-line px-4 py-3",
        disabled && "opacity-40",
      )}
    >
      <span className="type-label text-ink-dim">{label}</span>
      <span className="flex items-center gap-3">
        <QueueAction
          label={`Decrease ${label}`}
          disabled={disabled || value <= min}
          onClick={() => onChange(Math.max(min, value - step))}
        >
          <Minus size={13} strokeWidth={2} />
        </QueueAction>
        <Ticker value={value} className="w-8 text-center text-[15px]" />
        <QueueAction
          label={`Increase ${label}`}
          disabled={disabled || value >= max}
          onClick={() => onChange(Math.min(max, value + step))}
        >
          <Plus size={13} strokeWidth={2} />
        </QueueAction>
      </span>
    </div>
  );
}
