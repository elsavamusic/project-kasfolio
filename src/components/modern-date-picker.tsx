"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cx } from "./ui";

const FULL_MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const WEEKDAYS = ["Sn", "Sl", "Rb", "Km", "Jm", "Sb", "Mg"];

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function toIso(y: number, m: number, d: number) {
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

function parseIso(val?: string | null): { y: number; m: number; d: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((val ?? "").trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return { y, m: mo, d };
}

function formatDisplayDate(val?: string | null): string {
  const p = parseIso(val);
  if (!p) return "";
  return `${pad2(p.d)} ${SHORT_MONTHS[p.m - 1]} ${p.y}`;
}

function todayIso(): string {
  const now = new Date();
  return toIso(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

function yesterdayIso(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return toIso(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

function startOfMonthIso(): string {
  const now = new Date();
  return toIso(now.getFullYear(), now.getMonth() + 1, 1);
}

type Props = {
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (isoDate: string) => void;
  placeholder?: string;
  required?: boolean;
  clearable?: boolean;
  title?: string;
  ariaLabel?: string;
  compact?: boolean;
  className?: string;
};

/**
 * Date picker minimalis & modern pengganti native <input type="date">.
 * Nyaman disentuh di layar HP (modal tengah layar) maupun Desktop (popover bersih),
 * dengan format tanggal Indonesia yang jelas (mis. "07 Des 2026") dan pintasan Hari Ini / Kemarin.
 */
export function ModernDatePicker({
  name,
  value,
  defaultValue = "",
  onChange,
  placeholder = "Pilih tanggal",
  required,
  clearable = false,
  title = "Pilih Tanggal",
  ariaLabel,
  compact = false,
  className,
}: Props) {
  const isControlled = value !== undefined;
  const [internal, setInternal] = useState(defaultValue);
  const currentValue = isControlled ? value : internal;

  const [open, setOpen] = useState(false);
  const initialParsed = parseIso(currentValue);
  const now = new Date();
  const [viewYear, setViewYear] = useState(initialParsed?.y ?? now.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialParsed?.m ?? now.getMonth() + 1);
  const [openUp, setOpenUp] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const today = useMemo(() => todayIso(), []);

  useEffect(() => {
    if (!open) return;
    if (rootRef.current) {
      const rect = rootRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUp(spaceBelow < 330 && rect.top > 330);
    }
    const onDown = (e: MouseEvent) => {
      // Kalender versi HP ada di portal <body>: ketukan di dalamnya bukan "klik di luar".
      const target = e.target as Node;
      if (rootRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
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

  function openPicker() {
    if (!open) {
      const p = parseIso(currentValue);
      const refNow = new Date();
      setViewYear(p?.y ?? refNow.getFullYear());
      setViewMonth(p?.m ?? refNow.getMonth() + 1);
    }
    setOpen((v) => !v);
  }

  function pick(iso: string) {
    if (!isControlled) setInternal(iso);
    onChange?.(iso);
    setOpen(false);
    inputRef.current?.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function prevMonth() {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  // Bangun grid kalender (Senin = kolom 0 .. Minggu = kolom 6)
  const cells = useMemo(() => {
    const first = new Date(viewYear, viewMonth - 1, 1);
    const startOffset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
    const arr: Array<{ day: number; iso: string } | null> = [];
    for (let i = 0; i < startOffset; i++) arr.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      arr.push({ day: d, iso: toIso(viewYear, viewMonth, d) });
    }
    return arr;
  }, [viewYear, viewMonth]);

  const calendarContent = (
    <div className="space-y-3">
      {/* Header Bulan & Tahun */}
      <div className="flex items-center justify-between rounded-xl border border-line bg-surface px-1.5 py-1">
        <button
          type="button"
          onClick={prevMonth}
          aria-label="Bulan sebelumnya"
          className="flex size-[44px] items-center sm:size-8 justify-center rounded-lg text-sm font-extrabold text-text transition hover:bg-card hover:text-primary active:scale-95"
        >
          ‹
        </button>
        <div className="flex items-center gap-1.5 text-sm font-extrabold text-text">
          <span>{FULL_MONTHS[viewMonth - 1]}</span>
          <span className="text-primary">{viewYear}</span>
        </div>
        <button
          type="button"
          onClick={nextMonth}
          aria-label="Bulan berikutnya"
          className="flex size-[44px] items-center sm:size-8 justify-center rounded-lg text-sm font-extrabold text-text transition hover:bg-card hover:text-primary active:scale-95"
        >
          ›
        </button>
      </div>

      {/* Pintasan Cepat */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => pick(today)}
          className="rounded-full border border-primary/25 bg-primary-soft px-3 py-1 text-xs font-bold min-h-[44px] sm:min-h-[30px] text-primary transition hover:bg-primary hover:text-white"
        >
          Hari Ini
        </button>
        <button
          type="button"
          onClick={() => pick(yesterdayIso())}
          className="rounded-full border border-line bg-surface px-3 py-1 text-xs font-bold min-h-[44px] sm:min-h-[30px] text-muted transition hover:border-primary/40 hover:text-text"
        >
          Kemarin
        </button>
        <button
          type="button"
          onClick={() => pick(startOfMonthIso())}
          className="rounded-full border border-line bg-surface px-3 py-1 text-xs font-bold min-h-[44px] sm:min-h-[30px] text-muted transition hover:border-primary/40 hover:text-text"
        >
          Awal Bulan
        </button>
        {clearable && currentValue && (
          <button
            type="button"
            onClick={() => pick("")}
            className="ml-auto rounded-full px-2 py-1 text-xs font-bold min-h-[44px] sm:min-h-[30px] text-expense hover:bg-[#FEF2F2]"
          >
            Hapus
          </button>
        )}
      </div>

      {/* Nama Hari */}
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-muted">
        {WEEKDAYS.map((w) => (
          <div key={w} className="py-0.5">
            {w}
          </div>
        ))}
      </div>

      {/* Grid Tanggal */}
      <div className="grid grid-cols-7 gap-1">
        {cells.map((c, idx) => {
          if (!c) return <div key={`empty-${idx}`} />;
          const isSelected = c.iso === currentValue;
          const isToday = c.iso === today;
          return (
            <button
              key={c.iso}
              type="button"
              onClick={() => pick(c.iso)}
              className={cx(
                "flex h-[44px] w-full items-center justify-center rounded-xl text-sm sm:h-9 sm:text-xs font-bold transition active:scale-95",
                isSelected
                  ? "bg-gradient-to-b from-[#1E82FF] to-primary text-white shadow-[0_3px_10px_rgba(10,104,244,0.3)]"
                  : isToday
                    ? "border border-primary/40 bg-primary-soft/60 text-primary hover:bg-primary-soft"
                    : "text-text hover:bg-surface",
              )}
            >
              {c.day}
            </button>
          );
        })}
      </div>
    </div>
  );

  const formatted = formatDisplayDate(currentValue);

  return (
    <div ref={rootRef} className={cx("relative", className)}>
      {name && (
        <input
          type="text"
          name={name}
          value={currentValue}
          required={required}
          ref={inputRef}
          data-picker=""
          inputMode="none"
          tabIndex={-1}
          aria-hidden="true"
          onChange={() => {}}
          onFocus={() => buttonRef.current?.focus()}
          className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
        />
      )}

      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={ariaLabel ?? title}
        onClick={(e) => {
          e.preventDefault();
          openPicker();
        }}
        className={cx(
          "flex w-full items-center justify-between gap-2 text-left outline-none transition",
          compact
            ? "min-h-[48px] rounded-xl border border-line bg-surface px-3 py-2 text-[15px] font-bold text-[#0F172A] hover:border-primary/40 focus-visible:border-primary focus-visible:bg-card focus-visible:ring-4 focus-visible:ring-primary/12"
            : "min-h-[48px] rounded-xl border border-line bg-surface px-3.5 py-3 text-[15px] font-bold text-[#0F172A] hover:border-primary/40 focus-visible:border-primary focus-visible:bg-card focus-visible:ring-4 focus-visible:ring-primary/12",
          open && "border-primary bg-card ring-4 ring-primary/12",
        )}
      >
        <span className={cx("min-w-0 flex-1 truncate num", !formatted && "font-medium text-muted/75")}>
          {formatted || placeholder}
        </span>
        <svg
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
          className={cx("shrink-0 transition", open ? "text-primary" : "text-muted")}
        >
          <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
          <line x1="16" x2="16" y1="2" y2="6" />
          <line x1="8" x2="8" y1="2" y2="6" />
          <line x1="3" x2="21" y1="10" y2="10" />
        </svg>
      </button>

      {open && (
        <>
          {/* Mobile: Centered Minimalist Calendar Modal via Portal */}
          {typeof document !== "undefined" &&
            createPortal(
              <div
                ref={panelRef}
                className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px] animate-fade-in sm:hidden"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setOpen(false);
                }}
              >
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label={title}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  className="w-full max-w-sm rounded-3xl border border-line bg-card p-4 shadow-2xl animate-sheet-up"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-sm font-extrabold text-text">{title}</span>
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      aria-label="Tutup kalender"
                      className="inline-flex size-[44px] items-center justify-center rounded-full bg-surface text-xs font-bold text-muted"
                    >
                      ✕
                    </button>
                  </div>
                  {calendarContent}
                </div>
              </div>,
              document.body,
            )}

          {/* Desktop: Crisp Floating Calendar Popover */}
          <div
            role="dialog"
            aria-label={title}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            className={cx(
              "hidden sm:block",
              "absolute left-0 z-50 w-[292px] rounded-2xl border border-line bg-card p-4 shadow-[0_16px_42px_rgba(15,23,42,0.14)] animate-page-in",
              openUp ? "bottom-full mb-1.5" : "top-full mt-1.5",
            )}
          >
            {calendarContent}
          </div>
        </>
      )}
    </div>
  );
}
