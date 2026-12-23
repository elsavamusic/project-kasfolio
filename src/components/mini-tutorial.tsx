"use client";

import { useState } from "react";
import { ChevronDownIcon, HelpCircleIcon } from "./icons";
import { cx } from "./ui";

export type TutorialKind = "wallet" | "transfer" | "transaction" | "receipt";

const TITLES: Record<TutorialKind, { heading: string; trigger: string }> = {
  wallet: {
    trigger: "Cara kerja Wallet & perhitungan saldo",
    heading: "Bagaimana Wallet dihitung?",
  },
  transfer: {
    trigger: "Cara kerja Transfer antar wallet",
    heading: "Transfer memindahkan uang, bukan pengeluaran baru",
  },
  transaction: {
    trigger: "Panduan singkat jenis transaksi",
    heading: "Pilih jenis transaksi yang tepat",
  },
  receipt: {
    trigger: "Cara kerja Scan Struk otomatis",
    heading: "4 langkah mudah catat dari struk",
  },
};

/**
 * Mini-tutorial kontekstual dengan ilustrasi SVG ringan & animasi halus.
 * Dapat dibuka/tutup agar tidak mengganggu pengisian form.
 */
export function MiniTutorial({
  kind,
  defaultOpen = false,
  className,
}: {
  kind: TutorialKind;
  defaultOpen?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const meta = TITLES[kind];

  return (
    <div className={cx("rounded-2xl border border-line bg-card/90 transition", className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-bold text-primary outline-none transition hover:bg-primary-soft/40 focus-visible:ring-2 focus-visible:ring-primary/30 rounded-2xl max-md:min-h-[44px]"
      >
        <span className="flex items-center gap-2">
          <HelpCircleIcon size={16} className="shrink-0" />
          <span>{meta.trigger}</span>
        </span>
        <ChevronDownIcon size={15} className={cx("shrink-0 transition-transform duration-200", open && "rotate-180")} />
      </button>

      {open && (
        <div className="border-t border-line px-4 pb-4 pt-3 text-xs leading-relaxed text-muted animate-page-in">
          <div className="mb-2.5 text-xs font-extrabold text-[#0F172A]">{meta.heading}</div>

          {kind === "wallet" && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-xl border border-line bg-surface p-3 text-center">
                <div className="rounded-lg bg-card p-2 shadow-2xs">
                  <div className="text-[10px] font-bold text-primary">BCA (Bank)</div>
                  <div className="font-extrabold text-[#0F172A] num">Rp3.825.575</div>
                </div>
                <span className="text-sm font-extrabold text-primary">+</span>
                <div className="rounded-lg bg-card p-2 shadow-2xs">
                  <div className="text-[10px] font-bold text-[#0EA5E9]">DANA (E-Wallet)</div>
                  <div className="font-extrabold text-[#0F172A] num">Rp100.000</div>
                </div>
              </div>
              <div className="rounded-xl bg-primary-soft/60 px-3 py-2 text-center font-bold text-primary num">
                Total Saldo = Rp3.925.575 (dihitung otomatis)
              </div>
              <p>
                Wallet adalah tempat uangmu berada (bank, e-wallet, atau tunai). Setiap transaksi otomatis menambah atau mengurangi saldo wallet terkait.
              </p>
            </div>
          )}

          {kind === "transfer" && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface p-3">
                <div className="min-w-0 flex-1 rounded-lg bg-card p-2 text-center shadow-2xs">
                  <div className="text-[10px] font-bold text-primary">BCA</div>
                  <div className="text-xs font-extrabold text-[#0F172A] num">Rp500.000</div>
                  <div className="text-[10px] font-bold text-expense num">−Rp100.000</div>
                </div>

                <div className="flex flex-col items-center gap-1 px-1">
                  <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-extrabold text-white num">
                    Rp100.000
                  </span>
                  <svg width="46" height="14" viewBox="0 0 46 14" fill="none" aria-hidden>
                    <line x1="2" y1="7" x2="38" y2="7" stroke="#0A68F4" strokeWidth="2" strokeDasharray="4 3" />
                    <path d="M35 3L42 7L35 11" stroke="#0A68F4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>

                <div className="min-w-0 flex-1 rounded-lg bg-card p-2 text-center shadow-2xs">
                  <div className="text-[10px] font-bold text-[#0EA5E9]">DANA</div>
                  <div className="text-xs font-extrabold text-[#0F172A] num">Menerima</div>
                  <div className="text-[10px] font-bold text-income num">+Rp100.000</div>
                </div>
              </div>
              <p>
                Transfer hanya memindahkan uang antar wallet milikmu. <b>Total saldo keseluruhan tetap sama</b> dan tidak dihitung sebagai pemasukan atau pengeluaran baru.
              </p>
            </div>
          )}

          {kind === "transaction" && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-expense/20 bg-[#FEF2F2]/60 p-2.5">
                <div className="font-extrabold text-expense">Pengeluaran</div>
                <p className="mt-0.5 text-[11px] text-muted">Belanja, makan, tagihan. Saldo wallet berkurang.</p>
              </div>
              <div className="rounded-xl border border-income/20 bg-[#ECFDF5]/60 p-2.5">
                <div className="font-extrabold text-income">Pemasukan</div>
                <p className="mt-0.5 text-[11px] text-muted">Gaji, bonus, penjualan. Saldo wallet bertambah.</p>
              </div>
              <div className="rounded-xl border border-primary/20 bg-primary-soft/60 p-2.5">
                <div className="font-extrabold text-primary">Transfer</div>
                <p className="mt-0.5 text-[11px] text-muted">Pindah saldo antar wallet (mis. BCA ke DANA).</p>
              </div>
              <div className="rounded-xl border border-[#7C3AED]/20 bg-[#F5F3FF]/60 p-2.5">
                <div className="font-extrabold text-[#7C3AED]">Refund</div>
                <p className="mt-0.5 text-[11px] text-muted">Uang kembali dari transaksi. Dicatat dari detail transaksi.</p>
              </div>
            </div>
          )}

          {kind === "receipt" && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  ["1", "Upload Struk", "Foto atau screenshot bukti transfer"],
                  ["2", "Dibaca Otomatis", "Nominal, tanggal & penerima terisi"],
                  ["3", "Periksa Detail", "Koreksi jika ada huruf kurang tepat"],
                  ["4", "Simpan", "Saldo & laporan langsung terbarui"],
                ].map(([n, t, d]) => (
                  <div key={n} className="rounded-xl border border-line bg-surface p-2.5">
                    <span className="inline-flex size-5 items-center justify-center rounded-full bg-primary text-[10px] font-extrabold text-white">
                      {n}
                    </span>
                    <div className="mt-1.5 font-extrabold text-[#0F172A]">{t}</div>
                    <div className="mt-0.5 text-[11px] text-muted">{d}</div>
                  </div>
                ))}
              </div>
              <p>
                <b>Penting:</b> Selalu periksa nominal dan tanggal hasil pembacaan otomatis sebelum menekan tombol Simpan.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
