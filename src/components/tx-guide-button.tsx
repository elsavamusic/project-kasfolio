"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowDownLeftIcon,
  ArrowLeftRightIcon,
  ArrowUpRightIcon,
  CameraIcon,
  InfoIcon,
  UploadIcon,
  XIcon,
} from "./icons";

export function TxGuideButton() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl border border-line bg-card px-3.5 py-2 text-xs font-bold text-text shadow-xs transition hover:border-primary/40 hover:bg-primary-soft hover:text-primary active:scale-[0.98] max-md:min-h-[44px]"
      >
        <InfoIcon size={15} className="text-primary" />
        <span>Panduan &amp; Tujuan</span>
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[95] flex items-end justify-center bg-[#0F172A]/45 p-3 backdrop-blur-[2px] animate-fade-in sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tx-guide-title"
            onClick={() => setOpen(false)}
          >
            <div
              className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-line bg-card p-5 shadow-2xl animate-sheet-up sm:p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-primary">
                    Tujuan Sistem Kasfolio
                  </div>
                  <h2 id="tx-guide-title" className="mt-0.5 text-base font-extrabold text-[#0F172A] sm:text-lg">
                    Pahami 3 Cara Mencatat Keuangan
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Tutup panduan"
                  className="flex size-[44px] md:size-8 shrink-0 items-center justify-center rounded-full bg-surface text-muted transition hover:bg-line/70 hover:text-text"
                >
                  <XIcon size={16} />
                </button>
              </div>

              <p className="mt-2.5 rounded-2xl border border-primary/15 bg-primary-soft/55 p-3 text-xs leading-relaxed text-text">
                <b className="text-primary">Kenapa perlu dicatat?</b> Agar kamu selalu tahu uang datang dari mana, habis untuk apa, dan berapa sisa aman di tiap dompet — tanpa hitung manual atau bingung di akhir bulan.
              </p>

              <div className="mt-4 space-y-2.5">
                <div className="flex items-start gap-3 rounded-2xl border border-expense/20 bg-[#FFF1F2]/50 p-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-expense/12 text-expense">
                    <ArrowUpRightIcon size={18} />
                  </span>
                  <div className="text-xs leading-relaxed">
                    <div className="font-extrabold text-[#0F172A]">1. Keluar (Pengeluaran)</div>
                    <div className="mt-0.5 text-muted">
                      Dipakai saat uang berkurang untuk bayar sesuatu (makan, belanja, listrik, bensin). <b className="text-text">Saldo wallet berkurang</b> &amp; masuk laporan pengeluaran.
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl border border-income/20 bg-[#ECFDF5]/50 p-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-income/12 text-income">
                    <ArrowDownLeftIcon size={18} />
                  </span>
                  <div className="text-xs leading-relaxed">
                    <div className="font-extrabold text-[#0F172A]">2. Masuk (Pemasukan)</div>
                    <div className="mt-0.5 text-muted">
                      Dipakai saat menerima uang baru (gaji, omzet usaha, bonus, kiriman). <b className="text-text">Saldo wallet bertambah</b> &amp; terhitung di target gaji bulanan.
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary-soft/45 p-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
                    <ArrowLeftRightIcon size={18} />
                  </span>
                  <div className="text-xs leading-relaxed">
                    <div className="font-extrabold text-[#0F172A]">3. Transfer Antar Wallet</div>
                    <div className="mt-0.5 text-muted">
                      Dipakai saat pindah uang antar dompet sendiri (mis. BCA → DANA atau Gaji → Dana Darurat). <b className="text-text">Total seluruh saldo tetap sama</b> &amp; tidak merusak laporan pengeluaran.
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 border-t border-line pt-4">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-muted">
                  Cara Lebih Cepat (Otomatis)
                </div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <Link
                    href="/struk"
                    onClick={() => setOpen(false)}
                    className="flex items-start gap-2.5 rounded-2xl border border-line bg-surface p-3 transition hover:border-income/45 hover:bg-[#ECFDF5]/60 max-md:min-h-[44px]"
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#ECFDF5] text-income">
                      <CameraIcon size={16} />
                    </span>
                    <div className="min-w-0 text-xs">
                      <div className="font-bold text-[#0F172A]">Scan Struk Otomatis</div>
                      <div className="mt-0.5 text-[11px] text-muted">Upload foto struk/bukti bayar, nominal terisi otomatis.</div>
                    </div>
                  </Link>
                  <Link
                    href="/impor"
                    onClick={() => setOpen(false)}
                    className="flex items-start gap-2.5 rounded-2xl border border-line bg-surface p-3 transition hover:border-primary/45 hover:bg-primary-soft/60 max-md:min-h-[44px]"
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                      <UploadIcon size={16} />
                    </span>
                    <div className="min-w-0 text-xs">
                      <div className="font-bold text-[#0F172A]">Impor Mutasi BCA / CSV</div>
                      <div className="mt-0.5 text-[11px] text-muted">Upload PDF e-Statement BCA bulanan sekaligus.</div>
                    </div>
                  </Link>
                </div>
              </div>

              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-xl border-b-[3px] border-[#074BB3] bg-gradient-to-b from-[#1E82FF] to-primary px-5 py-2 text-xs font-bold text-white shadow-[0_4px_14px_rgba(10,104,244,0.28)] max-md:min-h-[44px]"
                >
                  Paham, Lanjut Catat
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
