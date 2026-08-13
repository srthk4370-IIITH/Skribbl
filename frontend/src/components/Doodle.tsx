import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * The product is a drawing game, so the hero visual is an actual drawing being
 * made. Each doodle is stroke data replayed in order with `pathLength`, at the
 * pace a person would draw it. This is the one place in the app where a long
 * animation is correct: it is explanatory, not decorative.
 */

type Doodle = { word: string; strokes: string[] };

const DOODLES: Doodle[] = [
  {
    word: "lighthouse",
    strokes: [
      "M56 182 L144 182",
      "M70 182 L83 82 L117 82 L130 182",
      "M85 82 L85 60 L115 60 L115 82",
      "M77 60 L100 40 L123 60",
      "M74 148 L126 148",
      "M79 114 L121 114",
      "M117 66 L168 48",
      "M119 74 L172 74",
      "M117 82 L168 100",
    ],
  },
  {
    word: "cassette",
    strokes: [
      "M40 68 L160 68 L160 142 L40 142 Z",
      "M62 84 L138 84 L138 114 L62 114 Z",
      "M78 91 a8 8 0 1 0 0.1 0",
      "M122 91 a8 8 0 1 0 0.1 0",
      "M78 99 L122 99",
      "M68 128 L68 135",
      "M132 128 L132 135",
      "M52 76 L52 134",
    ],
  },
  {
    word: "octopus",
    strokes: [
      "M68 100 C68 58 132 58 132 100",
      "M68 100 L68 116",
      "M132 100 L132 116",
      "M68 116 C60 134 76 140 66 158",
      "M84 120 C78 140 92 146 84 164",
      "M100 122 C96 142 108 150 100 166",
      "M116 120 C122 140 108 146 116 164",
      "M132 116 C140 134 124 140 134 158",
      "M86 92 a5 5 0 1 0 0.1 0",
      "M114 92 a5 5 0 1 0 0.1 0",
    ],
  },
];

export function DoodleReplay({
  className,
  onWordChange,
}: {
  className?: string;
  onWordChange?: (word: string) => void;
}) {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const doodle = DOODLES[index]!;

  useEffect(() => {
    onWordChange?.(doodle.word);
  }, [doodle.word, onWordChange]);

  useEffect(() => {
    if (reduce) return;
    const cycle = 1200 + doodle.strokes.length * 520 + 2600;
    const id = window.setTimeout(() => setIndex((i) => (i + 1) % DOODLES.length), cycle);
    return () => window.clearTimeout(id);
  }, [index, reduce, doodle.strokes.length]);

  return (
    <svg
      viewBox="0 0 200 200"
      role="img"
      aria-label={`Someone drawing a ${doodle.word}`}
      className={cn("h-full w-full", className)}
    >
      {doodle.strokes.map((d, i) => (
        <motion.path
          key={`${index}-${i}`}
          d={d}
          fill="none"
          stroke="currentColor"
          strokeWidth={3.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={reduce ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{
            // Opacity flips on at the exact moment the stroke starts, otherwise
            // a zero-length round cap renders as a stray dot while it waits.
            pathLength: { duration: 0.46, delay: reduce ? 0 : 0.4 + i * 0.5, ease: [0.23, 1, 0.32, 1] },
            opacity: { duration: 0.001, delay: reduce ? 0 : 0.4 + i * 0.5 },
          }}
        />
      ))}
    </svg>
  );
}

/**
 * Letter slots. Guessers only ever receive the shape of the answer (one length
 * per word) plus whatever letters the server has chosen to reveal, so the
 * answer itself never reaches their client.
 */
export function WordSlots({
  shape,
  hints = [],
}: {
  shape: number[];
  hints?: [number, number, string][];
}) {
  const total = shape.reduce((sum, n) => sum + n, 0);
  return (
    <div
      className="flex flex-wrap items-center gap-x-4 gap-y-2"
      aria-label={`${shape.length > 1 ? `${shape.length} words, ` : ""}${total} letters`}
    >
      {shape.map((length, w) => (
        // A ten-letter word is 300px of slots and cannot fit a phone on one
        // line, so a single word is allowed to wrap. The wider gap between
        // words still reads as the word break.
        <span key={w} className="flex flex-wrap gap-1.5">
          {Array.from({ length }, (_, i) => {
            const hint = hints.find(([hw, hi]) => hw === w && hi === i);
            return (
              <span
                key={i}
                className="type-display flex h-7 w-5 items-center justify-center border-b-2 border-line-bright text-[13px] text-ink sm:h-8 sm:w-6 sm:text-[14px]"
              >
                {hint ? hint[2] : ""}
              </span>
            );
          })}
        </span>
      ))}
    </div>
  );
}
