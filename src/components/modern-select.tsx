"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cx } from "./ui";

export type SelectOption = {
  value: string;
  label: string;
  group?: string;
  hint?: string;
  disabled?: boolean;
};

type Props = {
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  title?: string;
  compact?: boolean;
  searchable?: boolean;
  className?: string;
};

/**
 * Dropdown select modern pengganti native <select> agar tampil seragam, bersih,
 * nyaman dibaca & disentuh di Web Desktop maupun Android/iOS (tanpa panah ganda).
 */
export function ModernSelect({
  name,
  value,
  defaultValue = "",
  onChange,
  options,
  placeholder = "Pilih opsi...",
  required,
  disabled,
  ariaLabel,
  title,
  compact = false,
  searchable,
  className,
}: Props) {
  const isControlled = value !== undefined;
  const [internal, setInternal] = useState(defaultValue);
  const currentValue = isControlled ? value : internal;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [openUp, setOpenUp] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const listId = useId();

  const selected = useMemo(
    () => options.find((o) => o.value === currentValue),
    [options, currentValue],
  );

  const showSearch = searchable ?? options.length >= 8;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.group && o.group.toLowerCase().includes(q)) ||
        (o.hint && o.hint.toLowerCase().includes(q)),
    );
  }, [options, query]);

  const grouped = useMemo(() => {
    const sections: Array<{ group: string | null; items: SelectOption[] }> = [];
    const map = new Map<string | null, SelectOption[]>();
    for (const opt of filtered) {
      const key = opt.group ?? null;
      let list = map.get(key);
      if (!list) {
        list = [];
        map.set(key, list);
        sections.push({ group: key, items: list });
      }
      list.push(opt);
    }
    return sections;
  }, [filtered]);

  useEffect(() => {
    if (!open) return;
    // Cek ruang bawah layar pada desktop agar menu tidak terpotong di bawah viewport
    if (rootRef.current) {
      const rect = rootRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUp(spaceBelow < 270 && rect.top > 270);
    }
    const onDown = (e: MouseEvent) => {
      // Daftar versi HP dirender lewat portal di <body>, jadi harus ikut dianggap "di dalam".
      // Kalau tidak, ketukan pada pilihan menutup daftar sebelum pilihannya sempat tercatat.
      const target = e.target as Node;
      if (rootRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    if (showSearch) {
      setTimeout(() => searchRef.current?.focus(), 40);
    }
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, showSearch]);

  // Beri tahu form bahwa field ini berubah (menghapus pesan error field).
  const lastValue = useRef(currentValue);
  useEffect(() => {
    if (lastValue.current === currentValue) return;
    lastValue.current = currentValue;
    inputRef.current?.dispatchEvent(new Event("input", { bubbles: true }));
  }, [currentValue]);

  function selectValue(val: string) {
    if (!isControlled) setInternal(val);
    onChange?.(val);
    setOpen(false);
    setQuery("");
  }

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
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        onClick={() => {
          if (disabled) return;
          setOpen((v) => !v);
          setQuery("");
        }}
        className={cx(
          "flex w-full items-center justify-between gap-2 text-left outline-none transition",
          compact
            ? "min-h-[44px] rounded-xl border border-line bg-surface px-3 py-2 text-[13px] font-medium text-text hover:border-primary/40 focus:border-primary focus:bg-card focus:ring-2 focus:ring-primary/15"
            : "min-h-[48px] rounded-xl border border-line bg-surface px-3.5 py-3 text-[16px] font-medium text-text hover:border-primary/35 focus:border-primary focus:bg-card focus:ring-4 focus:ring-primary/12",
          open && "border-primary bg-card ring-4 ring-primary/12",
          disabled && "cursor-not-allowed opacity-55",
        )}
      >
        <span className={cx("min-w-0 flex-1 truncate", !selected && "text-muted/75")}>
          {selected ? selected.label : placeholder}
        </span>
        <svg
          width={compact ? "14" : "18"}
          height={compact ? "14" : "18"}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
          className={cx(
            "shrink-0 text-muted transition-transform duration-200",
            open && "rotate-180 text-primary",
          )}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <>
          {/* Mobile: Centered Floating Modal via Portal supaya tidak pernah tertutup elemen lain */}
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
              role="listbox"
              id={listId}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              className="flex max-h-[75dvh] w-full max-w-sm flex-col overflow-hidden rounded-3xl border border-line bg-card shadow-2xl animate-sheet-up"
            >
              <div className="flex items-center justify-between border-b border-line py-2 pl-4 pr-2">
                <span className="text-sm font-extrabold text-text">{title ?? ariaLabel ?? "Pilih Opsi"}</span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Tutup pilihan"
                  className="inline-flex size-[44px] items-center justify-center rounded-full bg-surface text-xs font-bold text-muted hover:bg-line hover:text-text"
                >
                  ✕
                </button>
              </div>
              {showSearch && (
                <div className="border-b border-line p-3">
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Cari pilihan..."
                    className="w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-[16px] text-text outline-none focus:border-primary focus:bg-card"
                  />
                </div>
              )}
              <div className="overflow-y-auto p-2">
                {grouped.length === 0 ? (
                  <div className="py-6 text-center text-xs text-muted">Pilihan tidak ditemukan.</div>
                ) : (
                  grouped.map((sec, idx) => (
                    <div key={sec.group ?? `sec-${idx}`} className={idx > 0 ? "mt-2 border-t border-line pt-2" : ""}>
                      {sec.group && (
                        <div className="px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-muted">
                          {sec.group}
                        </div>
                      )}
                      {sec.items.map((opt) => {
                        const active = opt.value === currentValue;
                        return (
                          <button
                            key={opt.value + opt.label}
                            type="button"
                            role="option"
                            aria-selected={active}
                            disabled={opt.disabled}
                            onClick={() => selectValue(opt.value)}
                            className={cx(
                              "flex w-full items-center justify-between gap-2 rounded-xl px-3 py-3 text-left text-[15px] transition min-h-[48px]",
                              active
                                ? "bg-primary-soft font-bold text-primary"
                                : "font-medium text-text hover:bg-surface active:bg-primary-soft/60",
                              opt.disabled && "cursor-not-allowed opacity-40",
                            )}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="truncate">{opt.label}</div>
                              {opt.hint && <div className="truncate text-[11px] font-normal text-muted">{opt.hint}</div>}
                            </div>
                            {active && (
                              <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-extrabold text-white">
                                ✓
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}

          {/* Desktop: Crisp Floating Popover Card */}
          <div
            role="listbox"
            id={listId}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            className={cx(
              "hidden sm:flex sm:flex-col",
              "absolute left-0 right-0 z-50 max-h-72 min-w-[200px] overflow-hidden rounded-2xl border border-line bg-card shadow-[0_14px_38px_rgba(15,23,42,0.14)] animate-page-in",
              openUp ? "bottom-full mb-1.5" : "top-full mt-1.5",
            )}
          >
            {showSearch && (
              <div className="border-b border-line p-2">
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Ketik untuk mencari..."
                  className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs text-text outline-none focus:border-primary focus:bg-card"
                />
              </div>
            )}
            <div className="overflow-y-auto p-1.5">
              {grouped.length === 0 ? (
                <div className="py-5 text-center text-xs text-muted">Pilihan tidak ditemukan.</div>
              ) : (
                grouped.map((sec, idx) => (
                  <div key={sec.group ?? `dsec-${idx}`} className={idx > 0 ? "mt-1.5 border-t border-line pt-1.5" : ""}>
                    {sec.group && (
                      <div className="px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-muted">
                        {sec.group}
                      </div>
                    )}
                    {sec.items.map((opt) => {
                      const active = opt.value === currentValue;
                      return (
                        <button
                          key={opt.value + opt.label}
                          type="button"
                          role="option"
                          aria-selected={active}
                          disabled={opt.disabled}
                          onClick={() => selectValue(opt.value)}
                          className={cx(
                            "flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-sm transition",
                            active
                              ? "bg-primary-soft font-bold text-primary"
                              : "font-medium text-text hover:bg-surface",
                            opt.disabled && "cursor-not-allowed opacity-40",
                          )}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="truncate">{opt.label}</div>
                            {opt.hint && <div className="truncate text-[11px] font-normal text-muted">{opt.hint}</div>}
                          </div>
                          {active && (
                            <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-extrabold text-white">
                              ✓
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
