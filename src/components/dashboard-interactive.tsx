"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { formatNominalInput, formatRupiah } from "@/lib/money";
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

/**
 * Barometer Kesehatan Arus Kas (semi-circle animated gauge ala fintech modern).
 * Jarum & busur bergerak mulus saat dimuat atau saat pindah buku/bulan.
 */
export function FinancialBarometer({
  income,
  expense,
  net,
  monthLabel,
}: {
  income: number;
  expense: number;
  net: number;
  monthLabel: string;
}) {
  const [mounted, setMounted] = useState(false);
  const [simOpen, setSimOpen] = useState(false);
  const [customSalary, setCustomSalary] = useState("");
  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const parsedCustomSalary = Number(customSalary.replace(/\D/g, "")) || 0;
  const isSimulated = parsedCustomSalary > 0;
  const activeIncome = isSimulated ? parsedCustomSalary : income;
  const activeNet = isSimulated ? activeIncome - expense : net;

  // Skor barometer 0..100: berdasarkan rasio simpan (net / income), dipetakan ke 0..100 agar responsif.
  const rawSavePct = activeIncome > 0 ? Math.round((activeNet / activeIncome) * 100) : expense > 0 ? -100 : 0;
  // Pemetaan skor visual: -50% → 5, 0% → 35, +20% → 62, +50% → 85, +75%+ → 98
  const score =
    activeIncome <= 0 && expense <= 0
      ? 50
      : Math.max(4, Math.min(98, Math.round(35 + rawSavePct * 0.85)));

  const status =
    activeIncome <= 0 && expense <= 0
      ? { label: "Belum ada data", tone: "bg-surface text-muted", color: "#64748B", hint: "Catat gaji/pemasukan & pengeluaran bulan ini atau buka Simulasi Gaji di bawah." }
      : rawSavePct >= 30
        ? { label: "Sangat Sehat", tone: "bg-[#ECFDF5] text-income", color: "#059669", hint: "Surplus kuat (>=30%)! Ruang tabungan, dana darurat, dan modal usaha sangat aman." }
        : rawSavePct >= 20
          ? { label: "Sehat & Ideal", tone: "bg-[#ECFDF5] text-income", color: "#059669", hint: "Sesuai standar sehat (nabung >=20% & pengeluaran <=80%). Pertahankan!" }
          : rawSavePct >= 10
            ? { label: "Cukup Stabil", tone: "bg-primary-soft text-primary", color: "#0A68F4", hint: "Arus kas positif, namun rasio tabungan masih di bawah target ideal 20%." }
            : rawSavePct >= 0
              ? { label: "Waspada Tipis", tone: "bg-[#FFFBEB] text-[#D97706]", color: "#F59E0B", hint: "Pengeluaran hampir menghabiskan pemasukan (>90%). Rem belanja konsumtif." }
              : { label: "Defisit · Perlu Rem", tone: "bg-[#FEF2F2] text-expense", color: "#E11D48", hint: "Pengeluaran lebih besar dari pemasukan. Segera cek pos terbesar di bawah." };

  const radius = 78;
  const semiCircumference = Math.PI * radius;
  const activeScore = mounted ? score : 0;
  const filledArc = (activeScore / 100) * semiCircumference;
  // Sudut jarum: -90deg (kiri / 0) sampai +90deg (kanan / 100)
  const needleAngle = -90 + (activeScore / 100) * 180;
  const expenseRatio = activeIncome > 0 ? Math.min(100, Math.round((expense / activeIncome) * 100)) : expense > 0 ? 100 : 0;

  // Indikator sehat 50 / 30 / 20 berdasarkan pemasukan/gaji aktif
  const safeMaxExpense = Math.round(activeIncome * 0.7); // Ideal pengeluaran <= 70% (maks sehat 80%)
  const idealNeeds50 = Math.round(activeIncome * 0.5);
  const idealWants30 = Math.round(activeIncome * 0.3);
  const idealSaving20 = Math.round(activeIncome * 0.2);
  const safeDailyBudget = Math.round(safeMaxExpense / 30);
  const savingGap = idealSaving20 - Math.max(0, activeNet);

  return (
    <Card className="mb-5 overflow-hidden">
      <div className="flex flex-col items-center gap-5 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col items-center">
          <div className="relative flex items-center justify-center">
            <svg viewBox="0 0 200 118" className="h-[126px] w-[216px]" role="img" aria-label={`Barometer kesehatan kas: ${status.label}`}>
              <defs>
                <linearGradient id="kasfolioGaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#E11D48" />
                  <stop offset="38%" stopColor="#F59E0B" />
                  <stop offset="70%" stopColor="#0A68F4" />
                  <stop offset="100%" stopColor="#059669" />
                </linearGradient>
              </defs>

              {/* Track busur latar */}
              <path
                d="M 22 100 A 78 78 0 0 1 178 100"
                fill="none"
                stroke="#E5EAF0"
                strokeWidth="15"
                strokeLinecap="round"
              />

              {/* Busur aktif bergerak mulus */}
              <path
                d="M 22 100 A 78 78 0 0 1 178 100"
                fill="none"
                stroke="url(#kasfolioGaugeGrad)"
                strokeWidth="15"
                strokeLinecap="round"
                strokeDasharray={`${filledArc} ${semiCircumference}`}
                style={{ transition: "stroke-dasharray 950ms cubic-bezier(0.22, 1, 0.36, 1)" }}
              />

              {/* Tanda skala */}
              <text x="16" y="114" fontSize="9" fontWeight="700" fill="#94A3B8">Defisit</text>
              <text x="155" y="114" fontSize="9" fontWeight="700" fill="#94A3B8">Surplus</text>

              {/* Jarum barometer bergerak */}
              <g
                style={{
                  transform: `rotate(${needleAngle}deg)`,
                  transformOrigin: "100px 100px",
                  transition: "transform 1050ms cubic-bezier(0.22, 1, 0.36, 1)",
                }}
              >
                <line x1="100" y1="100" x2="100" y2="33" stroke="#111827" strokeWidth="3.5" strokeLinecap="round" />
                <circle cx="100" cy="33" r="4.5" fill={status.color} />
                <circle cx="100" cy="33" r="7" fill={status.color} className="animate-dot-ripple" />
              </g>
              <circle cx="100" cy="100" r="8" fill="#111827" />
              <circle cx="100" cy="100" r="3.5" fill="#FFFFFF" />
            </svg>
          </div>
          <div className="-mt-1 text-center">
            <span className={cx("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold", status.tone)}>
              <span className="size-2 rounded-full animate-pulse" style={{ background: status.color }} />
              {status.label}
            </span>
          </div>
        </div>

        <div className="w-full flex-1 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-text">Barometer Kesehatan Kas · {monthLabel}</h2>
              <p className="mt-0.5 text-[13px] text-muted">{status.hint}</p>
            </div>
            <div className="text-right">
              <div className="text-xs font-semibold text-muted">Rasio Simpan</div>
              <div className={cx("text-xl font-extrabold num", rawSavePct >= 0 ? "text-income" : "text-expense")}>
                {activeIncome > 0 ? `${rawSavePct}%` : "—"}
              </div>
            </div>
          </div>

          {/* Progress barometer pengeluaran vs pemasukan */}
          <div className="space-y-1.5 rounded-2xl bg-surface p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-muted">Terpakai untuk pengeluaran ({expenseRatio}%)</span>
              <span className={cx("font-bold", activeNet >= 0 ? "text-income" : "text-expense")} data-amount>
                Sisa <Money value={activeNet} sign />
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-line">
              <div
                className="h-full rounded-full transition-all duration-1000 ease-out"
                style={{
                  width: `${mounted ? expenseRatio : 0}%`,
                  background:
                    expenseRatio > 85
                      ? "linear-gradient(90deg, #F59E0B, #E11D48)"
                      : expenseRatio > 70
                        ? "linear-gradient(90deg, #0A68F4, #F59E0B)"
                        : "linear-gradient(90deg, #0A68F4, #059669)",
                }}
              />
            </div>
            <div className="flex justify-between text-[11px] font-medium text-muted" data-amount>
              <span>Keluar: <Money value={expense} className="font-semibold text-text" /></span>
              <span>
                {isSimulated ? "Simulasi Gaji: " : "Masuk: "}
                <Money value={activeIncome} className="font-semibold text-text" />
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Panduan Arus Kas Sehat (50/30/20) & Simulasi Gaji vs Pengeluaran */}
      <div className="mt-4 border-t border-line pt-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-primary">
              Indikator Arus Kas Sehat (Aturan 50 / 30 / 20)
            </div>
            <p className="text-xs text-muted">
              {activeIncome > 0
                ? "Patokan batas pengeluaran aman & target tabungan dari pemasukan bulan ini."
                : "Masukkan simulasi gaji/omzet bulanan untuk melihat batas pengeluaran yang sehat."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSimOpen((v) => !v)}
            className="rounded-xl border border-line bg-surface px-3 py-1.5 text-xs font-bold text-primary transition hover:border-primary/40 hover:bg-primary-soft"
          >
            {simOpen ? "Tutup Simulasi" : isSimulated ? "Ubah Simulasi Gaji" : "Simulasi Gaji"}
          </button>
        </div>

        {simOpen && (
          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl border border-primary/25 bg-primary-soft/45 p-3 animate-page-in">
            <label className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-line bg-card px-3 py-2 text-xs">
              <span className="font-bold text-primary">Rp</span>
              <input
                inputMode="numeric"
                value={customSalary}
                onChange={(e) => setCustomSalary(formatNominalInput(e.target.value))}
                placeholder={`Gaji / target masuk (aktual: ${formatRupiah(income)})`}
                className="w-full bg-transparent text-sm font-bold text-text outline-none placeholder:font-normal placeholder:text-muted num"
              />
            </label>
            {[5_000_000, 7_500_000, 10_000_000, 15_000_000].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setCustomSalary(formatNominalInput(v))}
                className="rounded-full border border-line bg-card px-2.5 py-1.5 text-[11px] font-bold text-muted hover:border-primary/40 hover:text-primary"
              >
                {v / 1_000_000}jt
              </button>
            ))}
            {isSimulated && (
              <button
                type="button"
                onClick={() => setCustomSalary("")}
                className="rounded-full bg-card px-2.5 py-1.5 text-[11px] font-bold text-expense hover:bg-[#FEF2F2]"
              >
                Reset
              </button>
            )}
          </div>
        )}

        {activeIncome > 0 && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="rounded-2xl border border-line bg-surface p-3">
                <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-muted">
                  <span>Batas Aman Keluar (≤70%)</span>
                  <span
                    className={cx(
                      "rounded-full px-2 py-0.5 text-[10px] font-extrabold",
                      expense <= safeMaxExpense
                        ? "bg-[#ECFDF5] text-income"
                        : expense <= activeIncome * 0.85
                          ? "bg-[#FFFBEB] text-[#D97706]"
                          : "bg-[#FEF2F2] text-expense",
                    )}
                  >
                    {expense <= safeMaxExpense ? "Aman" : expense <= activeIncome * 0.85 ? "Ketat" : "Melebihi"}
                  </span>
                </div>
                <div className="mt-1 text-sm font-extrabold text-text" data-amount>
                  <Money value={safeMaxExpense} />
                </div>
                <div className="mt-0.5 text-[11px] text-muted" data-amount>
                  {expense <= safeMaxExpense
                    ? <>Sisa ruang <Money value={safeMaxExpense - expense} className="font-semibold text-income" /></>
                    : <>Lewat <Money value={expense - safeMaxExpense} className="font-semibold text-expense" /></>}
                </div>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-3">
                <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-muted">
                  <span>Target Tabungan (≥20%)</span>
                  <span
                    className={cx(
                      "rounded-full px-2 py-0.5 text-[10px] font-extrabold",
                      savingGap <= 0 ? "bg-[#ECFDF5] text-income" : "bg-[#FFFBEB] text-[#D97706]",
                    )}
                  >
                    {savingGap <= 0 ? "Tercapai" : "Belum"}
                  </span>
                </div>
                <div className="mt-1 text-sm font-extrabold text-income" data-amount>
                  <Money value={idealSaving20} />
                </div>
                <div className="mt-0.5 text-[11px] text-muted" data-amount>
                  {savingGap <= 0
                    ? <>Aktual surplus <Money value={activeNet} className="font-semibold text-income" /></>
                    : <>Kurang <Money value={savingGap} className="font-semibold text-[#D97706]" /> dari target</>}
                </div>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-3">
                <div className="text-[11px] font-semibold text-muted">Batas Belanja Harian Sehat</div>
                <div className="mt-1 text-sm font-extrabold text-primary" data-amount>
                  <Money value={safeDailyBudget} /> <span className="text-[11px] font-semibold text-muted">/ hari</span>
                </div>
                <div className="mt-0.5 text-[11px] text-muted">
                  Agar akhir bulan tetap surplus ≥ 20%
                </div>
              </div>
            </div>

            {/* Porsi Visual 50% Kebutuhan · 30% Gaya Hidup · 20% Tabungan */}
            <div className="rounded-2xl border border-line bg-card p-3">
              <div className="mb-2 flex h-2 w-full overflow-hidden rounded-full bg-line">
                <div className="bg-primary" style={{ width: "50%" }} />
                <div className="bg-[#F59E0B]" style={{ width: "30%" }} />
                <div className="bg-income" style={{ width: "20%" }} />
              </div>
              <div className="grid grid-cols-3 gap-2 text-[11px]" data-amount>
                <div className="min-w-0">
                  <span className="inline-block size-2 rounded-full bg-primary mr-1" />
                  <span className="font-semibold text-muted">50% Pokok</span>
                  <div className="truncate font-bold text-text"><Money value={idealNeeds50} /></div>
                </div>
                <div className="min-w-0">
                  <span className="inline-block size-2 rounded-full bg-[#F59E0B] mr-1" />
                  <span className="font-semibold text-muted">30% Gaya Hidup</span>
                  <div className="truncate font-bold text-text"><Money value={idealWants30} /></div>
                </div>
                <div className="min-w-0">
                  <span className="inline-block size-2 rounded-full bg-income mr-1" />
                  <span className="font-semibold text-muted">20% Tabungan</span>
                  <div className="truncate font-bold text-income"><Money value={idealSaving20} /></div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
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
  const [mode, setMode] = useState<"inout" | "curve" | "net">("inout");
  const [selectedKey, setSelectedKey] = useState<string>(activeKey);
  const focused = data.find((d) => d.key === selectedKey) ?? data[data.length - 1];

  const maxInOut = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]));
  const maxNet = Math.max(1, ...data.map((d) => Math.abs(d.net)));

  // Koordinat untuk Kurva Tren (SVG 320 x 130)
  const W = 320;
  const H = 124;
  const padX = 24;
  const padY = 16;
  const stepX = data.length > 1 ? (W - padX * 2) / (data.length - 1) : 0;
  const incPts = data.map((d, i) => ({
    x: padX + i * stepX,
    y: H - padY - (d.income / maxInOut) * (H - padY * 2),
    d,
  }));
  const expPts = data.map((d, i) => ({
    x: padX + i * stepX,
    y: H - padY - (d.expense / maxInOut) * (H - padY * 2),
    d,
  }));
  const poly = (pts: Array<{ x: number; y: number }>) => pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  const area = (pts: Array<{ x: number; y: number }>) =>
    pts.length ? `${poly(pts)} L ${pts[pts.length - 1].x.toFixed(1)} ${H - padY} L ${pts[0].x.toFixed(1)} ${H - padY} Z` : "";

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-text">Tren Arus Kas 6 Bulan</h2>
          <p className="mt-0.5 text-[13px] text-muted">Ketuk bulan untuk detail, klik nama bulan untuk pindah periode.</p>
        </div>
        <div className="inline-flex rounded-xl border border-line bg-surface p-1 text-xs font-semibold">
          {(
            [
              ["inout", "Batang"],
              ["curve", "Kurva"],
              ["net", "Bersih"],
            ] as const
          ).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setMode(id)}
              className={cx(
                "rounded-lg px-2.5 py-1.5 transition-all duration-200",
                mode === id ? "bg-primary text-white shadow-xs" : "text-muted hover:text-text",
              )}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {focused && (
        <div className="grid grid-cols-3 gap-2 rounded-xl bg-surface p-2.5 text-[12px] transition-all sm:gap-3 sm:p-3.5 sm:text-[13px]">
          <div className="min-w-0">
            <div className="truncate text-[11px] font-medium text-muted sm:text-xs">Masuk ({focused.label})</div>
            <div className="mt-1 truncate text-xs font-bold text-income sm:text-sm" data-amount>
              <Money value={focused.income} />
            </div>
          </div>
          <div className="min-w-0">
            <div className="truncate text-[11px] font-medium text-muted sm:text-xs">Keluar ({focused.label})</div>
            <div className="mt-1 truncate text-xs font-bold text-expense sm:text-sm" data-amount>
              <Money value={focused.expense} />
            </div>
          </div>
          <div className="min-w-0">
            <div className="truncate text-[11px] font-medium text-muted sm:text-xs">Arus Bersih</div>
            <div className={cx("mt-1 truncate text-xs font-bold sm:text-sm", focused.net >= 0 ? "text-income" : "text-expense")} data-amount>
              <Money value={focused.net} sign />
            </div>
          </div>
        </div>
      )}

      {mode === "curve" ? (
        <div className="space-y-2">
          <svg viewBox={`0 0 ${W} ${H}`} className="h-[156px] w-full overflow-visible" role="img" aria-label="Kurva tren pemasukan dan pengeluaran">
            <defs>
              <linearGradient id="incArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#059669" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#059669" stopOpacity="0.01" />
              </linearGradient>
              <linearGradient id="expArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#E11D48" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#E11D48" stopOpacity="0.01" />
              </linearGradient>
            </defs>
            {[0.25, 0.5, 0.75, 1].map((g) => {
              const y = H - padY - g * (H - padY * 2);
              return <line key={g} x1={padX} y1={y} x2={W - padX} y2={y} stroke="#E5EAF0" strokeDasharray="3 3" />;
            })}
            <path d={area(incPts)} fill="url(#incArea)" />
            <path d={area(expPts)} fill="url(#expArea)" />
            <path key="inc-line" d={poly(incPts)} fill="none" stroke="#059669" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="animate-line-draw" />
            <path key="exp-line" d={poly(expPts)} fill="none" stroke="#E11D48" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="animate-line-draw" />
            {incPts.map((p, idx) => {
              const ep = expPts[idx];
              const isSel = p.d.key === focused?.key;
              return (
                <g key={p.d.key} className="cursor-pointer" onMouseEnter={() => setSelectedKey(p.d.key)} onClick={() => setSelectedKey(p.d.key)}>
                  {isSel && (
                    <line x1={p.x} y1={padY} x2={p.x} y2={H - padY} stroke="#0A68F4" strokeWidth="1.5" strokeDasharray="3 3" />
                  )}
                  {isSel && <circle cx={p.x} cy={p.y} r="8" fill="#059669" className="animate-dot-ripple" />}
                  <circle cx={p.x} cy={p.y} r={isSel ? 5 : 3.5} fill="#059669" stroke="#FFFFFF" strokeWidth="2" />
                  <circle cx={ep.x} cy={ep.y} r={isSel ? 5 : 3.5} fill="#E11D48" stroke="#FFFFFF" strokeWidth="2" />
                </g>
              );
            })}
          </svg>
          <div className="grid grid-cols-6 text-center">
            {data.map((d) => (
              <Link
                key={d.key}
                href={monthHref(workspaceId, d.key)}
                onMouseEnter={() => setSelectedKey(d.key)}
                className={cx("text-xs font-semibold hover:underline", d.key === activeKey ? "text-primary" : "text-muted")}
              >
                {d.label}
              </Link>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-6 items-end gap-2 pt-2" style={{ height: 162 }}>
          {data.map((d, idx) => {
            const isSelected = d.key === focused?.key;
            const isCurrent = d.key === activeKey;
            const incH = d.income > 0 ? Math.max(8, Math.round((d.income / maxInOut) * 116)) : 4;
            const expH = d.expense > 0 ? Math.max(8, Math.round((d.expense / maxInOut) * 116)) : 4;
            const netH = d.net !== 0 ? Math.max(10, Math.round((Math.abs(d.net) / maxNet) * 116)) : 4;

            return (
              <div
                key={`${mode}-${d.key}`}
                onMouseEnter={() => setSelectedKey(d.key)}
                onClick={() => setSelectedKey(d.key)}
                className={cx(
                  "flex h-full cursor-pointer flex-col items-center justify-end gap-1.5 rounded-xl px-1 py-1.5 transition-all duration-200",
                  isSelected ? "bg-primary-soft/80 ring-1 ring-primary/35" : "hover:bg-surface",
                )}
              >
                <div className="flex h-[120px] w-full items-end justify-center gap-1">
                  {mode === "inout" ? (
                    <>
                      <div
                        title={`Pemasukan ${d.label}: ${formatRupiah(d.income)}`}
                        className="animate-bar-grow w-3 rounded-t-lg bg-gradient-to-t from-income to-[#34D399] shadow-xs transition-all duration-300 md:w-4"
                        style={{ height: incH, animationDelay: `${idx * 65}ms` }}
                      />
                      <div
                        title={`Pengeluaran ${d.label}: ${formatRupiah(d.expense)}`}
                        className="animate-bar-grow w-3 rounded-t-lg bg-gradient-to-t from-expense to-[#FB7185] shadow-xs transition-all duration-300 md:w-4"
                        style={{ height: expH, animationDelay: `${idx * 65 + 40}ms` }}
                      />
                    </>
                  ) : (
                    <div
                      title={`Bersih ${d.label}: ${formatRupiah(d.net, { sign: true })}`}
                      className={cx(
                        "animate-bar-grow w-6 rounded-t-lg shadow-xs transition-all duration-300 md:w-7",
                        d.net >= 0 ? "bg-gradient-to-t from-income to-[#34D399]" : "bg-gradient-to-t from-expense to-[#FB7185]",
                      )}
                      style={{ height: netH, animationDelay: `${idx * 65}ms` }}
                    />
                  )}
                </div>
                <Link
                  href={monthHref(workspaceId, d.key)}
                  className={cx("text-xs font-semibold hover:underline", isCurrent ? "text-primary" : "text-muted")}
                >
                  {d.label}
                </Link>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-muted">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-xs bg-income" /> Pemasukan
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-xs bg-expense" /> Pengeluaran
          </span>
        </div>
        {focused && focused.key !== activeKey && (
          <Link href={monthHref(workspaceId, focused.key)} className="font-bold text-primary hover:underline">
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
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const grandTotal = items.reduce((s, c) => s + c.total, 0);

  if (items.length === 0 || grandTotal <= 0) {
    return (
      <Card>
        <h2 className="mb-2 text-base font-bold text-text">Komposisi Pengeluaran</h2>
        <Empty>Belum ada pengeluaran pada bulan ini.</Empty>
      </Card>
    );
  }

  const active = items.find((i) => i.id === activeId) ?? items[0];
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const segments = items.reduce<Array<TopCategoryItem & { pct: number; dash: number; offset: number }>>((acc, item) => {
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
        <h2 className="text-base font-bold text-text">Komposisi Pengeluaran</h2>
        <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-semibold text-muted">Top {items.length} kategori</span>
      </div>

      <div className="flex flex-col items-center gap-4 sm:flex-row">
        <div className="relative flex shrink-0 items-center justify-center">
          <svg viewBox="0 0 120 120" className="size-36 -rotate-90" role="img" aria-label="Grafik kategori pengeluaran">
            <circle cx="60" cy="60" r={radius} fill="none" stroke="var(--border)" strokeWidth="14" />
            {segments.map((s) => {
              const isSel = active?.id === s.id;
              return (
                <circle
                  key={s.id}
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={isSel ? "18" : "13"}
                  strokeDasharray={`${mounted ? s.dash : 0} ${circumference}`}
                  strokeDashoffset={-s.offset}
                  className="cursor-pointer transition-all duration-700 ease-out"
                  style={isSel ? { filter: `drop-shadow(0 0 6px ${s.color}66)` } : undefined}
                  onMouseEnter={() => setActiveId(s.id)}
                  onClick={() => setActiveId(s.id)}
                />
              );
            })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
            <span className="max-w-[82px] truncate text-[11px] font-semibold text-muted">{active?.name}</span>
            <span className="text-lg font-extrabold text-text num">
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
                  "block rounded-xl px-2.5 py-2 transition-all duration-200",
                  isSel ? "bg-surface ring-1 ring-line" : "hover:bg-surface/70",
                )}
              >
                <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    <Dot color={c.color} />
                    <span className="truncate font-semibold text-text">{c.name}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted" data-amount>
                    <Money value={c.total} className="font-bold text-text" /> · {pct}%
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-line">
                  <div
                    className="h-2 rounded-full transition-all duration-700 ease-out"
                    style={{ width: `${mounted ? pct : 0}%`, background: c.color }}
                  />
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
  const filtered = items
    .filter((t) => {
      if (filter === "all") return true;
      if (filter === "transfer") return Boolean(t.transferId);
      return t.type === filter;
    })
    .slice(0, 6);

  const tabs: Array<{ id: typeof filter; label: string }> = [
    { id: "all", label: "Semua" },
    { id: "expense", label: "Keluar" },
    { id: "income", label: "Masuk" },
    { id: "transfer", label: "Transfer" },
  ];

  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-text">Transaksi Terakhir</h2>
        <Link href={allHref} className="text-sm font-bold text-primary hover:underline">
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
              "rounded-full border px-3 py-1.5 text-xs font-bold transition-all duration-200 active:scale-95",
              filter === tab.id
                ? "border-primary bg-primary text-white shadow-xs"
                : "border-line bg-surface text-muted hover:border-primary/35 hover:text-text",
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
