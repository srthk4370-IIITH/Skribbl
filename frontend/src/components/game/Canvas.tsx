import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Eraser, Pen, Trash2, Undo2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { enter, snap } from "@/lib/motion";
import { useStore } from "@/lib/store";
import type { Stroke } from "@/lib/types";

// Ink first: the paper is cream, so the default pen has to be the dark one.
const PALETTE = [
  "#131311",
  "#ff4d2e",
  "#9be564",
  "#5bc0eb",
  "#f6c744",
  "#c77dff",
  "#8f8f7c",
  "#e8e8c6",
];

const WIDTHS = [3, 7, 14, 26];

/**
 * Every client draws into the same logical box, letterboxed inside whatever
 * space it has. Without this the drawer and a watcher have different aspect
 * ratios and the same normalised point lands somewhere else on each screen.
 *
 * This is shared by every client, so it cannot be made responsive — a phone
 * and a laptop must agree on it or their drawings do not line up. Which means
 * picking the one shape that suits the screen the game is actually played on,
 * and that is a phone held upright.
 *
 * Measured on a 390x844 phone: the space left for the canvas there is 390x377,
 * near enough square. The old 16:10 frame drew into 390x244 of it and threw
 * away a third of the height; 4:3 still wasted 84px. Square wastes 13px, and
 * is about a quarter more paper than 4:3.
 *
 * A laptop loses some width in exchange, which it has in abundance, and gets a
 * sheet of paper rather than a letterbox.
 */
const FRAME_ASPECT = 1;

/** Outbound cadence for the stroke being drawn right now. */
const STROKE_MS = 40;
/** Whole-canvas resync, so a dropped frame can never persist. */
const SYNC_MS = 1500;
/** Long strokes are committed and continued, to stay inside the server's cap. */
const MAX_POINTS = 480;

function frameOf(width: number, height: number) {
  const w = Math.min(width, height * FRAME_ASPECT);
  const h = w / FRAME_ASPECT;
  return { x: (width - w) / 2, y: (height - h) / 2, w, h };
}

let strokeSeq = 0;
const newStrokeId = () => `${Date.now().toString(36)}${(strokeSeq++).toString(36)}`;

/**
 * The drawing surface. Strokes live in refs, so a pointermove never re-renders
 * React. The drawer resends the whole in-progress stroke on every flush and the
 * whole canvas every 1.5s; the receiver replaces by id, so nothing can drift.
 */
export function DrawCanvas({
  canDraw,
  className,
  resetKey,
}: {
  canDraw: boolean;
  className?: string;
  /** Changing this wipes the surface. Pass the round. */
  resetKey?: string | number;
}) {
  const { send, subscribeCanvas } = useStore();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const active = useRef<Stroke | null>(null);
  const strokeTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const [colour, setColour] = useState(PALETTE[0]!);
  const [width, setWidth] = useState(WIDTHS[1]!);
  const [erasing, setErasing] = useState(false);
  const [strokeCount, setStrokeCount] = useState(0);

  const paint = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const cw = canvas.width / dpr;
    const ch = canvas.height / dpr;
    const f = frameOf(cw, ch);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);

    // Outside the shared frame is not paper, so nobody wonders why their
    // strokes stop at an invisible edge.
    ctx.fillStyle = "#d9d7b6";
    ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = "#e8e8c6";
    ctx.fillRect(f.x, f.y, f.w, f.h);

    ctx.save();
    ctx.beginPath();
    ctx.rect(f.x, f.y, f.w, f.h);
    ctx.clip();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const scale = f.w / 1000; // brush widths are authored against a 1000px frame

    for (const stroke of [...strokes.current, ...(active.current ? [active.current] : [])]) {
      if (stroke.points.length === 0) continue;
      ctx.globalCompositeOperation = stroke.erase ? "destination-out" : "source-over";
      ctx.strokeStyle = stroke.colour;
      ctx.lineWidth = Math.max(1, stroke.width * scale);
      ctx.beginPath();
      const [first, ...rest] = stroke.points;
      ctx.moveTo(f.x + first!.x * f.w, f.y + first!.y * f.h);
      if (rest.length === 0) ctx.lineTo(f.x + first!.x * f.w + 0.1, f.y + first!.y * f.h);
      for (const point of rest) ctx.lineTo(f.x + point.x * f.w, f.y + point.y * f.h);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.restore();
  }, []);

  // Size the backing store to the element and DPR, then repaint.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let frame = 0;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const w = Math.round(rect.width * dpr);
      const h = Math.round(rect.height * dpr);
      if (w === canvas.width && h === canvas.height) return;
      canvas.width = w;
      canvas.height = h;
      paint();
    };
    resize();
    // Deferring to the next frame keeps the observer from re-entering itself,
    // which is what produces the "undelivered notifications" loop warning.
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(resize);
    });
    observer.observe(canvas);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [paint]);

  // Inbound: upsert by id, so a resend corrects rather than duplicates.
  useEffect(
    () =>
      subscribeCanvas((event) => {
        if (event.type === "stroke") {
          const i = strokes.current.findIndex((s) => s.id === event.stroke.id);
          if (i >= 0) strokes.current[i] = event.stroke;
          else strokes.current.push(event.stroke);
        }
        if (event.type === "replay") strokes.current = event.strokes;
        if (event.type === "clear") {
          strokes.current = [];
          active.current = null;
        }
        setStrokeCount(strokes.current.length);
        paint();
      }),
    [subscribeCanvas, paint],
  );

  // A new round starts on blank paper.
  useEffect(() => {
    strokes.current = [];
    active.current = null;
    setStrokeCount(0);
    paint();
  }, [resetKey, paint]);

  /** Resends the whole canvas so a dropped frame cannot persist. */
  useEffect(() => {
    if (!canDraw) return;
    const id = setInterval(() => {
      const all = [...strokes.current, ...(active.current ? [active.current] : [])];
      send({ type: "canvas:sync", strokes: all });
    }, SYNC_MS);
    return () => clearInterval(id);
  }, [canDraw, send]);

  /** The in-progress stroke, whole, every 40ms. Cheap and self-correcting. */
  const pushActive = useCallback(() => {
    if (active.current) send({ type: "stroke", stroke: active.current });
  }, [send]);

  function pointFrom(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const f = frameOf(rect.width, rect.height);
    const x = (e.clientX - rect.left - f.x) / f.w;
    const y = (e.clientY - rect.top - f.y) / f.h;
    return {
      x: Math.round(Math.min(1, Math.max(0, x)) * 1000) / 1000,
      y: Math.round(Math.min(1, Math.max(0, y)) * 1000) / 1000,
    };
  }

  function commitActive() {
    const stroke = active.current;
    active.current = null;
    if (!stroke) return;
    strokes.current.push(stroke);
    setStrokeCount(strokes.current.length);
    send({ type: "stroke", stroke });
  }

  function down(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!canDraw || active.current) return; // ignore extra pointers mid-stroke
    e.currentTarget.setPointerCapture(e.pointerId);
    active.current = { id: newStrokeId(), points: [pointFrom(e)], colour, width, erase: erasing };
    if (strokeTimer.current) clearInterval(strokeTimer.current);
    strokeTimer.current = setInterval(pushActive, STROKE_MS);
    paint();
  }

  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    const stroke = active.current;
    if (!stroke) return;
    stroke.points.push(pointFrom(e));
    // Break very long strokes so no single payload outgrows the server's cap.
    if (stroke.points.length >= MAX_POINTS) {
      const last = stroke.points[stroke.points.length - 1]!;
      commitActive();
      active.current = { id: newStrokeId(), points: [last], colour, width, erase: erasing };
    }
    paint();
  }

  function up() {
    if (strokeTimer.current) clearInterval(strokeTimer.current);
    strokeTimer.current = null;
    commitActive();
    paint();
  }

  useEffect(
    () => () => {
      if (strokeTimer.current) clearInterval(strokeTimer.current);
    },
    [],
  );

  function undo() {
    strokes.current.pop();
    setStrokeCount(strokes.current.length);
    paint();
    send({ type: "canvas:undo" });
    send({ type: "canvas:sync", strokes: strokes.current });
  }

  function clear() {
    strokes.current = [];
    setStrokeCount(0);
    paint();
    send({ type: "canvas:clear" });
  }

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div className="relative min-h-0 flex-1 bg-[#d9d7b6]">
        <canvas
          ref={canvasRef}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          className={cn(
            "h-full w-full touch-none",
            canDraw ? (erasing ? "cursor-cell" : "cursor-crosshair") : "cursor-default",
          )}
        />
        <AnimatePresence>
          {!canDraw && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={enter}
              className="type-label pointer-events-none absolute bottom-4 left-4 bg-void/80 px-3 py-2 text-ink-dim"
            >
              Watching
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence initial={false}>
        {canDraw && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={enter}
            className="overflow-hidden border-t border-line bg-surface"
          >
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:gap-x-6 sm:gap-y-3 sm:px-4 sm:py-3">
              <div className="flex items-center gap-1.5">
                {PALETTE.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    aria-label={`Colour ${swatch}`}
                    aria-pressed={!erasing && colour === swatch}
                    onClick={() => {
                      setColour(swatch);
                      setErasing(false);
                    }}
                    style={{ background: swatch }}
                    className={cn(
                      "h-7 w-7 border transition-transform duration-150 active:scale-[0.9]",
                      !erasing && colour === swatch
                        ? "border-ink ring-1 ring-ink ring-offset-2 ring-offset-surface"
                        : "border-line",
                    )}
                  />
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                {WIDTHS.map((size) => (
                  <button
                    key={size}
                    type="button"
                    aria-label={`Brush ${size}`}
                    aria-pressed={width === size}
                    onClick={() => setWidth(size)}
                    className={cn(
                      "flex h-7 w-7 items-center justify-center border transition-colors duration-150 active:scale-[0.9]",
                      width === size ? "border-ink bg-surface-2" : "border-line",
                    )}
                  >
                    <span
                      className="block rounded-full bg-ink"
                      style={{ width: size / 2 + 3, height: size / 2 + 3 }}
                    />
                  </button>
                ))}
              </div>

              <div className="ml-auto flex items-center gap-2">
                <ToolButton
                  label={erasing ? "Switch to pen" : "Switch to eraser"}
                  onClick={() => setErasing((v) => !v)}
                  pressed={erasing}
                >
                  {erasing ? <Pen size={15} strokeWidth={2} /> : <Eraser size={15} strokeWidth={2} />}
                </ToolButton>
                <ToolButton label="Undo last stroke" onClick={undo} disabled={strokeCount === 0}>
                  <Undo2 size={15} strokeWidth={2} />
                </ToolButton>
                <ToolButton label="Clear canvas" onClick={clear} disabled={strokeCount === 0}>
                  <Trash2 size={15} strokeWidth={2} />
                </ToolButton>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ToolButton({
  children,
  label,
  onClick,
  disabled,
  pressed,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  pressed?: boolean;
}) {
  return (
    <motion.button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      disabled={disabled}
      whileTap={{ scale: 0.94 }}
      transition={snap}
      className={cn(
        "flex h-9 w-9 items-center justify-center border transition-colors duration-150",
        pressed ? "border-signal bg-signal text-void" : "border-line text-ink hover:border-ink-dim",
        disabled && "pointer-events-none opacity-30",
      )}
    >
      {children}
    </motion.button>
  );
}
