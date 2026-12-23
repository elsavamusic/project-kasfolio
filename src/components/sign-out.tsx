"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { authClient } from "@/lib/auth-client";
import { LogOutIcon, SpinnerIcon, XIcon } from "./icons";

export function SignOutButton({
  variant = "button",
}: {
  variant?: "button" | "sidebar" | "menu" | "icon";
}) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!confirmOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) setConfirmOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmOpen, loading]);

  async function doSignOut() {
    setLoading(true);
    try {
      await authClient.signOut();
    } finally {
      setLoading(false);
      setConfirmOpen(false);
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <>
      {variant === "sidebar" ? (
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          className="mt-2 flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-bold text-expense transition hover:bg-[#FFF1F2] active:scale-[0.98] max-md:min-h-[44px]"
        >
          <span className="flex size-6 items-center justify-center rounded-lg bg-[#FFF1F2] text-expense">
            <LogOutIcon size={16} />
          </span>
          <span>Logout</span>
        </button>
      ) : variant === "icon" ? (
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          aria-label="Logout"
          title="Logout"
          className="flex size-[44px] md:size-9 items-center justify-center rounded-full border border-expense/20 bg-[#FFF1F2] text-expense transition hover:border-expense/45 hover:bg-[#FFE4E6] active:scale-95"
        >
          <LogOutIcon size={16} />
        </button>
      ) : variant === "menu" ? (
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          className="group flex w-full items-center gap-3.5 rounded-2xl border border-expense/20 bg-card px-4 py-3.5 text-left shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition-all duration-150 hover:border-expense/40 hover:bg-[#FFF1F2]/60 active:scale-[0.99] max-md:min-h-[44px]"
        >
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFF1F2] text-expense shadow-[inset_0_-2px_0_rgba(225,29,72,0.08)] transition-transform duration-200 group-hover:scale-105">
            <LogOutIcon size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-extrabold text-expense">Logout / Keluar Akun</div>
            <div className="mt-0.5 text-xs text-muted">Akhiri sesi login dengan aman</div>
          </div>
          <span className="text-sm font-bold text-expense/70 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-expense">
            →
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-expense/25 bg-[#FFF1F2] px-4 py-2.5 text-sm font-extrabold text-expense transition hover:border-expense/45 hover:bg-[#FFE4E6] active:scale-[0.98]"
        >
          <LogOutIcon size={17} />
          <span>Logout</span>
        </button>
      )}

      {confirmOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-end justify-center bg-[#0F172A]/45 p-3 backdrop-blur-[2px] animate-fade-in sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-confirm-title"
            onClick={() => {
              if (!loading) setConfirmOpen(false);
            }}
          >
            <div
              className="w-full max-w-sm rounded-3xl border border-line bg-card p-6 shadow-2xl animate-sheet-up"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="flex size-12 items-center justify-center rounded-2xl bg-[#FFF1F2] text-expense ring-4 ring-[#FFE4E6]/70">
                  <LogOutIcon size={22} />
                </span>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => setConfirmOpen(false)}
                  aria-label="Tutup"
                  className="flex size-[44px] md:size-8 items-center justify-center rounded-full bg-surface text-muted transition hover:bg-line/70 hover:text-text disabled:opacity-40"
                >
                  <XIcon size={16} />
                </button>
              </div>

              <h2 id="logout-confirm-title" className="mt-4 text-lg font-extrabold text-[#0F172A]">
                Keluar dari Kasfolio?
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">
                Semua data wallet, transaksi, dan laporanmu tetap tersimpan aman. Kamu bisa masuk kembali kapan saja memakai username &amp; passwordmu.
              </p>

              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => setConfirmOpen(false)}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-2xl border border-line bg-card px-4 py-2 text-xs font-bold text-text transition hover:bg-surface disabled:opacity-40"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={doSignOut}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl border-b-[3px] border-[#B9123B] bg-gradient-to-b from-[#F43F5E] to-expense px-4 py-2 text-xs font-extrabold text-white shadow-[0_5px_14px_rgba(225,29,72,0.28)] transition hover:-translate-y-0.5 active:translate-y-[1px] active:border-b-0 disabled:opacity-60"
                >
                  {loading ? <SpinnerIcon size={15} /> : <LogOutIcon size={15} />}
                  <span>{loading ? "Keluar..." : "Ya, Logout"}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
