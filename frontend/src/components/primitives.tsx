import { motion, useReducedMotion } from "motion/react";
import {
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  forwardRef,
  useId,
} from "react";
import { cn } from "@/lib/utils";
import { enter, snap } from "@/lib/motion";

/* -------------------------------------------------------------------------- */
/* Button                                                                      */
/* -------------------------------------------------------------------------- */

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  icon?: ReactNode;
};

const variants = {
  primary: "bg-signal text-void border-signal hover:bg-ink hover:border-ink",
  ghost: "bg-transparent text-ink border-line hover:border-ink-dim hover:bg-surface-2",
  danger: "bg-transparent text-signal border-signal-dim hover:bg-signal hover:text-void",
} as const;

const sizes = {
  sm: "h-9 px-3 text-[11px]",
  md: "h-11 px-5 text-[12px]",
  lg: "h-14 px-8 text-[14px]",
} as const;

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = "primary", size = "md", icon, children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      {...rest}
      className={cn(
        "type-label inline-flex shrink-0 items-center justify-center gap-2 border whitespace-nowrap",
        "transition-[background-color,border-color,color,transform] duration-150",
        "[transition-timing-function:var(--ease-out-strong)]",
        "active:scale-[0.97] disabled:pointer-events-none disabled:opacity-35",
        variants[variant],
        sizes[size],
        className,
      )}
    >
      {icon}
      {children}
    </button>
  );
});

/* -------------------------------------------------------------------------- */
/* Field                                                                       */
/* -------------------------------------------------------------------------- */

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
  error?: string | null;
};

export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field(
  { label, hint, error, className, ...rest },
  ref,
) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="type-label text-ink-dim">
        {label}
      </label>
      <input
        id={id}
        ref={ref}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
        {...rest}
        className={cn(
          "h-14 w-full border bg-surface px-4 text-[16px] tracking-wide text-ink",
          "transition-colors duration-150 [transition-timing-function:var(--ease-out-strong)]",
          "hover:border-line-bright focus:border-ink focus:outline-none",
          error && "border-signal",
          className,
        )}
      />
      {hint && !error && (
        <p id={`${id}-hint`} className="type-num text-[12px] text-ink-faint">
          {hint}
        </p>
      )}
      {error && (
        <motion.p
          id={`${id}-err`}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={enter}
          className="type-num text-[12px] text-signal"
        >
          {error}
        </motion.p>
      )}
    </div>
  );
});

/* -------------------------------------------------------------------------- */
/* Panel                                                                       */
/* -------------------------------------------------------------------------- */

export function Panel({
  title,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("flex min-h-0 flex-col border border-line bg-surface", className)}>
      {title && (
        <header className="flex h-11 shrink-0 items-center justify-between border-b border-line px-4">
          <h2 className="type-label text-ink-dim">{title}</h2>
          {action}
        </header>
      )}
      <div className={cn("min-h-0 flex-1", bodyClassName)}>{children}</div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Page chrome                                                                 */
/* -------------------------------------------------------------------------- */

/** Fixed film grain. Never on a scrolling container - that repaints every frame. */
export function Grain() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[60] opacity-[0.16] mix-blend-soft-light"
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E\")",
      }}
    />
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("type-display flex items-baseline gap-1 text-ink", className)}>
      Scrawl
      <span className="inline-block h-[0.62em] w-[0.24em] bg-signal [animation:caret-blink_1.1s_steps(1)_infinite]" />
    </span>
  );
}

/** Scroll reveal used across the landing page. Storytelling, so 600ms is fine. */
export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.6, delay, ease: [0.23, 1, 0.32, 1] }}
    >
      {children}
    </motion.div>
  );
}

/** Countdown / score digits that physically flip when the value changes. */
export function Ticker({ value, className }: { value: string | number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <span className={cn("relative inline-block overflow-hidden", className)}>
      <motion.span
        key={String(value)}
        initial={reduce ? false : { y: "-100%", opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={snap}
        className="type-num inline-block"
      >
        {value}
      </motion.span>
    </span>
  );
}
