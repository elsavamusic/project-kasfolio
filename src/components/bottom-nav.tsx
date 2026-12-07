"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cx } from "./ui";

const items = [
  { href: "/", label: "Beranda", icon: "⌂" },
  { href: "/transaksi", label: "Transaksi", icon: "≡" },
  { href: "/transaksi/baru", label: "Catat", icon: "+", main: true },
  { href: "/wallet", label: "Wallet", icon: "▣" },
  { href: "/menu", label: "Menu", icon: "☰" },
];

const QUICK_FLOWS = [
  {
    href: "/transaksi/baru?jenis=expense",
    title: "Catat Pengeluaran",
    desc: "Makan, tagihan, belanja, atau biaya usaha",
    icon: "↗",
    badge: "bg-[#FEF2F2] text-expense",
  },
  {
    href: "/transaksi/baru?jenis=income",
    title: "Catat Pemasukan",
    desc: "Gaji, penjualan, bonus, atau penerimaan",
    icon: "↙",
    badge: "bg-[#ECFDF5] text-income",
  },
  {
    href: "/transaksi/baru?jenis=transfer",
    title: "Transfer / Modal Usaha",
    desc: "Pindah antar wallet, setor modal, atau prive",
    icon: "⇄",
    badge: "bg-primary-soft text-primary",
  },
  {
    href: "/struk",
    title: "Scan Struk / Bukti Transfer",
    desc: "Upload screenshot myBCA/QRIS, auto-isi penerima & teks goals",
    icon: "▣",
    badge: "bg-[#ECFDF5] text-income",
  },
  {
    href: "/wallet/baru",
    title: "Tambah Wallet Baru",
    desc: "Rekening bank, e-wallet, atau kas tunai",
    icon: "◈",
    badge: "bg-[#F5F3FF] text-[#7C3AED]",
  },
  {
    href: "/hutang/baru",
    title: "Catat Hutang / Piutang",
    desc: "Tagihan pelanggan, supplier, atau teman",
    icon: "◎",
    badge: "bg-[#FFFBEB] text-[#D97706]",
  },
  {
    href: "/impor",
    title: "Impor Mutasi BCA (PDF) & CSV",
    desc: "Upload PDF e-Statement BCA atau bulk CSV sekaligus",
    icon: "↑",
    badge: "bg-surface text-text",
  },
];

export function BottomNav() {
  const path = usePathname();
  const [sheetOpen, setSheetOpen] = useState(false);

  const active = (href: string) =>
    href === "/"
      ? path === "/"
      : path === href ||
        (href !== "/transaksi" && path.startsWith(href + "/")) ||
        (href === "/transaksi" && path.startsWith("/transaksi") && path !== "/transaksi/baru");

  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSheetOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheetOpen]);

  return (
    <>
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 shadow-[0_-6px_24px_rgba(15,23,42,0.07)] backdrop-blur-md md:static md:border-0 md:bg-transparent md:shadow-none">
        <ul className="mx-auto flex max-w-xl items-end justify-around px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 md:max-w-none md:flex-col md:items-stretch md:gap-1.5 md:p-0">
          {items.map((it) => {
            const isAct = active(it.href);
            if (it.main) {
              return (
                <li key={it.href} className="md:w-full">
                  <button
                    type="button"
                    onClick={() => setSheetOpen(true)}
                    className="flex w-full flex-col items-center gap-1 rounded-xl px-3 py-1 text-[11px] font-bold text-primary transition-all duration-200 active:scale-95 md:flex-row md:gap-3 md:bg-gradient-to-b md:from-[#1778FF] md:to-primary md:px-3.5 md:py-2.5 md:text-sm md:text-white md:shadow-[0_4px_14px_rgba(10,104,244,0.28)] md:hover:-translate-y-0.5 md:hover:shadow-[0_8px_20px_rgba(10,104,244,0.38)]"
                  >
                    <span
                      className="fab-glow flex size-12 -mt-6 items-center justify-center rounded-full bg-gradient-to-b from-[#1778FF] to-primary text-2xl leading-none text-white transition-transform duration-200 hover:scale-105 active:scale-95 md:mt-0 md:size-6 md:bg-none md:text-lg md:shadow-none"
                      aria-hidden
                    >
                      {it.icon}
                    </span>
                    {it.label}
                  </button>
                </li>
              );
            }
            return (
              <li key={it.href} className="md:w-full">
                <Link
                  href={it.href}
                  className={cx(
                    "flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold transition active:scale-95 md:flex-row md:gap-3 md:px-3.5 md:py-2.5 md:text-sm",
                    isAct
                      ? "text-primary md:bg-primary-soft md:font-bold"
                      : "text-muted hover:text-text md:hover:bg-surface",
                  )}
                >
                  <span
                    className={cx(
                      "flex size-6 items-center justify-center rounded-lg text-lg leading-none",
                      isAct && "bg-primary-soft md:bg-transparent",
                    )}
                    aria-hidden
                  >
                    {it.icon}
                  </span>
                  {it.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Quick Action Bottom Sheet Popup (HP) / Modal (Desktop) */}
      {sheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 backdrop-blur-[2px] animate-fade-in sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Aksi cepat Kasfolio"
          onClick={() => setSheetOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl bg-card p-5 pb-[max(env(safe-area-inset-bottom),24px)] shadow-[0_-14px_40px_rgba(15,23,42,0.18)] animate-sheet-up sm:rounded-3xl sm:p-6 sm:shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1.5 w-11 rounded-full bg-line sm:hidden" />
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-text">Aksi Cepat</h2>
                <p className="text-xs text-muted">Pilih aktivitas yang ingin kamu catat sekarang</p>
              </div>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label="Tutup popup"
                className="inline-flex size-8 items-center justify-center rounded-full bg-surface text-sm font-bold text-muted transition hover:bg-line hover:text-text"
              >
                ✕
              </button>
            </div>
            <ul className="space-y-2">
              {QUICK_FLOWS.map((f) => (
                <li key={f.href}>
                  <Link
                    href={f.href}
                    onClick={() => setSheetOpen(false)}
                    className="flex items-center gap-3.5 rounded-2xl border border-line bg-card p-3 transition hover:border-primary/35 hover:bg-surface active:scale-[0.99]"
                  >
                    <span className={cx("flex size-10 shrink-0 items-center justify-center rounded-xl text-lg font-bold", f.badge)}>
                      {f.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-text">{f.title}</div>
                      <div className="truncate text-xs text-muted">{f.desc}</div>
                    </div>
                    <span className="text-sm font-bold text-muted">→</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
