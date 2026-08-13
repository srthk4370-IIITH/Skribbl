import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { ArrowRight, Eye, Pen, Timer } from "lucide-react";
import { Button, Logo, Reveal } from "@/components/primitives";
import { DoodleReplay, WordSlots } from "@/components/Doodle";
import { drawerPoints, guessPoints } from "@/lib/scoring";

/* -------------------------------------------------------------------------- */

function Nav() {
  const navigate = useNavigate();
  return (
    <header className="fixed inset-x-0 top-0 z-50 h-16 border-b border-line bg-void/85 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1400px] items-center justify-between px-5 lg:px-10">
        <Link to="/" className="text-[17px]">
          <Logo />
        </Link>
        <nav className="flex items-center gap-3">
          <Link
            to="/join?host=1"
            className="type-label hidden text-ink-dim transition-colors hover:text-ink sm:block"
          >
            Host
          </Link>
          <Button size="sm" className="ml-2" onClick={() => navigate("/join")}>
            Play
          </Button>
        </nav>
      </div>
    </header>
  );
}

/* -------------------------------------------------------------------------- */

function Hero() {
  const navigate = useNavigate();
  const [word, setWord] = useState("lighthouse");
  const reduce = useReducedMotion();

  return (
    <section className="relative flex min-h-[100dvh] items-center overflow-hidden pt-20 pb-12">
      <div aria-hidden className="grid-field pointer-events-none absolute inset-0 opacity-40" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-void to-transparent"
      />

      <div className="relative mx-auto grid w-full max-w-[1400px] items-center gap-12 px-5 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:px-10">
        <div>
          <motion.p
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4 }}
            className="type-label mb-7 text-signal"
          >
            Decore presents
          </motion.p>

          <h1 className="type-display text-[12vw] leading-[0.9] sm:text-[8vw] lg:text-[62px]">
            {["Draw it.", "Name it first."].map((line, i) => (
              <span key={line} className="block overflow-hidden">
                <motion.span
                  className="block"
                  initial={reduce ? false : { y: "110%" }}
                  animate={{ y: 0 }}
                  transition={{ duration: 0.7, delay: 0.08 + i * 0.09, ease: [0.23, 1, 0.32, 1] }}
                >
                  {i === 1 ? (
                    <>
                      Name it <span className="text-signal">first.</span>
                    </>
                  ) : (
                    line
                  )}
                </motion.span>
              </span>
            ))}
          </h1>

          <motion.p
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.34, ease: [0.23, 1, 0.32, 1] }}
            className="mt-6 max-w-[46ch] text-[16px] leading-relaxed text-ink-dim"
          >
            One person draws. Everyone else races to name it. The host runs the clock and the
            queue decides who holds the pen.
          </motion.p>

          <motion.div
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.42, ease: [0.23, 1, 0.32, 1] }}
            className="mt-8 flex flex-wrap items-center gap-3"
          >
            <Button size="lg" onClick={() => navigate("/join")}>
              Play
              <ArrowRight size={15} strokeWidth={2} />
            </Button>
            <Button size="lg" variant="ghost" onClick={() => navigate("/join?host=1")}>
              Host a room
            </Button>
          </motion.div>
        </div>

        {/* The hero asset is the product: a canvas being drawn on, live. */}
        <motion.div
          initial={reduce ? false : { opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.2, ease: [0.23, 1, 0.32, 1] }}
          className="relative"
        >
          <div className="pixel-shadow border border-line bg-surface">
            <div className="flex h-11 items-center justify-between border-b border-line px-4">
              <span className="type-label text-ink-dim">meher is drawing</span>
              <span className="type-num flex items-center gap-2 text-[12px] text-signal">
                <Timer size={13} strokeWidth={2} />
                0:41
              </span>
            </div>
            <div className="scanlines aspect-[16/11] w-full bg-void p-4 text-ink">
              <DoodleReplay onWordChange={setWord} />
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-line px-4 py-4">
              <WordSlots shape={[word.length]} hints={[[0, 0, word[0]!]]} />
              <span className="type-num shrink-0 text-[12px] text-ink-faint">
                {word.length} letters
              </span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */

const QUEUE_STEPS = [
  {
    title: "Put your name down",
    body: "The queue is a list, not a rotation. Add yourself once and only once, whenever you feel like drawing.",
    icon: Pen,
  },
  {
    title: "The host sets the order",
    body: "Hosts can insert someone, bump them up, or drop them. They never draw and never guess.",
    icon: Eye,
  },
  {
    title: "Top of the queue draws",
    body: "When a round starts, the first name comes off the front and gets a word. No word choice, no skipping.",
    icon: Timer,
  },
  {
    title: "Everyone else guesses",
    body: "Type what you think it is. Get it early and you keep more of the clock's points.",
    icon: ArrowRight,
  },
];

/** Vertical scroll drives a horizontal pan. Storytelling: the queue literally
 *  moves left as you read it. Collapses to a stack under reduced motion. */
function QueueSection() {
  const wrap = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const [distance, setDistance] = useState(0);
  const { scrollYProgress } = useScroll({
    target: wrap,
    offset: ["start start", "end end"],
  });
  const x = useTransform(scrollYProgress, [0, 1], [0, -distance]);

  // Pan exactly as far as the track overflows, so the last card lands flush
  // against the right edge instead of scrolling into empty space.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () => setDistance(Math.max(0, el.scrollWidth - window.innerWidth + 40));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  if (reduce) {
    return (
      <section className="mx-auto max-w-[1400px] px-5 py-24 lg:px-10">
        <h2 className="type-display max-w-[16ch] text-[34px] lg:text-[52px]">
          The queue is the whole game
        </h2>
        <div className="mt-12 grid gap-8 md:grid-cols-2">
          {QUEUE_STEPS.map((step) => (
            <div key={step.title} className="border-t border-line pt-5">
              <h3 className="type-display text-[17px]">{step.title}</h3>
              <p className="mt-3 max-w-[42ch] text-[15px] leading-relaxed text-ink-dim">
                {step.body}
              </p>
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section ref={wrap} className="relative h-[320vh]">
      <div className="sticky top-0 flex h-[100dvh] flex-col justify-center overflow-hidden">
        <div className="mx-auto w-full max-w-[1400px] px-5 lg:px-10">
          <h2 className="type-display max-w-[16ch] text-[34px] lg:text-[52px]">
            The queue is the whole game
          </h2>
        </div>
        <motion.div ref={track} style={{ x }} className="mt-14 flex w-max gap-6 pl-5 lg:pl-10">
          {QUEUE_STEPS.map((step, i) => {
            const Icon = step.icon;
            return (
              <article
                key={step.title}
                className="flex h-[300px] w-[78vw] flex-col justify-between border border-line bg-surface p-8 sm:w-[440px]"
              >
                <div className="flex items-start justify-between">
                  <Icon size={22} strokeWidth={2} className="text-signal" />
                  <span className="type-num text-[44px] leading-none text-ink-faint">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </div>
                <div>
                  <h3 className="type-display text-[19px]">{step.title}</h3>
                  <p className="mt-4 max-w-[38ch] text-[15px] leading-relaxed text-ink-dim">
                    {step.body}
                  </p>
                </div>
              </article>
            );
          })}
        </motion.div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */

/** Scoring shown as live arithmetic rather than a copy block. */
function ScoringSection() {
  const [seconds, setSeconds] = useState(52);
  const [solvers, setSolvers] = useState(5);
  const roundSeconds = 80;
  const players = 9;

  const guess = guessPoints(0, seconds, roundSeconds);
  const draw = drawerPoints(solvers, players);

  return (
    <section className="border-t border-line">
      <div className="mx-auto grid max-w-[1400px] gap-14 px-5 py-24 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20 lg:px-10 lg:py-32">
        <Reveal>
          <h2 className="type-display text-[34px] leading-[1.05] lg:text-[52px]">
            Drawing pays
            <br />
            almost the same
          </h2>
          <p className="mt-6 max-w-[44ch] text-[16px] leading-relaxed text-ink-dim">
            Guessers earn on speed. Drawers earn on how many people got there at all. Both land in
            the same band, so nobody plays the queue for points.
          </p>
        </Reveal>

        <Reveal delay={0.08} className="grid gap-8 sm:grid-cols-2">
          <div className="border border-line bg-surface p-7">
            <p className="type-label text-ink-dim">First correct guess</p>
            <p className="type-num mt-6 text-[64px] leading-none text-ink">{guess}</p>
            <label className="type-label mt-8 block text-ink-faint" htmlFor="sec">
              {seconds}s left on the clock
            </label>
            <input
              id="sec"
              type="range"
              min={0}
              max={roundSeconds}
              value={seconds}
              onChange={(e) => setSeconds(Number(e.target.value))}
              className="mt-3 w-full accent-[var(--color-signal)]"
            />
          </div>

          <div className="border border-line bg-signal p-7 text-void">
            <p className="type-label opacity-70">The drawer</p>
            <p className="type-num mt-6 text-[64px] leading-none">{draw}</p>
            <label className="type-label mt-8 block opacity-70" htmlFor="solv">
              {solvers} of {players - 1} guessed it
            </label>
            <input
              id="solv"
              type="range"
              min={0}
              max={players - 1}
              value={solvers}
              onChange={(e) => setSolvers(Number(e.target.value))}
              className="mt-3 w-full accent-[var(--color-void)]"
            />
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */

function HostSection() {
  return (
    <section className="border-t border-line bg-surface">
      <div className="mx-auto max-w-[1400px] px-5 py-24 lg:px-10 lg:py-32">
        <Reveal>
          <p className="type-label text-signal">Host only</p>
          <h2 className="type-display mt-5 max-w-[18ch] text-[34px] leading-[1.05] lg:text-[52px]">
            Someone has to run the room
          </h2>
        </Reveal>

        <div className="mt-14 grid gap-px border border-line bg-line md:grid-cols-3 md:grid-rows-2">
          <Reveal className="bg-void p-8 md:col-span-2 md:row-span-2">
            <div className="scanlines mb-8 flex h-56 items-center justify-center border border-line bg-surface text-ink">
              <div className="h-48 w-48 opacity-80">
                <DoodleReplay />
              </div>
            </div>
            <h3 className="type-display text-[19px]">The host never plays</h3>
            <p className="mt-4 max-w-[46ch] text-[15px] leading-relaxed text-ink-dim">
              No pen, no guesses, no score. They open the room, set the round count and clock,
              order the queue, and call the start of each round.
            </p>
          </Reveal>

          <Reveal delay={0.06} className="bg-void p-8">
            <p className="type-num text-[52px] leading-none text-signal">06</p>
            <h3 className="type-display mt-5 text-[16px]">Rounds, set up front</h3>
            <p className="mt-3 text-[14px] leading-relaxed text-ink-dim">
              Round count and seconds per round are locked before the first word goes out.
            </p>
          </Reveal>

          <Reveal delay={0.12} className="bg-void p-8">
            <div className="mb-5 flex flex-col gap-2">
                  {["meher", "aarav_k", "tanvi_r"].map((name, i) => (
                    <div
                      key={name}
                      className="flex items-center justify-between border border-line px-3 py-2"
                    >
                      <span className="type-num text-[13px] text-ink">{name}</span>
                      <span className="type-num text-[12px] text-ink-faint">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                    </div>
                  ))}
                </div>
            <h3 className="type-display text-[16px]">Reorder on the fly</h3>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */

function Closing() {
  const navigate = useNavigate();
  return (
    <section className="border-t border-line">
      <div className="mx-auto flex max-w-[1400px] flex-col items-start gap-10 px-5 py-28 lg:flex-row lg:items-end lg:justify-between lg:px-10 lg:py-36">
        <h2 className="type-display max-w-[13ch] text-[42px] leading-[0.95] lg:text-[86px]">
          Get a room going
        </h2>
        <div className="flex flex-wrap gap-3">
          <Button size="lg" onClick={() => navigate("/join")}>
            Play
            <ArrowRight size={15} strokeWidth={2} />
          </Button>
          <Button size="lg" variant="ghost" onClick={() => navigate("/join?host=1")}>
            Host a room
          </Button>
        </div>
      </div>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-4 px-5 py-8 sm:flex-row sm:items-center sm:justify-between lg:px-10">
          <Logo className="text-[15px]" />
          <p className="type-label text-ink-faint">Built for Decore</p>
        </div>
      </footer>
    </section>
  );
}

/* -------------------------------------------------------------------------- */

export default function Landing() {
  return (
    <main>
      <Nav />
      <Hero />
      <QueueSection />
      <ScoringSection />
      <HostSection />
      <Closing />
    </main>
  );
}
