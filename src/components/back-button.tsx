"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeftIcon } from "./icons";

function readFormValues(): string {
  const fields = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
    "main form input[name]:not([type=hidden]), main form textarea[name]",
  );
  return JSON.stringify(Array.from(fields, (el) => [el.name, el instanceof HTMLInputElement && el.type === "checkbox" ? el.checked : el.value]));
}

/**
 * Tombol Kembali standar untuk semua halaman detail & form.
 * Jika `confirmUnsaved` aktif atau ditemukan input form yang sudah diisi di halaman,
 * tampilkan dialog konfirmasi aman agar data user tidak hilang tanpa sengaja.
 */
export function BackButton({
  href,
  label = "Kembali",
  confirmUnsaved = false,
}: {
  href: string;
  label?: string;
  confirmUnsaved?: boolean;
}) {
  const router = useRouter();
  const [askLeave, setAskLeave] = useState(false);

  // Isian awal form. `defaultValue` tidak bisa dipakai: React menyamakannya dengan nilai input terkontrol.
  const initialValues = useRef("");
  useEffect(() => {
    initialValues.current = readFormValues();
  }, []);

  function hasDirtyInput(): boolean {
    return confirmUnsaved && readFormValues() !== initialValues.current;
  }

  function onClick() {
    if (hasDirtyInput()) {
      setAskLeave(true);
      return;
    }
    router.push(href);
  }

  return (
    <>
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        className="inline-flex h-[44px] items-center gap-1.5 rounded-xl border border-line bg-card px-3 text-xs font-bold text-text shadow-[0_1px_3px_rgba(15,23,42,0.04)] outline-none transition hover:border-primary/40 hover:bg-primary-soft/60 hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/30 active:scale-[0.98]"
      >
        <ArrowLeftIcon size={15} />
        <span>{label}</span>
      </button>

      {askLeave &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px] animate-fade-in"
            role="dialog"
            aria-modal="true"
            aria-label="Konfirmasi keluar halaman"
            onClick={() => setAskLeave(false)}
          >
            <div
              className="w-full max-w-sm rounded-3xl border border-line bg-card p-6 shadow-2xl animate-sheet-up"
              onClick={(e) => e.stopPropagation()}
            >
              <h2 className="text-base font-extrabold text-[#0F172A]">Data belum disimpan</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">
                Perubahan yang sudah kamu tulis akan hilang jika keluar sekarang. Tetap kembali?
              </p>
              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setAskLeave(false)}
                  className="inline-flex h-11 flex-1 items-center justify-center rounded-xl border border-line bg-surface px-4 text-sm font-bold text-text transition hover:bg-line/50"
                >
                  Lanjut Mengisi
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAskLeave(false);
                    router.push(href);
                  }}
                  className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-expense px-4 text-sm font-bold text-white transition hover:brightness-95"
                >
                  Ya, Keluar
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
