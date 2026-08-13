import { useNavigate } from "react-router-dom";
import { Button, Logo } from "@/components/primitives";
import { DoodleReplay } from "@/components/Doodle";

export default function NotFound() {
  const navigate = useNavigate();
  return (
    <main className="relative flex min-h-[100dvh] flex-col items-center justify-center px-5 text-center">
      <div aria-hidden className="grid-field pointer-events-none absolute inset-0 opacity-30" />
      <div className="relative flex w-full max-w-[420px] flex-col items-center">
        <div className="h-40 w-40 text-ink opacity-70">
          <DoodleReplay />
        </div>
        <h1 className="type-display mt-8 text-[34px]">Nothing drawn here</h1>
        <p className="mt-4 text-[15px] leading-relaxed text-ink-dim">
          That room either never existed or closed when the server restarted.
        </p>
        <Button size="lg" className="mt-8" onClick={() => navigate("/")}>
          Back to start
        </Button>
        <Logo className="mt-16 text-[14px] opacity-40" />
      </div>
    </main>
  );
}
