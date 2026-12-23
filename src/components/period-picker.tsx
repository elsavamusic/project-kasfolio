"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { cx } from "./ui";

export type ActiveMonthItem = {
  year: number;
  month: number;
  key: string;
  label: string;
  shortLabel: string;
  count: number;
};

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const FULL_MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

function buildHref(ws: string | undefined, key?: string) {
  const p = new URLSearchParams();
  if (ws) p.set("ws", ws);
  if (key) p.set("bulan", key);
  const s = p.toString();
  return s ? `/?${s}` : "/";
}

/**
 * Pemilih periode Bulan & Tahun modern untuk Beranda.
 * Mendukung lompat cepat ke tahun/bulan mana saja dalam 2 ketukan + chip "Bulan Ada Data" 1-ketuk.
 */
export function PeriodPicker({
  year,
  month,
  currentYear,
  currentMonth,
  workspaceId,
  activeMonths,
}: {
  year: number;
  month: number;
  currentYear: number;
  currentMonth: number;
  workspaceId?: string;
  activeMonths: ActiveMonthItem[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(year);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const activeKey = `${year}-${String(month).padStart(2, "0")}`;
  const isCurrent = year === currentYear && month === currentMonth;
  const prevKey = month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, "0")}`;
  const nextKey = month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, "0")}`;

  const dataMap = useMemo(() => new Map(activeMonths.map((m) => [m.key, m.count])), [activeMonths]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function go(key?: string) {
    setOpen(false);
    router.push(buildHref(workspaceId, key));
  }

  const pickerBody = (
    <div className="space-y-4">
      {/* Header Tahun */}
      <div className="flex items-center justify-between rounded-2xl border border-line bg-surface px-2 py-1.5">
        <button
          type="button"
          onClick={() => setPickerYear((y) => y - 1)}
          aria-label="Tahun sebelumnya"
          className="flex size-[44px] md:size-9 items-center justify-center rounded-xl text-sm font-extrabold text-text transition hover:bg-card hover:text-primary active:scale-95"
        >
          ‹
        </button>
        <span className="text-base font-extrabold tracking-tight text-text">{pickerYear}</span>
        <button
          type="button"
          onClick={() => setPickerYear((y) => y + 1)}
          aria-label="Tahun berikutnya"
          className="flex size-[44px] md:size-9 items-center justify-center rounded-xl text-sm font-extrabold text-text transition hover:bg-card hover:text-primary active:scale-95"
        >
          ›
        </button>
      </div>

      {/* Grid 12 Bulan */}
      <div className="grid grid-cols-3 gap-2">
        {SHORT_MONTHS.map((label, idx) => {
          const m = idx + 1;
          const key = `${pickerYear}-${String(m).padStart(2, "0")}`;
          const selected = key === activeKey;
          const txCount = dataMap.get(key) ?? 0;
          const isNow = pickerYear === currentYear && m === currentMonth;
          return (
            <button
              key={key}
              type="button"
              onClick={() => go(key)}
              className={cx(
                "relative flex flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-xs font-bold transition active:scale-95 max-md:min-h-[44px]",
                selected
                  ? "border-primary bg-gradient-to-b from-[#1E82FF] to-primary text-white shadow-[0_4px_12px_rgba(10,104,244,0.28)]"
                  : txCount > 0
                    ? "border-primary/25 bg-primary-soft/50 text-text hover:border-primary hover:bg-primary-soft"
                    : "border-line bg-surface/60 text-muted hover:border-primary/30 hover:bg-card hover:text-text",
              )}
            >
              <span>{label}</span>
              {txCount > 0 ? (
                <span className={cx("mt-0.5 text-[10px] font-semibold", selected ? "text-white/90" : "text-primary")}>
                  {txCount} tx
                </span>
              ) : isNow ? (
                <span className={cx("mt-0.5 text-[10px] font-semibold", selected ? "text-white/90" : "text-muted")}>
                  Bulan ini
                </span>
              ) : (
                <span className="mt-0.5 text-[10px] opacity-40">—</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Lompat Cepat ke Bulan yang Punya Data */}
      {activeMonths.length > 0 && (
        <div className="space-y-1.5 border-t border-line pt-3">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-muted">
            Bulan dengan transaksi ({activeMonths.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {activeMonths.slice(0, 6).map((am) => (
              <button
                key={am.key}
                type="button"
                onClick={() => go(am.key)}
                className={cx(
                  "rounded-full border px-2.5 py-1 text-[11px] font-bold transition max-md:min-h-[44px]",
                  am.key === activeKey
                    ? "border-primary bg-primary text-white"
                    : "border-primary/25 bg-primary-soft/60 text-primary hover:bg-primary hover:text-white",
                )}
              >
                {am.shortLabel} · {am.count}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Footer Cepat ke Bulan Ini */}
      {!isCurrent && (
        <button
          type="button"
          onClick={() => go(undefined)}
          className="w-full rounded-xl border border-line bg-surface py-2.5 text-xs font-bold text-primary transition hover:border-primary/40 hover:bg-primary-soft max-md:min-h-[44px]"
        >
          ↺ Kembali ke Bulan Ini ({FULL_MONTHS[currentMonth - 1]} {currentYear})
        </button>
      )}
    </div>
  );

  return (
    <div ref={rootRef} className="relative inline-flex flex-wrap items-center gap-2">
      <div className="inline-flex items-center rounded-2xl border border-line border-b-[3px] border-b-[#CBD5E1] bg-card p-1 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
        <button
          type="button"
          onClick={() => go(prevKey)}
          aria-label="Bulan sebelumnya"
          className="inline-flex size-[44px] md:size-8 items-center justify-center rounded-xl text-sm font-bold text-muted outline-none transition hover:bg-surface hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/30 active:scale-95"
        >
          ‹
        </button>

        <button
          type="button"
          onClick={() => {
            if (!open) setPickerYear(year);
            setOpen((v) => !v);
          }}
          aria-expanded={open}
          className="inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-extrabold text-text outline-none transition hover:bg-primary-soft/70 hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/30 sm:text-sm max-md:min-h-[44px]"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="text-primary" aria-hidden>
            <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
            <line x1="16" x2="16" y1="2" y2="6" />
            <line x1="8" x2="8" y1="2" y2="6" />
            <line x1="3" x2="21" y1="10" y2="10" />
          </svg>
          <span>{FULL_MONTHS[month - 1]} {year}</span>
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
            className={cx("text-muted transition-transform duration-200", open && "rotate-180 text-primary")}
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => go(nextKey)}
          aria-label="Bulan berikutnya"
          className="inline-flex size-[44px] md:size-8 items-center justify-center rounded-xl text-sm font-bold text-muted outline-none transition hover:bg-surface hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/30 active:scale-95"
        >
          ›
        </button>
      </div>

      {!isCurrent && (
        <button
          type="button"
          onClick={() => go(undefined)}
          className="rounded-xl border border-primary/25 bg-primary-soft px-3 py-2 text-xs font-bold text-primary transition hover:bg-primary hover:text-white max-md:min-h-[44px]"
        >
          Bulan ini
        </button>
      )}

      {open && (
        <>
          {/* Mobile: Centered Modal */}
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px] animate-fade-in sm:hidden"
            onClick={() => setOpen(false)}
          >
            <div
              className="w-full max-w-sm rounded-3xl border border-line bg-card p-5 shadow-2xl animate-sheet-up"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="text-sm font-extrabold text-text">Pilih Bulan &amp; Tahun</div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Tutup pemilih periode"
                  className="inline-flex size-[44px] md:size-8 items-center justify-center rounded-full bg-surface text-xs font-bold text-muted"
                >
                  ✕
                </button>
              </div>
              {pickerBody}
            </div>
          </div>

          {/* Desktop: Sleek Floating Popover */}
          <div className="hidden sm:block absolute left-0 top-full z-50 mt-2 w-[320px] rounded-2xl border border-line bg-card p-4 shadow-[0_16px_42px_rgba(15,23,42,0.14)] animate-page-in">
            {pickerBody}
          </div>
        </>
      )}
    </div>
  );
}
