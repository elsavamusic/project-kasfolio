"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cx } from "./ui";

const ROUTE_LABELS: Array<[prefix: string, label: string]> = [
  ["/transaksi/baru", "Menyiapkan Catat Transaksi..."],
  ["/transaksi", "Memuat Transaksi..."],
  ["/wallet/baru", "Menyiapkan Tambah Wallet..."],
  ["/wallet", "Memuat Wallet..."],
  ["/target-gaji", "Memuat Target Gaji..."],
  ["/struk", "Menyiapkan Scan Struk..."],
  ["/impor", "Menyiapkan Impor Mutasi..."],
  ["/usaha", "Memuat Buku Usaha..."],
  ["/hutang", "Memuat Hutang & Piutang..."],
  ["/kategori", "Memuat Kategori..."],
  ["/pengaturan", "Memuat Pengaturan..."],
  ["/sampah", "Memuat Sampah..."],
  ["/log", "Memuat Log Aktivitas..."],
  ["/menu", "Memuat Menu..."],
  ["/", "Memuat Beranda..."],
];

function labelForHref(pathname: string): string {
  for (const [prefix, label] of ROUTE_LABELS) {
    if (prefix === "/" ? pathname === "/" : pathname === prefix || pathname.startsWith(prefix + "/")) {
      return label;
    }
  }
  return "Memuat halaman...";
}

/** Logo 3D Kasfolio beranimasi halus untuk indikator proses & pemuatan menu. */
export function KasfolioLogo3D({ size = "md" }: { size?: "xs" | "sm" | "md" | "lg" }) {
  const box =
    size === "xs"
      ? "size-5 rounded-md p-0.5"
      : size === "sm"
        ? "size-7 rounded-xl p-1"
        : size === "lg"
          ? "size-12 rounded-2xl p-2"
          : "size-9 rounded-xl p-1.5";
  return (
    <span
      className={cx(
        "kf-3d-coin relative inline-flex shrink-0 items-center justify-center bg-gradient-to-b from-[#2B8BFF] via-[#0A68F4] to-[#074BB3]",
        box,
      )}
      aria-hidden
    >
      <span className="pointer-events-none absolute inset-x-1 top-0.5 h-1/3 rounded-full bg-white/30 blur-[1px]" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon.svg" alt="" className="relative size-full rounded-[4px] object-contain" />
    </span>
  );
}

/** Button-style 3D Loading Pill Kasfolio. */
export function KasfolioLoadingPill({
  label = "Memuat Kasfolio...",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cx(
        "btn-loading-3d inline-flex items-center gap-3 rounded-2xl border border-primary/25 border-b-[3px] border-b-[#074BB3]/40 bg-white/95 px-4 py-2.5 shadow-[0_12px_32px_rgba(10,104,244,0.18)] backdrop-blur-md",
        className,
      )}
    >
      <KasfolioLogo3D size="sm" />
      <div className="min-w-0 text-left">
        <div className="text-xs font-extrabold tracking-tight text-[#0F172A]">{label}</div>
        <div className="mt-0.5 flex items-center gap-1 text-[10px] font-bold text-primary">
          <span>Kasfolio sedang memproses</span>
          <span className="inline-flex gap-0.5" aria-hidden>
            <span className="size-1 rounded-full bg-primary animate-bounce [animation-delay:0ms]" />
            <span className="size-1 rounded-full bg-primary animate-bounce [animation-delay:140ms]" />
            <span className="size-1 rounded-full bg-primary animate-bounce [animation-delay:280ms]" />
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * Loader navigasi global yang menampilkan top bar cahaya + 3D Kasfolio Loading Pill
 * setiap kali pengguna berpindah menu yang membutuhkan waktu pemuatan server.
 */
export function RouteTransitionLoader() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams.toString()}`;

  const [visible, setVisible] = useState(false);
  const [label, setLabel] = useState("Memuat halaman...");
  const delayTimer = useRef<number | null>(null);
  const safetyTimer = useRef<number | null>(null);

  const clearTimers = () => {
    if (delayTimer.current !== null) {
      window.clearTimeout(delayTimer.current);
      delayTimer.current = null;
    }
    if (safetyTimer.current !== null) {
      window.clearTimeout(safetyTimer.current);
      safetyTimer.current = null;
    }
  };

  // Bersihkan loader begitu URL / query selesai berubah
  useEffect(() => {
    clearTimers();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVisible(false);
  }, [routeKey]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const rawHref = anchor.getAttribute("href") ?? "";
      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("tel:")) return;

      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      if (url.pathname.startsWith("/api/")) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;

      clearTimers();
      setLabel(labelForHref(url.pathname));
      // Tunda 90ms agar perpindahan yang sudah ter-cache instan tidak berkedip
      delayTimer.current = window.setTimeout(() => {
        setVisible(true);
      }, 90);
      // Pengaman jika navigasi dibatalkan oleh konfirmasi form / jaringan lambat
      safetyTimer.current = window.setTimeout(() => {
        setVisible(false);
      }, 6500);
    };

    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      clearTimers();
    };
  }, []);

  if (!visible || typeof document === "undefined") return null;

  return createPortal(
    <>
      {/* Top glowing progress bar */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[105] h-[3px] overflow-hidden bg-primary/15">
        <div className="kf-top-bar-track h-full w-1/2 rounded-full bg-gradient-to-r from-primary via-[#38BDF8] to-primary shadow-[0_0_12px_rgba(10,104,244,0.65)]" />
      </div>

      {/* Floating 3D Kasfolio Loading Pill */}
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[105] flex justify-center px-4 md:bottom-7">
        <KasfolioLoadingPill label={label} className="animate-sheet-up" />
      </div>
    </>,
    document.body,
  );
}
