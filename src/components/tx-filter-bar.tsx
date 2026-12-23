"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ModernDatePicker } from "./modern-date-picker";
import { ModernSelect } from "./modern-select";
import { cx } from "./ui";

type WalletOpt = { id: string; name: string; archivedAt: Date | null };
type CatOpt = {
  id: string;
  name: string;
  kind: string;
  children: Array<{ id: string; name: string }>;
};

type ActiveMonthOpt = { key: string; label: string; from: string; to: string; count: number };

type Props = {
  ws?: string;
  q?: string;
  wallet?: string;
  kategori?: string;
  jenis?: string;
  dari?: string;
  sampai?: string;
  activeMonths?: ActiveMonthOpt[];
  wallets: WalletOpt[];
  categories: CatOpt[];
};

const TYPE_PILLS = [
  { id: "", label: "Semua", icon: "✦", activeCls: "bg-gradient-to-b from-[#1E82FF] to-primary border-[#074BB3] text-white shadow-[0_4px_12px_rgba(10,104,244,0.28)]" },
  { id: "expense", label: "Pengeluaran", icon: "↗", activeCls: "bg-gradient-to-b from-[#F43F5E] to-expense border-[#B9123B] text-white shadow-[0_4px_12px_rgba(225,29,72,0.26)]" },
  { id: "income", label: "Pemasukan", icon: "↙", activeCls: "bg-gradient-to-b from-[#10B981] to-income border-[#047857] text-white shadow-[0_4px_12px_rgba(5,150,105,0.26)]" },
  { id: "transfer", label: "Transfer", icon: "⇄", activeCls: "bg-gradient-to-b from-[#3B82F6] to-[#1D4ED8] border-[#1E40AF] text-white shadow-[0_4px_12px_rgba(29,78,216,0.25)]" },
  { id: "refund", label: "Refund", icon: "↩", activeCls: "bg-gradient-to-b from-[#8B5CF6] to-[#6D28D9] border-[#5B21B6] text-white shadow-[0_4px_12px_rgba(109,40,217,0.25)]" },
  { id: "adjustment", label: "Penyesuaian", icon: "≈", activeCls: "bg-gradient-to-b from-[#475569] to-[#334155] border-[#1E293B] text-white shadow-[0_4px_12px_rgba(51,65,85,0.24)]" },
] as const;

function pad(n: number) {
  return String(n).padStart(2, "0");
}
function isoDate(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function getDatePresets() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const startThisMonth = new Date(y, m, 1);
  const endThisMonth = new Date(y, m + 1, 0);
  const startPrevMonth = new Date(y, m - 1, 1);
  const endPrevMonth = new Date(y, m, 0);
  const last7 = new Date(now);
  last7.setDate(now.getDate() - 6);
  const last30 = new Date(now);
  last30.setDate(now.getDate() - 29);

  return [
    { id: "this-month", label: "Bulan Ini", from: isoDate(startThisMonth), to: isoDate(endThisMonth) },
    { id: "prev-month", label: "Bulan Lalu", from: isoDate(startPrevMonth), to: isoDate(endPrevMonth) },
    { id: "7d", label: "7 Hari", from: isoDate(last7), to: isoDate(now) },
    { id: "30d", label: "30 Hari", from: isoDate(last30), to: isoDate(now) },
    { id: "all", label: "Semua Waktu", from: "", to: "" },
  ];
}

export function TxFilterBar({ ws, q = "", wallet = "", kategori = "", jenis = "", dari = "", sampai = "", activeMonths = [], wallets, categories }: Props) {
  const router = useRouter();
  const [searchText, setSearchText] = useState(q);
  const [walletVal, setWalletVal] = useState(wallet);
  const [catVal, setCatVal] = useState(kategori);
  const [typeVal, setTypeVal] = useState(jenis);
  const [fromVal, setFromVal] = useState(dari);
  const [toVal, setToVal] = useState(sampai);

  const advancedCount = [wallet, kategori, dari, sampai].filter(Boolean).length;
  const totalActiveCount = [q, wallet, kategori, jenis, dari, sampai].filter(Boolean).length;
  const [open, setOpen] = useState(advancedCount > 0);

  const presets = useMemo(() => getDatePresets(), []);

  const walletNameMap = useMemo(() => new Map(wallets.map((w) => [w.id, w.name])), [wallets]);
  const catNameMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of categories) {
      m.set(c.id, c.name);
      for (const ch of c.children) m.set(ch.id, ch.name);
    }
    return m;
  }, [categories]);

  function navigateWith(overrides: Partial<{ q: string; wallet: string; kategori: string; jenis: string; dari: string; sampai: string }>) {
    const next = {
      q: overrides.q !== undefined ? overrides.q : searchText,
      wallet: overrides.wallet !== undefined ? overrides.wallet : walletVal,
      kategori: overrides.kategori !== undefined ? overrides.kategori : catVal,
      jenis: overrides.jenis !== undefined ? overrides.jenis : typeVal,
      dari: overrides.dari !== undefined ? overrides.dari : fromVal,
      sampai: overrides.sampai !== undefined ? overrides.sampai : toVal,
    };
    const params = new URLSearchParams();
    if (ws) params.set("ws", ws);
    if (next.q.trim()) params.set("q", next.q.trim());
    if (next.wallet) params.set("wallet", next.wallet);
    if (next.kategori) params.set("kategori", next.kategori);
    if (next.jenis) params.set("jenis", next.jenis);
    if (next.dari) params.set("dari", next.dari);
    if (next.sampai) params.set("sampai", next.sampai);
    const qs = params.toString();
    router.push(qs ? `/transaksi?${qs}` : "/transaksi");
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    navigateWith({});
  }

  function resetAll() {
    setSearchText("");
    setWalletVal("");
    setCatVal("");
    setTypeVal("");
    setFromVal("");
    setToVal("");
    setOpen(false);
    router.push(ws ? `/transaksi?ws=${ws}` : "/transaksi");
  }

  return (
    <div className="mb-5 space-y-3">
      {/* Bar Pencarian + Tombol Filter Modern */}
      <form onSubmit={onSubmit} className="flex items-center gap-2">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-muted" aria-hidden>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
          </span>
          <input
            name="q"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Cari transaksi, toko, atau catatan..."
            className="w-full rounded-2xl border border-line bg-card min-h-[48px] py-3 pl-10 pr-11 text-[16px] text-text shadow-[0_2px_8px_rgba(15,23,42,0.03)] outline-none transition placeholder:text-muted/75 focus:border-primary focus:ring-4 focus:ring-primary/12"
          />
          {searchText && (
            <button
              type="button"
              onClick={() => {
                setSearchText("");
                navigateWith({ q: "" });
              }}
              aria-label="Hapus pencarian"
              className="absolute inset-y-0 right-0.5 my-auto flex size-[44px] items-center justify-center rounded-full text-xs font-bold text-muted hover:bg-line hover:text-text"
            >
              ✕
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className={cx(
            "inline-flex min-h-[48px] shrink-0 items-center gap-2 rounded-2xl border border-b-[3px] px-3.5 py-2.5 text-sm font-bold transition-all duration-150 active:translate-y-[2px] active:border-b",
            open || advancedCount > 0
              ? "border-primary/40 border-b-[#074BB3] bg-gradient-to-b from-[#1E82FF] to-primary text-white shadow-[0_4px_14px_rgba(10,104,244,0.28)]"
              : "border-line border-b-[#CBD5E1] bg-gradient-to-b from-white to-surface text-text hover:border-primary/40 hover:text-primary",
          )}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <line x1="4" x2="20" y1="6" y2="6" />
            <line x1="7" x2="17" y1="12" y2="12" />
            <line x1="10" x2="14" y1="18" y2="18" />
          </svg>
          <span className="hidden sm:inline">Filter</span>
          {advancedCount > 0 && (
            <span className="inline-flex size-5 items-center justify-center rounded-full bg-white text-[11px] font-extrabold text-primary">
              {advancedCount}
            </span>
          )}
        </button>

        <button
          type="submit"
          className="inline-flex min-h-[48px] shrink-0 items-center justify-center rounded-2xl border-b-[3px] border-[#074BB3] bg-gradient-to-b from-[#1E82FF] to-primary px-4 py-2.5 text-sm font-bold text-white shadow-[0_4px_14px_rgba(10,104,244,0.26)] transition-all duration-150 hover:-translate-y-0.5 active:translate-y-[2px] active:border-b-0"
        >
          Cari
        </button>
      </form>

      {/* Quick Filter Chips Jenis Transaksi + Lompat Bulan Ada Data (1-tap di Android & Desktop) */}
      <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
        {TYPE_PILLS.map((pill) => {
          const active = typeVal === pill.id;
          return (
            <button
              key={pill.id || "all"}
              type="button"
              onClick={() => {
                setTypeVal(pill.id);
                navigateWith({ jenis: pill.id });
              }}
              className={cx(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full border border-b-[2px] px-3.5 py-2 text-xs font-bold outline-none transition-all duration-150 focus-visible:ring-2 focus-visible:ring-primary/30 active:translate-y-[1px] max-md:min-h-[44px]",
                active
                  ? pill.activeCls
                  : "border-line border-b-[#CBD5E1] bg-card text-muted hover:border-primary/40 hover:bg-primary-soft/50 hover:text-primary",
              )}
            >
              <span aria-hidden>{pill.icon}</span>
              <span>{pill.label}</span>
            </button>
          );
        })}
      </div>

      {/* Lompat Cepat Bulan dengan Transaksi (mis. hasil Impor Mutasi BCA Agustus 2025) */}
      {activeMonths.length > 0 && (
        <div className="no-scrollbar -mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-0.5 md:mx-0 md:flex-wrap md:px-0">
          <span className="shrink-0 text-[11px] font-bold text-muted">Periode:</span>
          <button
            type="button"
            onClick={() => {
              setFromVal("");
              setToVal("");
              navigateWith({ dari: "", sampai: "" });
            }}
            className={cx(
              "shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold transition max-md:min-h-[44px]",
              !fromVal && !toVal
                ? "border-primary bg-primary-soft text-primary"
                : "border-line bg-surface text-muted hover:border-primary/40 hover:text-text",
            )}
          >
            Semua
          </button>
          {activeMonths.slice(0, 8).map((m) => {
            const isSel = fromVal === m.from && toVal === m.to;
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => {
                  setFromVal(m.from);
                  setToVal(m.to);
                  navigateWith({ dari: m.from, sampai: m.to });
                }}
                className={cx(
                  "shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold transition max-md:min-h-[44px]",
                  isSel
                    ? "border-primary bg-primary text-white shadow-xs"
                    : "border-line bg-card text-text hover:border-primary/40 hover:bg-primary-soft/50 hover:text-primary",
                )}
              >
                {m.label} <span className={cx("ml-0.5", isSel ? "text-white/85" : "text-muted")}>({m.count})</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Panel Filter Lanjutan (Periode Cepat + Wallet + Kategori + Rentang Tanggal) */}
      {open && (
        <div className="animate-page-in space-y-4 rounded-2xl border border-line bg-card p-4 shadow-[0_8px_24px_rgba(15,23,42,0.06)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-extrabold text-text">Filter Lanjutan</div>
              <div className="text-xs text-muted">Pilih periode cepat atau saring berdasarkan wallet &amp; kategori</div>
            </div>
            {totalActiveCount > 0 && (
              <button
                type="button"
                onClick={resetAll}
                className="rounded-full border border-expense/25 bg-[#FFF1F2] px-3 py-1 text-xs font-bold text-expense transition hover:bg-expense hover:text-white max-md:min-h-[44px]"
              >
                ↺ Reset semua
              </button>
            )}
          </div>

          {/* Preset Periode 1-Ketuk */}
          <div>
            <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted">Periode Cepat</div>
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap">
              {presets.map((p) => {
                const isSelected = fromVal === p.from && toVal === p.to && (p.from !== "" || (!fromVal && !toVal));
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setFromVal(p.from);
                      setToVal(p.to);
                    }}
                    className={cx(
                      "shrink-0 rounded-xl border px-3 py-1.5 text-xs font-bold transition max-md:min-h-[44px]",
                      isSelected
                        ? "border-primary bg-primary-soft text-primary"
                        : "border-line bg-surface text-muted hover:border-primary/40 hover:text-text",
                    )}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Grid Pilihan Filter */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="block">
              <span className="mb-1 block text-xs font-bold text-muted">Wallet</span>
              <ModernSelect
                title="Filter Wallet"
                value={walletVal}
                onChange={setWalletVal}
                placeholder="Semua wallet"
                options={[
                  { value: "", label: "Semua wallet" },
                  ...wallets.map((w) => ({
                    value: w.id,
                    label: `${w.name}${w.archivedAt ? " (diarsip)" : ""}`,
                  })),
                ]}
              />
            </div>

            <div className="block">
              <span className="mb-1 block text-xs font-bold text-muted">Kategori</span>
              <ModernSelect
                title="Filter Kategori"
                value={catVal}
                onChange={setCatVal}
                placeholder="Semua kategori"
                options={[
                  { value: "", label: "Semua kategori" },
                  ...categories.flatMap((c) => {
                    const group = `${c.name} (${c.kind === "income" ? "Masuk" : "Keluar"})`;
                    return [
                      { value: c.id, label: `${c.name} (semua)`, group },
                      ...c.children.map((k) => ({ value: k.id, label: `— ${k.name}`, group })),
                    ];
                  }),
                ]}
              />
            </div>

            <div className="block">
              <span className="mb-1 block text-xs font-bold text-muted">Dari tanggal</span>
              <ModernDatePicker
                compact
                clearable
                title="Pilih Tanggal Mulai"
                placeholder="Semua tanggal"
                value={fromVal}
                onChange={setFromVal}
              />
            </div>

            <div className="block">
              <span className="mb-1 block text-xs font-bold text-muted">Sampai tanggal</span>
              <ModernDatePicker
                compact
                clearable
                title="Pilih Tanggal Akhir"
                placeholder="Semua tanggal"
                value={toVal}
                onChange={setToVal}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-3">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-xl border border-line bg-surface px-4 py-2.5 text-xs font-bold text-muted hover:text-text max-md:min-h-[44px]"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={() => navigateWith({})}
              className="rounded-xl border-b-[3px] border-[#074BB3] bg-gradient-to-b from-[#1E82FF] to-primary px-5 py-2.5 text-xs font-bold text-white shadow-[0_4px_14px_rgba(10,104,244,0.26)] transition hover:-translate-y-0.5 active:translate-y-[2px] active:border-b-0 max-md:min-h-[44px]"
            >
              ✓ Terapkan Filter
            </button>
          </div>
        </div>
      )}

      {/* Active Filter Chips yang bisa dihapus 1-ketuk */}
      {totalActiveCount > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {q && (
            <ActiveChip label={`Cari: "${q}"`} onRemove={() => { setSearchText(""); navigateWith({ q: "" }); }} />
          )}
          {wallet && (
            <ActiveChip label={`Wallet: ${walletNameMap.get(wallet) ?? "Dipilih"}`} onRemove={() => { setWalletVal(""); navigateWith({ wallet: "" }); }} />
          )}
          {kategori && (
            <ActiveChip label={`Kategori: ${catNameMap.get(kategori) ?? "Dipilih"}`} onRemove={() => { setCatVal(""); navigateWith({ kategori: "" }); }} />
          )}
          {(dari || sampai) && (
            <ActiveChip
              label={`Periode: ${dari || "Awal"} → ${sampai || "Sekarang"}`}
              onRemove={() => { setFromVal(""); setToVal(""); navigateWith({ dari: "", sampai: "" }); }}
            />
          )}
          <button type="button" onClick={resetAll} className="ml-1 text-xs font-bold text-primary hover:underline max-md:min-h-[44px]">
            Reset semua
          </button>
        </div>
      )}
    </div>
  );
}

function ActiveChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary-soft px-3 py-1 text-xs font-bold text-primary">
      <span>{label}</span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Hapus filter ${label}`}
        className="inline-flex size-4 items-center justify-center rounded-full bg-primary/15 text-[10px] max-md:-mr-2 max-md:size-[40px] max-md:bg-transparent max-md:text-sm hover:bg-primary hover:text-white"
      >
        ✕
      </button>
    </span>
  );
}
