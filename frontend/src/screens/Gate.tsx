import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button, Field, Logo } from "@/components/primitives";
import { DoodleReplay } from "@/components/Doodle";
import { useStore } from "@/lib/store";
import * as api from "@/lib/api";
import { EASE_OUT, enter } from "@/lib/motion";

/**
 * The reserved host account, mirroring ADMIN_USERNAME in backend config. It is
 * the only name that gets asked for a password, so hosts and players share one
 * door instead of needing to know which page to open.
 */
const HOST_USERNAME = "adminDecore";

const isHostName = (value: string) => value.trim().toLowerCase() === HOST_USERNAME.toLowerCase();

/** Mirrors backend/src/utils/validation.ts exactly. Same rule, same message. */
function validateUsername(value: string): string | null {
  if (value.length < 3) return "Username must be 3 characters.";
  if (value.length > 20) return "Username must not be more than 20 characters.";
  if (!/^[a-zA-Z0-9_]+$/.test(value))
    return "Username must only contain letters, numbers and underscores.";
  return null;
}

function message(error: unknown): string {
  if (error instanceof api.ApiError) return error.message;
  return "Could not reach the server. Is the backend running?";
}

/* -------------------------------------------------------------------------- */

function GateShell({ children, caption }: { children: ReactNode; caption: string }) {
  return (
    <main className="grid min-h-[100dvh] lg:grid-cols-[1fr_0.85fr]">
      <div className="relative flex flex-col justify-between px-5 py-8 lg:px-16 lg:py-12">
        <div aria-hidden className="grid-field pointer-events-none absolute inset-0 opacity-30" />
        <div className="relative flex items-center justify-between">
          <Link to="/" className="text-[16px]">
            <Logo />
          </Link>
          <Link
            to="/"
            className="type-label flex items-center gap-2 text-ink-faint transition-colors hover:text-ink"
          >
            <ArrowLeft size={13} strokeWidth={2} />
            Back
          </Link>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE_OUT }}
          className="relative mx-auto w-full max-w-[440px] py-16"
        >
          {children}
        </motion.div>

        <div className="relative" />
      </div>

      <aside className="relative hidden border-l border-line bg-surface lg:block">
        <div className="flex h-full flex-col">
          <div className="scanlines flex flex-1 items-center justify-center bg-void p-16 text-ink">
            <div className="aspect-square w-full max-w-[340px] opacity-80">
              <DoodleReplay />
            </div>
          </div>
          <p className="type-label border-t border-line px-8 py-6 text-ink-faint">{caption}</p>
        </div>
      </aside>
    </main>
  );
}

/* -------------------------------------------------------------------------- */

type Step = "name" | "code" | "hostChoice";

export function Enter() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { identity, setIdentity, connect } = useStore();

  const [step, setStep] = useState<Step>("name");
  const [username, setUsername] = useState(params.get("host") ? HOST_USERNAME : "");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const hosting = isHostName(username);

  // A stored token means this browser already has a name. Skip the name step so
  // a refresh mid-game costs nobody their score.
  useEffect(() => {
    if (!identity) return;
    setUsername(identity.username);
    setStep(identity.isAdmin ? "hostChoice" : "code");
  }, [identity]);

  async function openRoom() {
    setBusy(true);
    try {
      const created = await api.createRoom();
      connect(created);
      navigate(`/room/${created}`);
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  }

  async function submitName(e: FormEvent) {
    e.preventDefault();
    const name = username.trim();
    const problem = validateUsername(name);
    if (problem) return setError(problem);
    if (hosting && !password) return setError("Hosts need the room password.");

    setError(null);
    setBusy(true);
    try {
      const who = await api.signIn(name, hosting ? password : undefined);
      setIdentity(who);
      if (who.isAdmin) {
        await openRoom();
        return;
      }
      setStep("code");
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  async function submitCode(e: FormEvent) {
    e.preventDefault();
    const value = code.trim().toUpperCase();
    if (value.length < 4) return setError("Room codes are six characters.");
    setError(null);
    setBusy(true);
    try {
      const joined = await api.joinRoom(value);
      connect(joined.roomid);
      navigate(`/room/${joined.roomid}`);
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  }

  function startOver() {
    setIdentity(null);
    setUsername("");
    setPassword("");
    setCode("");
    setError(null);
    setStep("name");
  }

  const caption = hosting
    ? "Hosts never draw and never guess. They run the room."
    : "Rooms stay open only while the server is up.";

  /* ---------------------------------------------------------------- name */

  if (step === "name") {
    return (
      <GateShell caption={caption}>
        <form onSubmit={submitName} className="flex flex-col gap-8">
          <div>
            <h1 className="type-display text-[38px] leading-[1.02]">Pick a name</h1>
            <p className="mt-4 text-[15px] leading-relaxed text-ink-dim">
              Names are unique for as long as the server runs. Choose the one people will shout.
            </p>
          </div>

          <Field
            label="Username"
            value={username}
            autoFocus
            autoComplete="off"
            spellCheck={false}
            placeholder="meher"
            error={hosting ? null : error}
            hint="3 to 20 characters. Letters, numbers and underscores."
            onChange={(e) => {
              setUsername(e.target.value);
              if (error) setError(null);
            }}
          />

          {/* Only the reserved host name is ever asked for a password. */}
          <AnimatePresence initial={false}>
            {hosting && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={enter}
                className="overflow-hidden"
              >
                <div className="pt-1">
                  <Field
                    label="Host password"
                    type="password"
                    value={password}
                    autoFocus
                    autoComplete="current-password"
                    error={error}
                    hint="That name is reserved for whoever runs the room."
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? "Checking" : hosting ? "Open a room" : "Continue"}
            {!busy && <ArrowRight size={15} strokeWidth={2} />}
          </Button>
        </form>
      </GateShell>
    );
  }

  /* ----------------------------------------------------- host, signed in */

  if (step === "hostChoice") {
    return (
      <GateShell caption="Hosts never draw and never guess. They run the room.">
        <div className="flex flex-col gap-8">
          <div>
            <p className="type-label text-signal">Signed in as host</p>
            <h1 className="type-display mt-4 text-[38px] leading-[1.02]">Open a room</h1>
            <p className="mt-4 text-[15px] leading-relaxed text-ink-dim">
              Start a new room, or type the code of one you already have open.
            </p>
          </div>

          <Button size="lg" className="w-full" disabled={busy} onClick={openRoom}>
            {busy ? "Opening" : "New room"}
            {!busy && <ArrowRight size={15} strokeWidth={2} />}
          </Button>

          <form onSubmit={submitCode} className="flex flex-col gap-4 border-t border-line pt-8">
            <Field
              label="Or rejoin by code"
              value={code}
              autoComplete="off"
              spellCheck={false}
              maxLength={6}
              placeholder="K3F9DM"
              error={error}
              className="type-display h-14 text-[20px] tracking-[0.3em] uppercase"
              onChange={(e) => {
                setCode(e.target.value.replace(/\s/g, "").toUpperCase());
                if (error) setError(null);
              }}
            />
            <Button type="submit" size="md" variant="ghost" disabled={busy || code.length < 4}>
              Rejoin
            </Button>
          </form>

          <button
            type="button"
            onClick={startOver}
            className="type-label self-start text-ink-faint transition-colors hover:text-ink"
          >
            Sign in as someone else
          </button>
        </div>
      </GateShell>
    );
  }

  /* ---------------------------------------------------------------- code */

  return (
    <GateShell caption="Rooms stay open only while the server is up.">
      <form onSubmit={submitCode} className="flex flex-col gap-8">
        <div>
          <p className="type-label text-signal">Signed in as {username}</p>
          <h1 className="type-display mt-4 text-[38px] leading-[1.02]">Room code</h1>
          <p className="mt-4 text-[15px] leading-relaxed text-ink-dim">
            The host has it on screen. Codes are per room and die with the room.
          </p>
        </div>
        <Field
          label="Code"
          value={code}
          autoFocus
          autoComplete="off"
          spellCheck={false}
          maxLength={6}
          placeholder="K3F9DM"
          error={error}
          className="type-display h-16 text-[22px] tracking-[0.3em] uppercase"
          onChange={(e) => {
            setCode(e.target.value.replace(/\s/g, "").toUpperCase());
            if (error) setError(null);
          }}
        />
        <div className="flex gap-3">
          <Button type="button" size="lg" variant="ghost" onClick={startOver}>
            Change name
          </Button>
          <Button type="submit" size="lg" className="flex-1" disabled={busy}>
            {busy ? "Connecting" : "Enter room"}
            {!busy && <ArrowRight size={15} strokeWidth={2} />}
          </Button>
        </div>
      </form>
    </GateShell>
  );
}
