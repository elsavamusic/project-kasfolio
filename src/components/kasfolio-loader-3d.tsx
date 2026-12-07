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
export function KasfolioLogo3D({ size = "md" }: { size?: "xs" | "sm" | "md" | "lg" | "xl" }) {
  const box =
    size === "xs"
      ? "size-5 rounded-md p-0.5"
      : size === "sm"
        ? "size-8 rounded-xl p-1"
        : size === "lg"
          ? "size-14 rounded-2xl p-2"
          : size === "xl"
            ? "size-16 rounded-3xl p-2.5"
            : "size-10 rounded-xl p-1.5";
  return (
    <span
      className={cx(
        "kf-3d-coin relative inline-flex shrink-0 items-center justify-center bg-gradient-to-b from-[#2B8BFF] via-[#0A68F4] to-[#074BB3]",
        box,
      )}
      aria-hidden
    >
      <span className="pointer-events-none absolute inset-x-1.5 top-1 h-1/3 rounded-full bg-white/30 blur-[1px]" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon.svg" alt="" className="relative size-full rounded-[6px] object-contain" />
    </span>
  );
}

/** Button-style 3D Loading Card Kasfolio berukuran besar, jelas, dan berada di tengah layar. */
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
        "btn-loading-3d flex w-full max-w-[310px] flex-col items-center gap-3.5 rounded-3xl border border-primary/25 border-b-[4px] border-b-[#074BB3]/40 bg-white/95 px-7 py-6 text-center shadow-[0_20px_54px_rgba(10,104,244,0.22)] backdrop-blur-md",
        className,
      )}
    >
      <KasfolioLogo3D size="xl" />
      <div className="space-y-1">
        <div className="text-base font-extrabold tracking-tight text-[#0F172A]">{label}</div>
        <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-primary">
          <span>Kasfolio sedang memproses</span>
          <span className="inline-flex gap-1" aria-hidden>
            <span className="size-1.5 rounded-full bg-primary animate-bounce [animation-delay:0ms]" />
            <span className="size-1.5 rounded-full bg-primary animate-bounce [animation-delay:140ms]" />
            <span className="size-1.5 rounded-full bg-primary animate-bounce [animation-delay:280ms]" />
          </span>
        </div>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-primary-soft">
        <div className="kf-top-bar-track h-full w-1/2 rounded-full bg-gradient-to-r from-primary via-[#38BDF8] to-primary" />
      </div>
    </div>
  );
}

/**
 * Loader navigasi global yang menampilkan top bar cahaya + 3D Kasfolio Loading Card
 * besar dan jelas di tengah layar saat pengguna berpindah menu.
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
      delayTimer.current = window.setTimeout(() => {
        setVisible(true);
      }, 80);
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

      {/* Centered Large 3D Kasfolio Loading Card */}
      <div className="pointer-events-none fixed inset-0 z-[105] flex items-center justify-center bg-white/55 px-4 backdrop-blur-[3px] animate-fade-in">
        <KasfolioLoadingPill label={label} className="animate-sheet-up" />
      </div>
    </>,
    document.body,
  );
}
