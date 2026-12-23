"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowDownLeftIcon,
  ArrowLeftRightIcon,
  ArrowUpRightIcon,
  PlusIcon,
  UploadIcon,
  XIcon,
} from "./icons";

export function WalletDetailQuickActions({
  walletId,
  walletName,
  activeWalletCount,
}: {
  walletId: string;
  walletName: string;
  activeWalletCount: number;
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
      <div className="mt-5 border-t border-line/80 pt-4">
        <div className="mb-2.5 text-[11px] font-extrabold uppercase tracking-wider text-muted">
          Aksi Cepat untuk Wallet Ini
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Link
            href={`/transaksi/baru?jenis=expense&wallet=${walletId}`}
            className="flex items-center justify-center gap-1.5 rounded-2xl border border-expense/20 bg-[#FFF1F2] px-3 py-2.5 text-xs font-extrabold text-expense transition hover:border-expense/40 hover:bg-[#FFE4E6] active:scale-[0.98] max-md:min-h-[44px]"
          >
            <ArrowUpRightIcon size={15} />
            <span>Catat Keluar</span>
          </Link>
          <Link
            href={`/transaksi/baru?jenis=income&wallet=${walletId}`}
            className="flex items-center justify-center gap-1.5 rounded-2xl border border-income/20 bg-[#ECFDF5] px-3 py-2.5 text-xs font-extrabold text-income transition hover:border-income/40 hover:bg-[#D1FAE5] active:scale-[0.98] max-md:min-h-[44px]"
          >
            <ArrowDownLeftIcon size={15} />
            <span>Catat Masuk</span>
          </Link>
          {activeWalletCount >= 2 ? (
            <Link
              href={`/transaksi/baru?jenis=transfer&wallet=${walletId}`}
              className="flex items-center justify-center gap-1.5 rounded-2xl border border-primary/20 bg-primary-soft px-3 py-2.5 text-xs font-extrabold text-primary transition hover:border-primary/40 hover:bg-primary/15 active:scale-[0.98] max-md:min-h-[44px]"
            >
              <ArrowLeftRightIcon size={15} />
              <span>Transfer</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => setNeedMoreModal(true)}
              className="flex items-center justify-center gap-1.5 rounded-2xl border border-primary/20 bg-primary-soft px-3 py-2.5 text-xs font-extrabold text-primary transition hover:border-primary/40 hover:bg-primary/15 active:scale-[0.98] max-md:min-h-[44px]"
            >
              <ArrowLeftRightIcon size={15} />
              <span>Transfer</span>
            </button>
          )}
          <Link
            href={`/impor?wallet=${walletId}`}
            className="flex items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface px-3 py-2.5 text-xs font-bold text-text transition hover:border-primary/35 hover:bg-primary-soft/50 hover:text-primary active:scale-[0.98] max-md:min-h-[44px]"
          >
            <UploadIcon size={15} />
            <span>Impor Mutasi</span>
          </Link>
        </div>
      </div>

      {needMoreModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[95] flex items-end justify-center bg-[#0F172A]/45 p-3 backdrop-blur-[2px] animate-fade-in sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="detail-transfer-need-title"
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
                    <h2 id="detail-transfer-need-title" className="text-base font-extrabold text-[#0F172A]">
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
                Kamu baru punya 1 wallet aktif (<b className="text-text">{walletName}</b>). Buat 1 wallet tujuan dulu (misal: BCA, DANA, atau Dompet Tunai) agar bisa memindahkan saldo antar dompet.
              </p>

              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setNeedMoreModal(false)}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-line bg-card px-4 py-2 text-xs font-bold text-text transition hover:bg-surface max-md:min-h-[44px]"
                >
                  Tutup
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
