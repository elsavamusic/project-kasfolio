"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { ActionResult } from "@/app/actions";
import { Alert, Button } from "./ui";

/** Tombol dengan konfirmasi dua langkah (tanpa dialog bawaan browser). */
export function ConfirmButton({
  action, label, confirmLabel = "Ya, lanjutkan", question, variant = "secondary", redirectTo, className,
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
      {error && <div className="mb-2"><Alert>{error}</Alert></div>}
      {msg && <div className="mb-2"><Alert tone="success">{msg}</Alert></div>}
      {asking ? (
        <div className="space-y-2 rounded-xl border border-line p-3">
          {question && <p className="text-sm">{question}</p>}
          <div className="flex gap-2">
            <Button type="button" variant={variant === "danger" ? "danger" : "primary"} disabled={pending} onClick={go}>
              {pending ? "Memproses..." : confirmLabel}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setAsking(false)}>Batal</Button>
          </div>
        </div>
      ) : (
        <Button type="button" variant={variant} disabled={pending} onClick={() => (question ? setAsking(true) : go())}>
          {pending ? "Memproses..." : label}
        </Button>
      )}
    </div>
  );
}
