"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { formatRupiah } from "@/lib/money";
import { formatDateId, toLocalTimeString } from "@/lib/dates";
import { financialColors, getFinancialColor } from "@/lib/financial-colors";
import { AnimatedCurrency, FinancialAmount } from "./financial-amount";
import { Card, Dot, Empty, TX_TYPE_LABEL, TxAmount, cx } from "./ui";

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

export type SourceBreakdown = {
  imported: { count: number; income: number; expense: number };
  manual: { count: number; income: number; expense: number };
};

/**
 * Barometer Kesehatan Arus Kas (semi-circle animated gauge ala fintech modern).
 * Menyimpan Target Gaji/Penghasilan Bulanan per akun dan melacak realisasi dari
 * Mutasi BCA/CSV maupun Catat Satuan/Scan Struk secara detail.
 */
export function FinancialBarometer({
  userId,
  income,
  expense,
  net,
  monthLabel,
  sourceBreakdown,
}: {
  userId?: string;
  income: number;
  expense: number;
  net: number;
  monthLabel: string;
  sourceBreakdown?: SourceBreakdown;
}) {
  const storageKey = `kasfolio:salary:${userId ?? "default"}`;
  const [mounted, setMounted] = useState(false);
  const [savedSalary, setSavedSalary] = useState<number>(0);
  const [salaryLabel, setSalaryLabel] = useState<string>("Target Gaji Bulanan");

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as { amount?: number; label?: string };
        if (parsed.amount && parsed.amount > 0) {
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setSavedSalary(parsed.amount);
        }
        if (parsed.label) setSalaryLabel(parsed.label);
      }
    } catch {}
    return () => cancelAnimationFrame(id);
  }, [storageKey]);

  // Basis perhitungan sehat: jika pemasukan aktual bulan ini sudah tercatat, gunakan aktual;
  // jika belum ada pemasukan masuk namun user sudah mengatur Target Gaji, gunakan Target Gaji sebagai acuan.
  const usingTargetAsBasis = income <= 0 && savedSalary > 0;
  const activeIncome = income > 0 ? income : savedSalary;
  const activeNet = usingTargetAsBasis ? activeIncome - expense : net;

  // Skor barometer 0..100: berdasarkan rasio simpan (net / income), dipetakan ke 0..100 agar responsif.
  const rawSavePct = activeIncome > 0 ? Math.round((activeNet / activeIncome) * 100) : expense > 0 ? -100 : 0;
  const score =
    activeIncome <= 0 && expense <= 0
      ? 50
      : Math.max(4, Math.min(98, Math.round(35 + rawSavePct * 0.85)));

  const status =
    activeIncome <= 0 && expense <= 0
      ? {
          label: "Belum ada data",
          tone: "bg-surface text-neutral",
          color: financialColors.neutral.hex,
          hint: "Atur target gaji bulanan di Menu, atau upload Mutasi BCA / catat transaksi pertamamu.",
        }
      : rawSavePct >= 30
        ? {
            label: "Sangat Sehat",
            tone: "bg-[#ECFDF5] text-income",
            color: financialColors.green.hex,
            hint: "Surplus kuat (>=30%)! Ruang tabungan, dana darurat, dan modal usaha sangat aman.",
          }
        : rawSavePct >= 20
          ? {
              label: "Sehat & Ideal",
              tone: "bg-[#ECFDF5] text-income",
              color: financialColors.green.hex,
              hint: "Sesuai standar sehat (nabung >=20% & pengeluaran <=80%). Pertahankan disiplin ini!",
            }
          : rawSavePct >= 10
            ? {
                label: "Cukup Stabil",
                tone: "bg-[#EFF6FF] text-transfer",
                color: financialColors.blue.hex,
                hint: "Arus kas masih positif, namun porsi tabungan masih di bawah target ideal 20%.",
              }
            : rawSavePct >= 0
              ? {
                  label: "Waspada Tipis",
                  tone: "bg-[#FFFBEB] text-[#D97706]",
                  color: "#F59E0B",
                  hint: "Pengeluaran hampir menghabiskan pemasukan (>90%). Evaluasi kategori terbesar di bawah.",
                }
              : {
                  label: "Defisit · Perlu Rem",
                  tone: "bg-[#FEF2F2] text-expense",
                  color: financialColors.red.hex,
                  hint: "Pengeluaran lebih besar dari pemasukan bulan ini. Segera cek pos pengeluaran terbesar.",
                };

  const radius = 78;
  const semiCircumference = Math.PI * radius;
  const activeScore = mounted ? score : 0;
  const filledArc = (activeScore / 100) * semiCircumference;
  const needleAngle = -90 + (activeScore / 100) * 180;
  const expenseRatio = activeIncome > 0 ? Math.min(100, Math.round((expense / activeIncome) * 100)) : expense > 0 ? 100 : 0;

  // Indikator sehat 50 / 30 / 20 berdasarkan pemasukan/gaji aktif
  const safeMaxExpense = Math.round(activeIncome * 0.7);
  const idealNeeds50 = Math.round(activeIncome * 0.5);
  const idealWants30 = Math.round(activeIncome * 0.3);
  const idealSaving20 = Math.round(activeIncome * 0.2);
  const safeDailyBudget = Math.round(safeMaxExpense / 30);
  const savingGap = idealSaving20 - Math.max(0, activeNet);
  const salaryRealizationPct = savedSalary > 0 ? Math.round((income / savedSalary) * 100) : null;
  const totalTrackedTx = (sourceBreakdown?.imported.count ?? 0) + (sourceBreakdown?.manual.count ?? 0);

  return (
    <Card className="mb-5 overflow-hidden">
      <div className="flex flex-col items-center gap-5 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col items-center">
          <div className="relative flex items-center justify-center">
            <svg viewBox="0 0 200 118" className="h-[126px] w-[216px]" role="img" aria-label={`Barometer kesehatan kas: ${status.label}`}>
              <defs>
                <linearGradient id="kasfolioGaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor={financialColors.red.hex} />
                  <stop offset="38%" stopColor="#F59E0B" />
                  <stop offset="70%" stopColor={financialColors.blue.hex} />
                  <stop offset="100%" stopColor={financialColors.green.hex} />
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
              <div
                className={cx(
                  "text-xl font-extrabold num",
                  activeIncome <= 0 ? "text-neutral" : getFinancialColor("balance", rawSavePct).text,
                )}
              >
                {activeIncome > 0 ? `${rawSavePct}%` : "—"}
              </div>
            </div>
          </div>

          {/* Progress barometer pengeluaran vs pemasukan */}
          <div className="space-y-1.5 rounded-2xl bg-surface p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-muted">Terpakai untuk pengeluaran ({expenseRatio}%)</span>
              <span className="font-bold" data-amount>
                <span className="text-muted">Sisa </span>
                <AnimatedCurrency value={activeNet} type="balance" sign />
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-line">
              <div
                className="h-full rounded-full transition-all duration-1000 ease-out"
                style={{
                  width: `${mounted ? expenseRatio : 0}%`,
                  background:
                    expenseRatio > 85
                      ? `linear-gradient(90deg, #F59E0B, ${financialColors.red.hex})`
                      : expenseRatio > 70
                        ? `linear-gradient(90deg, ${financialColors.blue.hex}, #F59E0B)`
                        : `linear-gradient(90deg, ${financialColors.blue.hex}, ${financialColors.green.hex})`,
                }}
              />
            </div>
            <div className="flex justify-between text-[11px] font-medium text-muted" data-amount>
              <span>Keluar: <AnimatedCurrency value={expense} type="expense" className="font-bold" /></span>
              <span>
                {usingTargetAsBasis ? "Acuan Target Gaji: " : "Masuk Aktual: "}
                <AnimatedCurrency value={activeIncome} type="income" className="font-bold" />
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Output Target Gaji & Sumber Pencatatan (pengaturan di Menu -> Target Gaji agar Beranda tetap bersih) */}
      <div className="mt-4 space-y-3.5 border-t border-line pt-4">
        {savedSalary > 0 ? (
          <div className="rounded-2xl border border-line bg-surface p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-extrabold text-[#0F172A]">{salaryLabel}</span>
                <span className="font-bold text-primary num" data-amount>{formatRupiah(savedSalary)}</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={cx(
                    "rounded-full px-2.5 py-0.5 text-[11px] font-extrabold",
                    (salaryRealizationPct ?? 0) >= 100
                      ? "bg-[#ECFDF5] text-income"
                      : (salaryRealizationPct ?? 0) > 0
                        ? "bg-primary-soft text-primary"
                        : "bg-card text-muted",
                  )}
                >
                  {(salaryRealizationPct ?? 0) >= 100
                    ? "Target Tercapai"
                    : (salaryRealizationPct ?? 0) > 0
                      ? `${salaryRealizationPct}% tercapai`
                      : "Belum ada pemasukan"}
                </span>
                <Link href="/target-gaji" className="text-[11px] font-bold text-primary hover:underline max-md:min-h-[44px] max-md:inline-flex max-md:items-center">
                  Ubah
                </Link>
              </div>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-line">
              <div
                className="h-full rounded-full bg-income transition-all duration-700"
                style={{ width: `${Math.min(100, salaryRealizationPct ?? 0)}%` }}
              />
            </div>
            <p className="text-xs leading-relaxed text-muted" data-amount>
              {income >= savedSalary ? (
                <>Pemasukan tercatat <b className="text-income">{formatRupiah(income)}</b> — melampaui target sebesar <b className="text-income">+{formatRupiah(income - savedSalary)}</b>.</>
              ) : income > 0 ? (
                <>Pemasukan tercatat <b className="text-[#0F172A]">{formatRupiah(income)}</b> dari target <b>{formatRupiah(savedSalary)}</b> (kurang <b className="text-primary">{formatRupiah(savedSalary - income)}</b> lagi).</>
              ) : (
                <>Belum ada pemasukan tercatat di <b>{monthLabel}</b>. Indikator 50/30/20 di bawah dihitung dari target gajimu.</>
              )}
            </p>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-dashed border-primary/30 bg-primary-soft/35 px-4 py-3 text-xs">
            <span className="text-muted">
              Ingin memantau realisasi gaji &amp; batas pengeluaran sehat otomatis?
            </span>
            <Link
              href="/target-gaji"
              className="shrink-0 font-bold text-primary hover:underline max-md:min-h-[44px] max-md:inline-flex max-md:items-center"
            >
              Atur Target Gaji di Menu →
            </Link>
          </div>
        )}

        {/* Sumber Pencatatan Bulan Ini: Impor Mutasi BCA/CSV vs Catat Satuan/Struk */}
        {sourceBreakdown && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="flex flex-col justify-between gap-2 rounded-2xl border border-line bg-card p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold text-text">Impor Mutasi Bulanan (BCA / CSV)</div>
                  <div className="text-[11px] text-muted">{sourceBreakdown.imported.count} transaksi tercatat bulan ini</div>
                </div>
                <Link href="/impor" className="shrink-0 rounded-lg bg-primary-soft px-2.5 py-1 text-[11px] font-bold text-primary hover:bg-primary hover:text-white max-md:min-h-[44px] max-md:inline-flex max-md:items-center">
                  + Impor
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-surface px-2.5 py-2 text-[11px]" data-amount>
                <div>
                  <span className="text-muted">Masuk</span>
                  <div className="font-extrabold"><AnimatedCurrency value={sourceBreakdown.imported.income} type="income" /></div>
                </div>
                <div>
                  <span className="text-muted">Keluar</span>
                  <div className="font-extrabold"><AnimatedCurrency value={sourceBreakdown.imported.expense} type="expense" /></div>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-2 rounded-2xl border border-line bg-card p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold text-text">Catat Satuan &amp; Scan Struk</div>
                  <div className="text-[11px] text-muted">{sourceBreakdown.manual.count} transaksi tercatat bulan ini</div>
                </div>
                <Link href="/struk" className="shrink-0 rounded-lg bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-bold text-income hover:bg-income hover:text-white max-md:min-h-[44px] max-md:inline-flex max-md:items-center">
                  + Struk
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-surface px-2.5 py-2 text-[11px]" data-amount>
                <div>
                  <span className="text-muted">Masuk</span>
                  <div className="font-extrabold"><AnimatedCurrency value={sourceBreakdown.manual.income} type="income" /></div>
                </div>
                <div>
                  <span className="text-muted">Keluar</span>
                  <div className="font-extrabold"><AnimatedCurrency value={sourceBreakdown.manual.expense} type="expense" /></div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Indikator Arus Kas Sehat 50 / 30 / 20 */}
        {activeIncome > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
              <span className="font-extrabold text-text">Panduan Arus Kas Sehat (Aturan 50 / 30 / 20)</span>
              <span className="text-[11px] text-muted">
                {usingTargetAsBasis ? "Dihitung dari Target Gaji" : `Dihitung dari ${totalTrackedTx} transaksi ${monthLabel}`}
              </span>
            </div>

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
                  <AnimatedCurrency value={safeMaxExpense} type="neutral" inheritColor />
                </div>
                <div className="mt-0.5 text-[11px] text-muted" data-amount>
                  {expense <= safeMaxExpense
                    ? <>Sisa ruang aman <FinancialAmount value={safeMaxExpense - expense} type="balance" className="font-semibold" /></>
                    : <>Lewat batas <FinancialAmount value={expense - safeMaxExpense} type="expense" className="font-semibold" /></>}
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
                <div className="mt-1 text-sm font-extrabold" data-amount>
                  <AnimatedCurrency value={idealSaving20} type="profit" />
                </div>
                <div className="mt-0.5 text-[11px] text-muted" data-amount>
                  {savingGap <= 0
                    ? <>Surplus aktual <FinancialAmount value={activeNet} type="profit" className="font-semibold" /></>
                    : <>Kurang <FinancialAmount value={savingGap} type="expense" className="font-semibold" /> dari target</>}
                </div>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-3">
                <div className="text-[11px] font-semibold text-muted">Batas Belanja Harian Sehat</div>
                <div className="mt-1 text-sm font-extrabold" data-amount>
                  <AnimatedCurrency value={safeDailyBudget} type="transfer" /> <span className="text-[11px] font-semibold text-muted">/ hari</span>
                </div>
                <div className="mt-0.5 text-[11px] text-muted">
                  Supaya akhir bulan tetap surplus ≥ 20%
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
                  <span className="mr-1 inline-block size-2 rounded-full bg-primary" />
                  <span className="font-semibold text-muted">50% Pokok</span>
                  <div className="truncate font-bold text-text"><AnimatedCurrency value={idealNeeds50} type="neutral" inheritColor /></div>
                </div>
                <div className="min-w-0">
                  <span className="mr-1 inline-block size-2 rounded-full bg-[#F59E0B]" />
                  <span className="font-semibold text-muted">30% Gaya Hidup</span>
                  <div className="truncate font-bold text-text"><AnimatedCurrency value={idealWants30} type="neutral" inheritColor /></div>
                </div>
                <div className="min-w-0">
                  <span className="mr-1 inline-block size-2 rounded-full bg-income" />
                  <span className="font-semibold text-muted">20% Tabungan</span>
                  <div className="truncate font-bold"><AnimatedCurrency value={idealSaving20} type="profit" /></div>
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
                "rounded-lg px-2.5 py-1.5 transition-all duration-200 max-md:min-h-[44px]",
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
            <div className="mt-1 truncate text-xs font-bold sm:text-sm" data-amount>
              <AnimatedCurrency value={focused.income} type="income" />
            </div>
          </div>
          <div className="min-w-0">
            <div className="truncate text-[11px] font-medium text-muted sm:text-xs">Keluar ({focused.label})</div>
            <div className="mt-1 truncate text-xs font-bold sm:text-sm" data-amount>
              <AnimatedCurrency value={focused.expense} type="expense" />
            </div>
          </div>
          <div className="min-w-0">
            <div className="truncate text-[11px] font-medium text-muted sm:text-xs">Arus Bersih</div>
            <div className="mt-1 truncate text-xs font-bold sm:text-sm" data-amount>
              <AnimatedCurrency value={focused.net} type="balance" sign />
            </div>
          </div>
        </div>
      )}

      {mode === "curve" ? (
        <div className="space-y-2">
          <svg viewBox={`0 0 ${W} ${H}`} className="h-[156px] w-full overflow-visible" role="img" aria-label="Kurva tren pemasukan dan pengeluaran">
            <defs>
              <linearGradient id="incArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={financialColors.green.hex} stopOpacity="0.24" />
                <stop offset="100%" stopColor={financialColors.green.hex} stopOpacity="0.01" />
              </linearGradient>
              <linearGradient id="expArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={financialColors.red.hex} stopOpacity="0.18" />
                <stop offset="100%" stopColor={financialColors.red.hex} stopOpacity="0.01" />
              </linearGradient>
            </defs>
            {[0.25, 0.5, 0.75, 1].map((g) => {
              const y = H - padY - g * (H - padY * 2);
              return <line key={g} x1={padX} y1={y} x2={W - padX} y2={y} stroke="#E5EAF0" strokeDasharray="3 3" />;
            })}
            <path d={area(incPts)} fill="url(#incArea)" />
            <path d={area(expPts)} fill="url(#expArea)" />
            <path key="inc-line" d={poly(incPts)} fill="none" stroke={financialColors.green.hex} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="animate-line-draw" />
            <path key="exp-line" d={poly(expPts)} fill="none" stroke={financialColors.red.hex} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="animate-line-draw" />
            {incPts.map((p, idx) => {
              const ep = expPts[idx];
              const isSel = p.d.key === focused?.key;
              return (
                <g key={p.d.key} className="cursor-pointer" onMouseEnter={() => setSelectedKey(p.d.key)} onClick={() => setSelectedKey(p.d.key)}>
                  {isSel && (
                    <line x1={p.x} y1={padY} x2={p.x} y2={H - padY} stroke={financialColors.blue.hex} strokeWidth="1.5" strokeDasharray="3 3" />
                  )}
                  {isSel && <circle cx={p.x} cy={p.y} r="8" fill={financialColors.green.hex} className="animate-dot-ripple" />}
                  <circle cx={p.x} cy={p.y} r={isSel ? 5 : 3.5} fill={financialColors.green.hex} stroke="#FFFFFF" strokeWidth="2" />
                  <circle cx={ep.x} cy={ep.y} r={isSel ? 5 : 3.5} fill={financialColors.red.hex} stroke="#FFFFFF" strokeWidth="2" />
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
                className={cx("text-xs font-semibold hover:underline max-md:min-h-[44px] max-md:inline-flex max-md:items-center", d.key === activeKey ? "text-primary" : "text-muted")}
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
                        d.net > 0
                          ? "bg-gradient-to-t from-income to-[#34D399]"
                          : d.net < 0
                            ? "bg-gradient-to-t from-expense to-[#F87171]"
                            : "bg-neutral/35",
                      )}
                      style={{ height: netH, animationDelay: `${idx * 65}ms` }}
                    />
                  )}
                </div>
                <Link
                  href={monthHref(workspaceId, d.key)}
                  className={cx("text-xs font-semibold hover:underline max-md:min-h-[44px] max-md:inline-flex max-md:items-center", isCurrent ? "text-primary" : "text-muted")}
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
          <Link href={monthHref(workspaceId, focused.key)} className="font-bold text-primary hover:underline max-md:min-h-[44px] max-md:inline-flex max-md:items-center">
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
                  "block rounded-xl px-2.5 py-2 transition-all duration-200 max-md:min-h-[44px]",
                  isSel ? "bg-surface ring-1 ring-line" : "hover:bg-surface/70",
                )}
              >
                <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    <Dot color={c.color} />
                    <span className="truncate font-semibold text-text">{c.name}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted" data-amount>
                    <FinancialAmount value={c.total} type="expense" className="font-bold" /> · {pct}%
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
        <Link href={allHref} className="text-sm font-bold text-primary hover:underline max-md:min-h-[44px] max-md:inline-flex max-md:items-center">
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
              "rounded-full border px-3 py-1.5 text-xs font-bold transition-all duration-200 active:scale-95 max-md:min-h-[44px]",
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
                <Link href={`/transaksi/${t.id}`} className="flex items-center gap-3 px-3.5 py-3 transition hover:bg-surface max-md:min-h-[44px]">
                  <Dot color={t.transferId ? financialColors.blue.hex : t.categoryColor} />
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
