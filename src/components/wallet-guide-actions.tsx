"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeftRightIcon, InfoIcon, PlusIcon, WalletIcon, XIcon } from "./icons";

export function WalletGuideButton() {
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
        <span>Panduan Wallet</span>
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[95] flex items-end justify-center bg-[#0F172A]/45 p-3 backdrop-blur-[2px] animate-fade-in sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="wallet-guide-title"
            onClick={() => setOpen(false)}
          >
            <div
              className="w-full max-w-md rounded-3xl border border-line bg-card p-5 shadow-2xl animate-sheet-up sm:p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary">
                    <WalletIcon size={20} />
                  </span>
                  <div>
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-primary">
                      Tujuan &amp; Cara Kerja
                    </div>
                    <h2 id="wallet-guide-title" className="text-base font-extrabold text-[#0F172A]">
                      Apa itu Wallet di Kasfolio?
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Tutup panduan"
                  className="flex size-[44px] md:size-8 items-center justify-center rounded-full bg-surface text-muted transition hover:bg-line/70 hover:text-text"
                >
                  <XIcon size={16} />
                </button>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-muted">
                <b className="text-text">Tujuan utama:</b> supaya kamu selalu tahu pasti berapa sisa uang di tiap rekening bank, e-wallet, dompet tunai, maupun tabungan — dan total kekayaan bersihmu terhitung otomatis tanpa catat manual di Excel.
              </p>

              <ol className="mt-4 space-y-2.5">
                {[
                  {
                    n: "1",
                    title: "Pisahkan tempat uangmu",
                    desc: "Contoh: buat wallet BCA (rekening gaji), DANA (jajan harian), dan Dana Darurat (tabungan).",
                  },
                  {
                    n: "2",
                    title: "Saldo otomatis berubah saat transaksi",
                    desc: "Catat pengeluaran → saldo berkurang. Catat pemasukan → saldo bertambah secara real-time.",
                  },
                  {
                    n: "3",
                    title: "Transfer antar wallet tidak jadi pengeluaran",
                    desc: "Pindah uang dari BCA ke DANA hanya memindahkan saldo. Total seluruh wallet tetap sama dan laporan tetap akurat.",
                  },
                ].map((step) => (
                  <li key={step.n} className="flex items-start gap-2.5 rounded-2xl border border-line bg-surface/70 p-3">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-extrabold text-white">
                      {step.n}
                    </span>
                    <div className="min-w-0 text-xs leading-relaxed">
                      <div className="font-bold text-[#0F172A]">{step.title}</div>
                      <div className="mt-0.5 text-muted">{step.desc}</div>
                    </div>
                  </li>
                ))}
              </ol>

              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-line bg-card px-4 py-2 text-xs font-bold text-text transition hover:bg-surface max-md:min-h-[44px]"
                >
                  Mengerti
                </button>
                <Link
                  href="/wallet/baru"
                  onClick={() => setOpen(false)}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border-b-[3px] border-[#074BB3] bg-gradient-to-b from-[#1E82FF] to-primary px-4 py-2 text-xs font-bold text-white shadow-[0_4px_14px_rgba(10,104,244,0.28)] max-md:min-h-[44px]"
                >
                  <PlusIcon size={15} />
                  <span>Tambah Wallet Baru</span>
                </Link>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

export function WalletHeroActions({
  walletCount,
  firstWalletName,
}: {
  walletCount: number;
  firstWalletName?: string;
}) {
  const [needMoreModal, setNeedMoreModal] = useState(false);

  useEffect(() => {
    if (!needMoreModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNeedMoreModal(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [needMoreModal]);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5">
        {walletCount >= 2 ? (
          <Link
            href="/transaksi/baru?jenis=transfer"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-line border-b-[3px] border-b-[#CBD5E1] bg-gradient-to-b from-white to-surface px-4 py-2 text-xs font-bold text-text transition hover:-translate-y-0.5 hover:border-primary/40 hover:text-primary active:translate-y-[1px] sm:text-sm"
          >
            <ArrowLeftRightIcon size={16} />
            <span>Transfer Antar Wallet</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => setNeedMoreModal(true)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-line border-b-[3px] border-b-[#CBD5E1] bg-gradient-to-b from-white to-surface px-4 py-2 text-xs font-bold text-text transition hover:-translate-y-0.5 hover:border-primary/40 hover:text-primary active:translate-y-[1px] sm:text-sm"
          >
            <ArrowLeftRightIcon size={16} />
            <span>Transfer Antar Wallet</span>
          </button>
        )}

        <Link
          href="/wallet/baru"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border-b-[3px] border-[#074BB3] bg-gradient-to-b from-[#1E82FF] to-primary px-4 py-2 text-xs font-bold text-white shadow-[0_4px_14px_rgba(10,104,244,0.28)] transition hover:-translate-y-0.5 active:translate-y-[1px] sm:text-sm"
        >
          <PlusIcon size={16} />
          <span>Tambah Wallet</span>
        </Link>
      </div>

      {needMoreModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[95] flex items-end justify-center bg-[#0F172A]/45 p-3 backdrop-blur-[2px] animate-fade-in sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="transfer-need-wallet-title"
            onClick={() => setNeedMoreModal(false)}
          >
            <div
              className="w-full max-w-md rounded-3xl border border-line bg-card p-5 shadow-2xl animate-sheet-up sm:p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary">
                    <ArrowLeftRightIcon size={20} />
                  </span>
                  <div>
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-primary">
                      Info Transfer Antar Wallet
                    </div>
                    <h2 id="transfer-need-wallet-title" className="text-base font-extrabold text-[#0F172A]">
                      Butuh minimal 2 wallet dulu
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setNeedMoreModal(false)}
                  aria-label="Tutup dialog"
                  className="flex size-[44px] md:size-8 items-center justify-center rounded-full bg-surface text-muted transition hover:bg-line/70 hover:text-text"
                >
                  <XIcon size={16} />
                </button>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-muted">
                Fitur <b className="text-text">Transfer Antar Wallet</b> dipakai untuk memindahkan uang dari satu dompetmu ke dompetmu yang lain (misal dari rekening bank ke e-wallet atau tabungan), tanpa merusak laporan pengeluaran bulanan.
              </p>

              {/* Visual Ilustrasi */}
              <div className="mt-4 rounded-2xl border border-primary/20 bg-primary-soft/55 p-3.5">
                <div className="flex items-center justify-between gap-2 text-center">
                  <div className="min-w-0 flex-1 rounded-xl border border-line bg-white px-2.5 py-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-muted">Wallet Asal</div>
                    <div className="mt-0.5 truncate text-xs font-extrabold text-[#0F172A]">
                      {firstWalletName ?? "Wallet 1"}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-primary px-2.5 py-1 text-[10px] font-extrabold text-white">
                    → Pindah →
                  </span>
                  <div className="min-w-0 flex-1 rounded-xl border border-dashed border-primary/45 bg-white/80 px-2.5 py-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-primary">Wallet Tujuan</div>
                    <div className="mt-0.5 truncate text-xs font-bold text-primary">Belum dibuat</div>
                  </div>
                </div>
                <p className="mt-2.5 text-center text-[11px] font-medium text-muted">
                  Saat ini baru ada <b className="text-text">{walletCount} wallet aktif</b>. Tambah 1 wallet lagi (contoh: BCA, DANA, atau Dompet Tunai) agar bisa langsung transfer.
                </p>
              </div>

              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setNeedMoreModal(false)}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-line bg-card px-4 py-2 text-xs font-bold text-text transition hover:bg-surface max-md:min-h-[44px]"
                >
                  Nanti Saja
                </button>
                <Link
                  href="/wallet/baru"
                  onClick={() => setNeedMoreModal(false)}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border-b-[3px] border-[#074BB3] bg-gradient-to-b from-[#1E82FF] to-primary px-4 py-2 text-xs font-bold text-white shadow-[0_4px_14px_rgba(10,104,244,0.28)] max-md:min-h-[44px]"
                >
                  <PlusIcon size={15} />
                  <span>Tambah Wallet Kedua</span>
                </Link>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
