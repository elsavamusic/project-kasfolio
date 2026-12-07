"use client";
import { useEffect, useRef, useState } from "react";
import {
  easeOutQuinticBezier,
  getFinancialColor,
  type FinancialValueType,
} from "@/lib/financial-colors";

const ID_FORMATTER = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

function splitCurrencyParts(value: number, sign: boolean): { prefix: string; digits: string } {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  const abs = ID_FORMATTER.format(Math.abs(safe));
  if (safe < 0) return { prefix: "−Rp", digits: abs };
  if (sign && safe > 0) return { prefix: "+Rp", digits: abs };
  return { prefix: "Rp", digits: abs };
}

export type AnimatedCurrencyProps = {
  /** Nominal bilangan bulat dalam Rupiah. */
  value: number;
  /** Konteks finansial untuk pewarnaan global otomatis. */
  type?: FinancialValueType;
  /** Tampilkan tanda `+` untuk angka positif (tanda minus selalu tampil otomatis). */
  sign?: boolean;
  /** Aktifkan animasi rolling counter halus (default: true). */
  animate?: boolean;
  /** Durasi transisi dalam ms (rekomendasi 1200–1600 ms, default 1350 ms). */
  duration?: number;
  /** Tampilkan placeholder skeleton stabil saat data masih dimuat. */
  loading?: boolean;
  /** Nonaktifkan pewarnaan otomatis jika warna diatur oleh parent khusus. */
  inheritColor?: boolean;
  className?: string;
};

/**
 * Komponen angka Rupiah global dengan:
 * - Sistem warna finansial terpusat (`financialColors` + `getFinancialColor`).
 * - Animasi rolling counter slow-motion smooth (`cubic-bezier(0.22, 1, 0.36, 1)`, 1.350 ms).
 * - Format `id-ID` stabil dengan separator titik, minus sebelum `Rp`, `tabular-nums`, tanpa layout shift.
 * - Otomatis menghormati `prefers-reduced-motion` dan tidak re-animasi jika nilai tidak berubah.
 */
export function AnimatedCurrency({
  value,
  type = "balance",
  sign = false,
  animate = true,
  duration = 1350,
  loading = false,
  inheritColor = false,
  className,
}: AnimatedCurrencyProps) {
  const target = Number.isFinite(value) ? Math.round(value) : 0;
  const [display, setDisplay] = useState<number>(target);
  const currentRef = useRef<number>(target);
  const lastTargetRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (!animate || reducedMotion) {
      currentRef.current = target;
      lastTargetRef.current = target;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDisplay(target);
      return;
    }

    // Jika nilai target sama persis dengan target terakhir yang sudah dianimasikan, jangan ulang animasi.
    if (lastTargetRef.current === target) return;

    const isFirstMount = lastTargetRef.current === null;
    const from = isFirstMount ? 0 : currentRef.current;
    lastTargetRef.current = target;

    if (from === target) {
      currentRef.current = target;
      setDisplay(target);
      return;
    }

    const startTime = performance.now();
    const safeDuration = Math.max(300, Math.min(2000, duration));

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const rawProgress = Math.min(1, elapsed / safeDuration);
      const eased = easeOutQuinticBezier(rawProgress);
      const nextVal = rawProgress >= 1 ? target : Math.round(from + (target - from) * eased);

      if (nextVal !== currentRef.current) {
        currentRef.current = nextVal;
        setDisplay(nextVal);
      }

      if (rawProgress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
        currentRef.current = target;
        setDisplay(target);
      }
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [target, animate, duration]);

  const colorToken = getFinancialColor(type, target);

  if (loading) {
    return (
      <span
        aria-busy="true"
        className={`inline-block h-[1em] min-w-[6.5ch] animate-pulse rounded-md bg-line/70 align-middle ${className ?? ""}`.trim()}
      />
    );
  }

  // Gunakan tanda dari nilai akhir saat animasi berjalan agar simbol −Rp / +Rp tidak melompat-lompat.
  const shownValue = display === 0 && target !== 0 ? 0 : display;
  const { prefix, digits } = splitCurrencyParts(
    display === 0 && target < 0 ? -0 : shownValue,
    sign,
  );
  const finalPrefix =
    target < 0 ? "−Rp" : sign && target > 0 ? "+Rp" : prefix;

  return (
    <span
      className={`num inline-flex items-baseline whitespace-nowrap ${inheritColor ? "" : colorToken.text} ${className ?? ""}`.trim()}
    >
      <span className="shrink-0">{finalPrefix}</span>
      <span>{digits}</span>
    </span>
  );
}

/**
 * Komponen angka finansial statis (tanpa animasi rolling) dengan warna global konsisten.
 * Ideal untuk daftar transaksi panjang, baris rincian, atau teks inline.
 */
export function FinancialAmount({
  value,
  type = "balance",
  sign = false,
  animate = false,
  inheritColor = false,
  className,
}: Omit<AnimatedCurrencyProps, "loading">) {
  if (animate) {
    return (
      <AnimatedCurrency
        value={value}
        type={type}
        sign={sign}
        animate
        inheritColor={inheritColor}
        className={className}
      />
    );
  }
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  const { prefix, digits } = splitCurrencyParts(safe, sign);
  const colorToken = getFinancialColor(type, safe);
  return (
    <span
      className={`num inline-flex items-baseline whitespace-nowrap ${inheritColor ? "" : colorToken.text} ${className ?? ""}`.trim()}
    >
      <span className="shrink-0">{prefix}</span>
      <span>{digits}</span>
    </span>
  );
}
