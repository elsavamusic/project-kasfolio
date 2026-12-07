"use client";
import Link from "next/link";
import { useState } from "react";
import { formatRupiah } from "@/lib/money";
import { formatDateId, toLocalTimeString } from "@/lib/dates";
import { Card, Dot, Empty, Money, TX_TYPE_LABEL, TxAmount, cx } from "./ui";

export type TrendPoint = {
  year: number;
  month: number;
  key: string;
  label: string;
  income: number;
  expense: number;
  net: number;
};

export type TopCategoryItem = {
  id: string;
  name: string;
  color: string;
  total: number;
};

export type RecentTxItem = {
  id: string;
  type: string;
  signed: number;
  occurredAt: string;
  description: string | null;
  walletName: string;
  categoryName: string | null;
  categoryColor: string | null;
  transferId: string | null;
  status: string;
};

function monthHref(ws: string | undefined, bulan: string) {
  const p = new URLSearchParams();
  if (ws) p.set("ws", ws);
  p.set("bulan", bulan);
  return `/?${p.toString()}`;
}

export function CashflowTrendChart({
  data,
  activeKey,
  workspaceId,
}: {
  data: TrendPoint[];
  activeKey: string;
  workspaceId?: string;
}) {
  const [mode, setMode] = useState<"inout" | "net">("inout");
  const [selectedKey, setSelectedKey] = useState<string>(activeKey);
  const focused = data.find((d) => d.key === selectedKey) ?? data[data.length - 1];

  const maxInOut = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]));
  const maxNet = Math.max(1, ...data.map((d) => Math.abs(d.net)));

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-text">Tren Arus Kas 6 Bulan</h2>
          <p className="mt-0.5 text-[13px] text-muted">Ketuk bulan untuk detail, klik nama bulan untuk pindah periode.</p>
        </div>
        <div className="inline-flex rounded-xl border border-line bg-surface p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setMode("inout")}
            className={cx("rounded-lg px-3 py-1.5 transition", mode === "inout" ? "bg-card text-text shadow-xs" : "text-muted")}
          >
            Masuk vs Keluar
          </button>
          <button
            type="button"
            onClick={() => setMode("net")}
            className={cx("rounded-lg px-3 py-1.5 transition", mode === "net" ? "bg-card text-text shadow-xs" : "text-muted")}
          >
            Arus Bersih
          </button>
        </div>
      </div>

      {focused && (
        <div className="grid grid-cols-3 gap-3 rounded-xl bg-surface p-3.5 text-[13px]">
          <div>
            <div className="text-xs font-medium text-muted">Pemasukan ({focused.label})</div>
            <div className="mt-1 text-sm font-bold text-income" data-amount>
              <Money value={focused.income} />
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-muted">Pengeluaran ({focused.label})</div>
            <div className="mt-1 text-sm font-bold text-expense" data-amount>
              <Money value={focused.expense} />
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-muted">Arus Bersih</div>
            <div className={cx("mt-1 text-sm font-bold", focused.net >= 0 ? "text-income" : "text-expense")} data-amount>
              <Money value={focused.net} sign />
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-6 items-end gap-2 pt-2" style={{ height: 156 }}>
        {data.map((d) => {
          const isSelected = d.key === focused?.key;
          const isCurrent = d.key === activeKey;
          const incH = d.income > 0 ? Math.max(6, Math.round((d.income / maxInOut) * 112)) : 3;
          const expH = d.expense > 0 ? Math.max(6, Math.round((d.expense / maxInOut) * 112)) : 3;
          const netH = d.net !== 0 ? Math.max(8, Math.round((Math.abs(d.net) / maxNet) * 112)) : 3;

          return (
            <div
              key={d.key}
              onMouseEnter={() => setSelectedKey(d.key)}
              onClick={() => setSelectedKey(d.key)}
              className={cx(
                "flex h-full cursor-pointer flex-col items-center justify-end gap-1.5 rounded-xl px-1 py-1.5 transition",
                isSelected ? "bg-primary/8 ring-1 ring-primary/30" : "hover:bg-line/40",
              )}
            >
              <div className="flex h-[116px] w-full items-end justify-center gap-1">
                {mode === "inout" ? (
                  <>
                    <div
                      title={`Pemasukan ${d.label}: ${formatRupiah(d.income)}`}
                      className="w-3 rounded-t-md bg-income/85 transition-all duration-300 md:w-4"
                      style={{ height: incH }}
                    />
                    <div
                      title={`Pengeluaran ${d.label}: ${formatRupiah(d.expense)}`}
                      className="w-3 rounded-t-md bg-expense/80 transition-all duration-300 md:w-4"
                      style={{ height: expH }}
                    />
                  </>
                ) : (
                  <div
                    title={`Bersih ${d.label}: ${formatRupiah(d.net, { sign: true })}`}
                    className={cx(
                      "w-6 rounded-t-md transition-all duration-300 md:w-7",
                      d.net >= 0 ? "bg-income/85" : "bg-expense/80",
                    )}
                    style={{ height: netH }}
                  />
                )}
              </div>
              <Link
                href={monthHref(workspaceId, d.key)}
                className={cx(
                  "text-xs font-semibold hover:underline",
                  isCurrent ? "text-primary" : "text-muted",
                )}
              >
                {d.label}
              </Link>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between text-[11px] text-muted">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-xs bg-income/85" /> Pemasukan
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-xs bg-expense/80" /> Pengeluaran
          </span>
        </div>
        {focused && focused.key !== activeKey && (
          <Link href={monthHref(workspaceId, focused.key)} className="font-medium text-primary hover:underline">
            Buka {focused.label} {focused.year} →
          </Link>
        )}
      </div>
    </Card>
  );
}

export function InteractiveCategoryChart({
  items,
  workspaceId,
}: {
  items: TopCategoryItem[];
  workspaceId?: string;
}) {
  const [activeId, setActiveId] = useState<string | null>(items[0]?.id ?? null);
  const grandTotal = items.reduce((s, c) => s + c.total, 0);

  if (items.length === 0 || grandTotal <= 0) {
    return (
      <Card>
        <h2 className="mb-2 font-semibold">Komposisi Pengeluaran</h2>
        <Empty>Belum ada pengeluaran pada bulan ini.</Empty>
      </Card>
    );
  }

  const active = items.find((i) => i.id === activeId) ?? items[0];
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const segments = items.reduce<
    Array<TopCategoryItem & { pct: number; dash: number; offset: number }>
  >((acc, item) => {
    const pct = item.total / grandTotal;
    const dash = pct * circumference;
    const prev = acc[acc.length - 1];
    const offset = prev ? prev.offset + prev.dash : 0;
    acc.push({ ...item, pct, dash, offset });
    return acc;
  }, []);

  const catHref = (id: string) => {
    const p = new URLSearchParams();
    if (workspaceId) p.set("ws", workspaceId);
    p.set("kategori", id);
    return `/transaksi?${p.toString()}`;
  };

  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Komposisi Pengeluaran</h2>
        <span className="text-xs text-muted">Top {items.length} kategori</span>
      </div>

      <div className="flex flex-col items-center gap-4 sm:flex-row">
        <div className="relative flex shrink-0 items-center justify-center">
          <svg viewBox="0 0 120 120" className="size-32 -rotate-90" role="img" aria-label="Grafik kategori pengeluaran">
            <circle cx="60" cy="60" r={radius} fill="none" stroke="var(--border)" strokeWidth="14" />
            {segments.map((s) => (
              <circle
                key={s.id}
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke={s.color}
                strokeWidth={active?.id === s.id ? "17" : "13"}
                strokeDasharray={`${s.dash} ${circumference}`}
                strokeDashoffset={-s.offset}
                className="cursor-pointer transition-all duration-200"
                onMouseEnter={() => setActiveId(s.id)}
                onClick={() => setActiveId(s.id)}
              />
            ))}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
            <span className="max-w-[82px] truncate text-[11px] font-semibold text-muted">{active?.name}</span>
            <span className="text-base font-extrabold text-text">
              {active ? `${Math.round((active.total / grandTotal) * 100)}%` : "0%"}
            </span>
          </div>
        </div>

        <div className="w-full flex-1 space-y-2">
          {segments.map((c) => {
            const pct = Math.round(c.pct * 100);
            const isSel = active?.id === c.id;
            return (
              <Link
                key={c.id}
                href={catHref(c.id)}
                onMouseEnter={() => setActiveId(c.id)}
                className={cx(
                  "block rounded-xl px-2.5 py-1.5 transition",
                  isSel ? "bg-line/60" : "hover:bg-line/35",
                )}
              >
                <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    <Dot color={c.color} />
                    <span className="truncate font-medium">{c.name}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted" data-amount>
                    <Money value={c.total} className="font-semibold text-text" /> · {pct}%
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-line">
                  <div className="h-1.5 rounded-full transition-all" style={{ width: `${pct}%`, background: c.color }} />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </Card>
  );
}

export function RecentTransactionsPanel({
  items,
  tz,
  allHref,
}: {
  items: RecentTxItem[];
  tz: string;
  allHref: string;
}) {
  const [filter, setFilter] = useState<"all" | "income" | "expense" | "transfer">("all");
  const filtered = items.filter((t) => {
    if (filter === "all") return true;
    if (filter === "transfer") return Boolean(t.transferId);
    return t.type === filter;
  }).slice(0, 6);

  const tabs: Array<{ id: typeof filter; label: string }> = [
    { id: "all", label: "Semua" },
    { id: "expense", label: "Keluar" },
    { id: "income", label: "Masuk" },
    { id: "transfer", label: "Transfer" },
  ];

  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">Transaksi Terakhir</h2>
        <Link href={allHref} className="text-sm font-medium text-primary hover:underline">
          Semua →
        </Link>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={cx(
              "rounded-full border px-2.5 py-1 text-xs font-medium transition",
              filter === tab.id
                ? "border-primary bg-primary text-white"
                : "border-line bg-bg text-muted hover:text-text",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <Empty>Tidak ada transaksi pada filter ini.</Empty>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
          {filtered.map((t) => {
            const at = new Date(t.occurredAt);
            return (
              <li key={t.id}>
                <Link href={`/transaksi/${t.id}`} className="flex items-center gap-3 px-3.5 py-3 transition hover:bg-surface">
                  <Dot color={t.transferId ? "#64748B" : t.categoryColor} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-semibold text-text">
                      {t.description || t.categoryName || TX_TYPE_LABEL[t.type]}
                    </div>
                    <div className="mt-0.5 truncate text-[13px] text-muted">
                      {t.transferId ? "Transfer" : t.categoryName || TX_TYPE_LABEL[t.type]} · {t.walletName} ·{" "}
                      {formatDateId(at, tz, false)} {toLocalTimeString(at, tz)}
                    </div>
                  </div>
                  <div className="shrink-0 text-right text-[15px]" data-amount>
                    <TxAmount type={t.type} signed={t.signed} />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
