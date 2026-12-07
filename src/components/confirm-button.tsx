"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import type { ActionResult } from "@/app/actions";
import { Alert, Button } from "./ui";

/** Tombol dengan popup Bottom Sheet (HP) / Modal (desktop) bergaya modern. */
export function ConfirmButton({
  action,
  label,
  confirmLabel = "Ya, lanjutkan",
  question,
  variant = "secondary",
  redirectTo,
  className,
}: {
  action: () => Promise<ActionResult>;
  label: string;
  confirmLabel?: string;
  question?: string;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  redirectTo?: string;
  className?: string;
}) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  useEffect(() => {
    if (!asking) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !pending) setAsking(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [asking, pending]);

  const go = () =>
    start(async () => {
      const r = await action();
      if (r?.error) {
        setError(r.error);
        setAsking(false);
        return;
      }
      setAsking(false);
      if (r?.message) setMsg(r.message);
      if (redirectTo) router.push(redirectTo);
      else router.refresh();
    });

  return (
    <div className={className}>
      {error && (
        <div className="mb-2">
          <Alert>{error}</Alert>
        </div>
      )}
      {msg && (
        <div className="mb-2">
          <Alert tone="success">{msg}</Alert>
        </div>
      )}

      <Button
        type="button"
        variant={variant}
        className={className?.includes("w-full") ? "w-full" : undefined}
        disabled={pending}
        onClick={() => (question ? setAsking(true) : go())}
      >
        {pending ? "Memproses..." : label}
      </Button>

      {asking && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-0 backdrop-blur-[2px] animate-fade-in sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => !pending && setAsking(false)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl bg-card p-6 pb-[max(env(safe-area-inset-bottom),24px)] shadow-[0_-12px_40px_rgba(15,23,42,0.16)] animate-sheet-up sm:rounded-3xl sm:pb-6 sm:shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1.5 w-11 rounded-full bg-line sm:hidden" />
            <div className="mb-1 flex items-center gap-2.5">
              <span
                className={
                  variant === "danger"
                    ? "inline-flex size-9 items-center justify-center rounded-full bg-[#FEF2F2] text-lg text-expense"
                    : "inline-flex size-9 items-center justify-center rounded-full bg-primary-soft text-lg text-primary"
                }
              >
                {variant === "danger" ? "!" : "?"}
              </span>
              <h3 className="text-lg font-bold text-text">{label}</h3>
            </div>
            {question && <p className="mt-2 text-sm leading-relaxed text-muted">{question}</p>}
            <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="secondary"
                className="w-full sm:w-auto"
                disabled={pending}
                onClick={() => setAsking(false)}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant={variant === "danger" ? "danger" : "primary"}
                className="w-full sm:w-auto"
                disabled={pending}
                onClick={go}
              >
                {pending ? "Memproses..." : confirmLabel}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
