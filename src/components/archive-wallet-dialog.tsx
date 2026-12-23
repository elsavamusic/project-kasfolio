"use client";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { archiveWalletAction } from "@/app/actions";
import { FinancialAmount } from "./financial-amount";
import { ArrowLeftRightIcon, ArrowUpRightIcon, CheckIcon, InfoIcon, SpinnerIcon, XIcon } from "./icons";
import { Button } from "./ui";

export function ArchiveWalletDialog({
  walletId,
  walletName,
  balance,
  isArchived,
  otherActiveWalletCount,
  compact = false,
}: {
  walletId: string;
  walletName: string;
  balance: number;
  isArchived: boolean;
  otherActiveWalletCount: number;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !pending) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, pending]);

  if (isArchived) {
    return (
      <Button
        type="button"
        variant="outline"
        size={compact ? "sm" : "md"}
        loading={pending}
        leftIcon={<CheckIcon size={15} />}
        onClick={() =>
          start(async () => {
            await archiveWalletAction(walletId, false);
          })
        }
      >
        {pending ? "Mengaktifkan..." : "Aktifkan Lagi"}
      </Button>
    );
  }

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size={compact ? "sm" : "md"}
        onClick={() => setOpen(true)}
      >
        Arsipkan
      </Button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-end justify-center bg-[#0F172A]/45 p-3 backdrop-blur-[2px] animate-fade-in sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="archive-wallet-title"
            onClick={() => {
              if (!pending) setOpen(false);
            }}
          >
            <div
              className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-line bg-card p-5 shadow-2xl animate-sheet-up sm:p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#FFFBEB] text-[#D97706]">
                    <InfoIcon size={20} />
                  </span>
                  <div>
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#D97706]">
                      Arsipkan Wallet
                    </div>
                    <h2 id="archive-wallet-title" className="text-base font-extrabold text-[#0F172A]">
                      {balance !== 0 ? `${walletName} Masih Memiliki Saldo` : `Arsipkan ${walletName}?`}
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => setOpen(false)}
                  aria-label="Tutup dialog"
                  className="flex size-[44px] md:size-8 shrink-0 items-center justify-center rounded-full bg-surface text-muted transition hover:bg-line/70 hover:text-text disabled:opacity-40"
                >
                  <XIcon size={16} />
                </button>
              </div>

              {balance !== 0 ? (
                <>
                  <div className="mt-4 rounded-2xl border border-line bg-surface p-3.5">
                    <div className="text-[11px] font-semibold text-muted">Saldo saat ini di {walletName}</div>
                    <div className="mt-0.5 text-2xl font-extrabold" data-amount>
                      <FinancialAmount value={balance} type="balance" />
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
                      Mengarsipkan wallet <b className="text-text">tidak</b> mengubah saldonya menjadi Rp0 dan <b className="text-text">tidak</b> menghapus riwayat transaksi. Pilih langkah terbaik:
                    </p>
                  </div>

                  <div className="mt-4 space-y-2.5">
                    {balance > 0 && otherActiveWalletCount > 0 && (
                      <Link
                        href={`/transaksi/baru?jenis=transfer&wallet=${walletId}&nominal=${balance}`}
                        onClick={() => setOpen(false)}
                        className="flex items-start gap-3 rounded-2xl border border-primary/25 bg-primary-soft/55 p-3.5 transition hover:border-primary/50 hover:bg-primary-soft max-md:min-h-[44px]"
                      >
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-transfer shadow-2xs">
                          <ArrowLeftRightIcon size={17} />
                        </span>
                        <div className="min-w-0 text-xs leading-relaxed">
                          <div className="font-extrabold text-[#0F172A]">1. Pindahkan Saldo ke Wallet Lain</div>
                          <div className="mt-0.5 text-muted">
                            Catat transfer antar wallet (bukan pengeluaran/pemasukan) agar saldo aktifmu tetap utuh.
                          </div>
                        </div>
                      </Link>
                    )}

                    {balance > 0 && (
                      <Link
                        href={`/transaksi/baru?jenis=expense&wallet=${walletId}&nominal=${balance}`}
                        onClick={() => setOpen(false)}
                        className="flex items-start gap-3 rounded-2xl border border-line bg-surface/75 p-3.5 transition hover:border-expense/40 hover:bg-[#FFF1F2]/60 max-md:min-h-[44px]"
                      >
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF1F2] text-expense">
                          <ArrowUpRightIcon size={17} />
                        </span>
                        <div className="min-w-0 text-xs leading-relaxed">
                          <div className="font-extrabold text-[#0F172A]">
                            {otherActiveWalletCount > 0 ? "2." : "1."} Tutup Saldo Lewat Pengeluaran
                          </div>
                          <div className="mt-0.5 text-muted">
                            Pilih ini bila uang pada wallet ini memang sudah habis dipakai.
                          </div>
                        </div>
                      </Link>
                    )}

                    <button
                      type="button"
                      disabled={pending}
                      onClick={() =>
                        start(async () => {
                          await archiveWalletAction(walletId, true);
                          setOpen(false);
                        })
                      }
                      className="flex w-full items-start gap-3 rounded-2xl border border-amber-300/70 bg-[#FFFBEB]/75 p-3.5 text-left transition hover:border-amber-400 hover:bg-[#FFFBEB] disabled:opacity-60 max-md:min-h-[44px]"
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#D97706] shadow-2xs">
                        {pending ? <SpinnerIcon size={17} /> : <CheckIcon size={17} />}
                      </span>
                      <div className="min-w-0 text-xs leading-relaxed">
                        <div className="font-extrabold text-[#0F172A]">
                          {pending ? "Mengarsipkan wallet..." : "Arsipkan & Pertahankan Saldo Historis"}
                        </div>
                        <div className="mt-0.5 text-muted">
                          Sembunyikan dari form transaksi baru. Saldo historis &amp; laporan tetap tersimpan di bagian Wallet Diarsipkan.
                        </div>
                      </div>
                    </button>
                  </div>

                  <div className="mt-4 flex justify-end">
                    <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => setOpen(false)}>
                      Batal
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <p className="mt-3 text-xs leading-relaxed text-muted">
                    Wallet <b className="text-text">{walletName}</b> akan disembunyikan dari form transaksi baru. Seluruh riwayat transaksi dan laporan historis tetap tersimpan aman, dan wallet bisa diaktifkan kembali kapan saja.
                  </p>
                  <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button type="button" variant="secondary" size="sm" disabled={pending} onClick={() => setOpen(false)}>
                      Batal
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      loading={pending}
                      onClick={() =>
                        start(async () => {
                          await archiveWalletAction(walletId, true);
                          setOpen(false);
                        })
                      }
                    >
                      {pending ? "Mengarsipkan..." : "Ya, Arsipkan"}
                    </Button>
                  </div>
                </>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
