"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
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
    desc: "Upload screenshot myBCA/SeaBank/QRIS, auto-isi penerima & teks goals",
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
    title: "Impor Mutasi BCA, SeaBank & CSV",
    desc: "Upload PDF mutasi bank atau bulk CSV sekaligus",
    icon: "↑",
    badge: "bg-surface text-text",
  },
];

export function BottomNav() {
  const path = usePathname();
  const searchParams = useSearchParams();
  const searchKey = searchParams.toString();
  const [sheetOpen, setSheetOpen] = useState(false);

  // Tutup otomatis popup Aksi Cepat jika URL / query berubah (mis. tombol Back browser)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSheetOpen(false);
  }, [path, searchKey]);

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
                <li key={it.href} className="md:order-first md:mb-3 md:w-full md:border-b md:border-line md:pb-3.5">
                  <button
                    type="button"
                    onClick={() => setSheetOpen(true)}
                    className="flex w-full flex-col items-center gap-1 rounded-xl px-3 py-1 text-[11px] font-bold text-primary outline-none transition-all duration-200 focus-visible:ring-2 focus-visible:ring-primary/35 active:scale-95 md:flex-row md:justify-center md:gap-2 md:rounded-2xl md:border-b-[3px] md:border-[#074BB3] md:bg-gradient-to-b md:from-[#1E82FF] md:to-primary md:px-4 md:py-3 md:text-sm md:font-extrabold md:text-white md:shadow-[0_4px_14px_rgba(10,104,244,0.28)] md:hover:-translate-y-0.5 md:hover:shadow-[0_8px_20px_rgba(10,104,244,0.38)]"
                  >
                    <span
                      className="fab-glow flex size-12 -mt-6 items-center justify-center rounded-full bg-gradient-to-b from-[#1778FF] to-primary text-2xl leading-none text-white transition-transform duration-200 hover:scale-105 active:scale-95 md:mt-0 md:size-5 md:bg-none md:text-lg md:shadow-none"
                      aria-hidden
                    >
                      {it.icon}
                    </span>
                    <span className="md:hidden">{it.label}</span>
                    <span className="hidden md:inline">Catat Cepat</span>
                  </button>
                </li>
              );
            }
            return (
              <li key={it.href} className="md:w-full">
                <Link
                  href={it.href}
                  aria-current={isAct ? "page" : undefined}
                  className={cx(
                    "flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold outline-none transition focus-visible:ring-2 focus-visible:ring-primary/30 active:scale-95 md:flex-row md:gap-3 md:px-3.5 md:py-2.5 md:text-sm",
                    isAct
                      ? "font-extrabold text-primary md:border-l-[3px] md:border-primary md:bg-primary-soft md:pl-3"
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

      {/* Quick Action Bottom Sheet Popup (HP) / Modal (Desktop) via Portal agar selalu di atas seluruh konten */}
      {sheetOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[3px] animate-fade-in"
            role="dialog"
            aria-modal="true"
            aria-label="Aksi cepat Kasfolio"
            onClick={() => setSheetOpen(false)}
          >
            <div
              className="max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-line bg-card p-5 shadow-2xl animate-sheet-up sm:p-6"
              onClick={(e) => e.stopPropagation()}
            >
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
          </div>,
          document.body,
        )}
    </>
  );
}
