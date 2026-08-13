import { useEffect, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CornerDownLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { springy } from "@/lib/motion";
import { useGuessCheck, useStore } from "@/lib/store";
import type { ChatEntry, LocalGuess } from "@/lib/types";

type Row =
  | { kind: "entry"; at: number; id: string; entry: ChatEntry }
  | { kind: "local"; at: number; id: string; body: string };

const STYLES: Record<string, string> = {
  correct: "border-correct/40 bg-correct/10 text-correct",
  system: "border-transparent text-ink-faint",
  chat: "border-line/60 text-ink",
  local: "border-transparent text-ink-faint",
};

/**
 * One box, three jobs. Before you solve it, it takes guesses and nothing you
 * type leaves the browser unless it is right. Once you solve it, it becomes the
 * chat between everyone who solved it. Between rounds that chat is open to all.
 */
export function GuessFeed() {
  const { room, identity, isHost, isDrawing, me, send, notice, clearNotice } = useStore();
  const check = useGuessCheck();
  const reduce = useReducedMotion();

  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);
  const [local, setLocal] = useState<LocalGuess[]>([]);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const round = room?.round ?? 0;
  const guessing = room?.phase === "drawing";

  // Local guesses belong to one round only.
  useEffect(() => setLocal([]), [round, room?.phase]);

  // A round starting is the cue to type. Saves everyone a click, every round.
  useEffect(() => {
    if (guessing) inputRef.current?.focus();
  }, [guessing, round]);

  const mode: "guess" | "chat" | "locked" = isHost
    ? "chat"
    : guessing
      ? isDrawing
        ? "locked"
        : me?.guessed
          ? "chat"
          : "guess"
      : "chat";

  const placeholder =
    mode === "locked"
      ? "You are drawing"
      : mode === "guess"
        ? "Type your guess"
        : guessing
          ? "Talk to everyone who solved it"
          : "Say something";

  const rows: Row[] = [
    ...(room?.chat ?? []).map<Row>((entry) => ({
      kind: "entry",
      at: entry.at,
      id: entry.id,
      entry,
    })),
    ...local.map<Row>((g) => ({ kind: "local", at: g.at, id: g.id, body: g.body })),
  ].sort((a, b) => a.at - b.at);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [rows.length]);

  // Server complaints are transient; they clear themselves.
  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(clearNotice, 2600);
    return () => window.clearTimeout(id);
  }, [notice, clearNotice]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const raw = value.trim();
    if (!raw || busy || mode === "locked") return;

    if (mode === "chat") {
      send({ type: "chat", body: raw });
      setValue("");
      return;
    }

    setBusy(true);
    const result = await check(raw);
    setBusy(false);
    setValue("");
    if (result === "wrong") {
      setLocal((prev) => [
        ...prev.slice(-40),
        { id: `l${Date.now()}${Math.random()}`, body: raw, at: Date.now() },
      ]);
      setShake((n) => n + 1);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={listRef} className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-3">
        <AnimatePresence initial={false}>
          {rows.map((row) => (
            <motion.div
              key={row.id}
              layout={!reduce}
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={springy}
              className={cn(
                "flex items-baseline gap-2 border px-3 py-2 text-[13px]",
                row.kind === "local" ? STYLES.local : STYLES[row.entry.kind],
              )}
            >
              {row.kind === "local" ? (
                <>
                  <span className="type-num shrink-0 text-[12px] opacity-60">you</span>
                  <span className="break-words line-through opacity-70">{row.body}</span>
                </>
              ) : row.entry.kind === "system" ? (
                <span className="type-num text-[12px]">{row.entry.body}</span>
              ) : row.entry.kind === "correct" ? (
                <>
                  <span className="type-num shrink-0 text-[12px] opacity-70">
                    {row.entry.username}
                  </span>
                  <span className="type-num">got it +{row.entry.body}</span>
                </>
              ) : (
                <>
                  <span className="type-num shrink-0 text-[12px] text-ink-dim">
                    {row.entry.username}
                  </span>
                  <span className="break-words">{row.entry.body}</span>
                </>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {notice && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="type-num overflow-hidden border-t border-signal/40 bg-signal/10 px-3 py-2 text-[12px] text-signal"
          >
            {notice}
          </motion.p>
        )}
      </AnimatePresence>

      <form onSubmit={submit} className="border-t border-line p-3">
        <motion.div
          key={shake}
          animate={reduce || shake === 0 ? {} : { x: [0, -5, 5, -3, 0] }}
          transition={{ duration: 0.22 }}
          className="relative"
        >
          <input
            ref={inputRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            disabled={mode === "locked" || !identity}
            autoComplete="off"
            spellCheck={false}
            maxLength={140}
            aria-label={mode === "guess" ? "Your guess" : "Message"}
            placeholder={placeholder}
            className={cn(
              // 16px on phones and no smaller: iOS zooms the whole page in
              // when a focused field is under that, and this is the field
              // people tap every few seconds mid-round.
              "h-12 w-full border border-line bg-void pr-11 pl-3 text-[16px] text-ink sm:text-[14px]",
              "transition-colors duration-150 focus:border-ink focus:outline-none",
              "disabled:cursor-not-allowed disabled:text-ink-faint",
            )}
          />
          <button
            type="submit"
            aria-label="Send"
            disabled={mode === "locked" || !value.trim() || busy}
            className="absolute top-1/2 right-2 -translate-y-1/2 p-1.5 text-ink-faint transition-colors hover:text-ink disabled:opacity-30"
          >
            <CornerDownLeft size={15} strokeWidth={2} />
          </button>
        </motion.div>
      </form>
    </div>
  );
}
