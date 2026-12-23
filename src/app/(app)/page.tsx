import Link from "next/link";
import { AnimatedCurrency, FinancialAmount } from "@/components/financial-amount";
import { Alert, Card, WALLET_TYPE_LABEL, cx } from "@/components/ui";
import { HideAmounts, HideToggle } from "@/components/hide-amounts";
import { VerifiedBadge } from "@/components/icons";
import { PeriodPicker } from "@/components/period-picker";
import { WorkspaceTabs } from "@/components/workspace-tabs";
import {
  CashflowTrendChart,
  FinancialBarometer,
  InteractiveCategoryChart,
  RecentTransactionsPanel,
} from "@/components/dashboard-interactive";
import { currentMonth, monthName } from "@/lib/dates";
import { getFinancialColor } from "@/lib/financial-colors";
import { requireUser } from "@/server/auth";
import { getDashboard } from "@/server/dashboard";

export const metadata = { title: "Beranda" };

function monthHref(ws: string | undefined, bulan?: string) {
  const p = new URLSearchParams();
  if (ws) p.set("ws", ws);
  if (bulan) p.set("bulan", bulan);
  const s = p.toString();
  return s ? `/?${s}` : "/";
}

function deltaBadge(curr: number, prev: number) {
  if (prev <= 0 && curr <= 0) return null;
  if (prev <= 0) return "Baru bulan ini";
  const pct = Math.round(((curr - prev) / prev) * 100);
  if (pct === 0) return "Sama dgn bln lalu";
  return `${pct > 0 ? "+" : ""}${pct}% vs bln lalu`;
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ ws?: string; bulan?: string }> }) {
  const sp = await searchParams;
  const { user, db } = await requireUser();
  const m = /^(\d{4})-(\d{2})$/.exec(sp.bulan ?? "");
  const parsedYear = m ? Number(m[1]) : undefined;
  const parsedMonth = m ? Number(m[2]) : undefined;
  const validPeriod =
    parsedYear !== undefined && parsedMonth !== undefined && parsedYear >= 2000 && parsedYear <= 2100 && parsedMonth >= 1 && parsedMonth <= 12;
  const d = await getDashboard(db, user.id, {
    workspaceId: sp.ws,
    ...(validPeriod ? { year: parsedYear, month: parsedMonth } : {}),
  });
  const sel = d.selectedWorkspace;
  const qs = sel ? `?ws=${sel.workspaceId}` : "";
  const activeKey = `${d.year}-${String(d.month).padStart(2, "0")}`;
  const nowMonth = currentMonth(d.tz);
  const negative = d.wallets.filter((w) => w.negativeWarning);
  const positiveWalletSum = Math.max(1, d.wallets.reduce((s, w) => s + Math.max(0, w.balance), 0));
  const savingRate = d.income > 0 ? Math.round(((d.income - d.expense) / d.income) * 100) : null;
  const incDelta = deltaBadge(d.income, d.prevIncome);
  const expDelta = deltaBadge(d.expense, d.prevExpense);
  const latestOtherMonth = d.income === 0 && d.expense === 0 ? d.activeMonths.find((m) => m.key !== activeKey) : undefined;

  const rawFirst = (user.name || user.email.split("@")[0]).trim().split(/\s+/)[0] || "Pengguna";
  const firstName = rawFirst.charAt(0).toUpperCase() + rawFirst.slice(1);

  return (
    <HideAmounts>
      {/* Header Beranda dengan jarak nyaman & badge centang biru */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-primary">
            Control Center · {monthName(d.month)} {d.year}
          </div>
          <h1 className="flex items-center gap-1.5 text-2xl font-extrabold tracking-tight text-[#0F172A]">
            <span>Hai, {firstName}</span>
            <VerifiedBadge size={20} />
          </h1>
        </div>
        <HideToggle />
      </div>

      {/* Filter Buku & Pemilih Periode Bulan/Tahun Modern */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <WorkspaceTabs basePath="/" workspaces={d.workspaces} selectedId={sel?.workspaceId} />
        <PeriodPicker
          year={d.year}
          month={d.month}
          currentYear={nowMonth.year}
          currentMonth={nowMonth.month}
          workspaceId={sel?.workspaceId}
          activeMonths={d.activeMonths}
        />
      </div>

      {/* Pengingat Pintar: jika bulan aktif kosong tetapi ada data di bulan lain (mis. hasil impor BCA Agustus 2025) */}
      {latestOtherMonth && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/25 bg-primary-soft/65 px-4 py-3 text-xs">
          <div className="min-w-0 flex-1 text-text">
            Belum ada transaksi di <b>{monthName(d.month)} {d.year}</b>. Ditemukan{" "}
            <b className="text-primary">{latestOtherMonth.count} transaksi</b> pada <b>{latestOtherMonth.label}</b>.
          </div>
          <Link
            href={monthHref(sel?.workspaceId, latestOtherMonth.key)}
            className="shrink-0 rounded-xl border-b-[2px] border-[#074BB3] bg-gradient-to-b from-[#1E82FF] to-primary px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:-translate-y-0.5 max-md:min-h-[44px] max-md:inline-flex max-md:items-center"
          >
            Lihat {latestOtherMonth.label} →
          </Link>
        </div>
      )}

      {/* Quick Shortcuts Strip — synchronized colors & crisp SVG icons */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Link
          href="/transaksi/baru?jenis=expense"
          className="flex items-center gap-2.5 rounded-2xl border border-line border-b-[2px] border-b-[#CBD5E1] bg-card px-3.5 py-3 text-sm font-bold text-text shadow-[0_2px_6px_rgba(15,23,42,0.03)] transition hover:-translate-y-0.5 hover:border-expense/40 hover:bg-[#FEF2F2]/60 active:translate-y-[1px] max-md:min-h-[44px]"
        >
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#FEF2F2] text-expense">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M7 17 17 7" /><path d="M7 7h10v10" />
            </svg>
          </span>
          <span>Pengeluaran</span>
        </Link>
        <Link
          href="/transaksi/baru?jenis=income"
          className="flex items-center gap-2.5 rounded-2xl border border-line border-b-[2px] border-b-[#CBD5E1] bg-card px-3.5 py-3 text-sm font-bold text-text shadow-[0_2px_6px_rgba(15,23,42,0.03)] transition hover:-translate-y-0.5 hover:border-income/40 hover:bg-[#ECFDF5]/60 active:translate-y-[1px] max-md:min-h-[44px]"
        >
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#ECFDF5] text-income">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M17 7 7 17" /><path d="M17 17H7V7" />
            </svg>
          </span>
          <span>Pemasukan</span>
        </Link>
        <Link
          href="/transaksi/baru?jenis=transfer"
          className="flex items-center gap-2.5 rounded-2xl border border-line border-b-[2px] border-b-[#CBD5E1] bg-card px-3.5 py-3 text-sm font-bold text-text shadow-[0_2px_6px_rgba(15,23,42,0.03)] transition hover:-translate-y-0.5 hover:border-primary/40 hover:bg-primary-soft/60 active:translate-y-[1px] max-md:min-h-[44px]"
        >
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="m17 2 4 4-4 4" /><path d="M3 11v-1a4 4 0 0 1 4-4h14" /><path d="m7 22-4-4 4-4" /><path d="M21 13v1a4 4 0 0 1-4 4H3" />
            </svg>
          </span>
          <span>Transfer</span>
        </Link>
        <a
          href={`/api/export/transaksi?bulan=${activeKey}${sel ? `&ws=${sel.workspaceId}` : ""}`}
          className="flex items-center gap-2.5 rounded-2xl border border-line border-b-[2px] border-b-[#CBD5E1] bg-card px-3.5 py-3 text-sm font-bold text-text shadow-[0_2px_6px_rgba(15,23,42,0.03)] transition hover:-translate-y-0.5 hover:border-primary/40 hover:bg-surface active:translate-y-[1px] max-md:min-h-[44px]"
        >
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-surface text-text">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" x2="12" y1="15" y2="3" />
            </svg>
          </span>
          <span className="truncate">Laporan {monthName(d.month).slice(0, 3)}</span>
        </a>
      </div>

      {d.wallets.length === 0 && (
        <Card className="mb-5 border-primary/20 bg-gradient-to-br from-white via-white to-primary-soft/45 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1 space-y-1">
              <h2 className="text-base font-extrabold text-[#0F172A]">Belum Ada Wallet Aktif</h2>
              <p className="text-xs leading-relaxed text-muted">
                Tambahkan Wallet untuk mulai mencatat dan mengelola pemasukan, pengeluaran, serta saldo keuanganmu.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Link
                href="/wallet/baru"
                className="inline-flex min-h-[42px] items-center justify-center rounded-2xl border-b-[3px] border-[#074BB3] bg-gradient-to-b from-[#1E82FF] to-primary px-4 py-2 text-xs font-bold text-white shadow-[0_4px_14px_rgba(10,104,244,0.28)] max-md:min-h-[44px]"
              >
                + Tambah Wallet
              </Link>
              {d.archivedWalletsCount > 0 && (
                <Link
                  href="/wallet#arsip"
                  className="inline-flex min-h-[42px] items-center justify-center rounded-2xl border border-line bg-card px-3.5 py-2 text-xs font-bold text-text transition hover:border-primary/40 hover:text-primary max-md:min-h-[44px]"
                >
                  Lihat Wallet Diarsipkan ({d.archivedWalletsCount})
                </Link>
              )}
            </div>
          </div>
          {d.archivedWalletsCount > 0 && (
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200/80 bg-[#FFFBEB]/80 px-3.5 py-2.5 text-xs text-amber-950">
              <span>
                Kamu memiliki <b>{d.archivedWalletsCount} wallet yang diarsipkan</b>. Riwayat transaksi &amp; laporan bulan sebelumnya tetap tersimpan aman di wallet tersebut.
              </span>
              <span className="shrink-0 font-bold" data-amount>
                Saldo diarsipkan: <FinancialAmount value={d.archivedBalance} type="balance" className="font-extrabold" />
              </span>
            </div>
          )}
        </Card>
      )}

      {negative.length > 0 && (
        <div className="mb-4">
          <Alert tone="warn">
            Saldo negatif: {negative.map((w) => w.name).join(", ")}. Cek apakah ada transaksi yang belum dicatat.
          </Alert>
        </div>
      )}

      {/* Pintu-style Portfolio Balance Hero + KPI Grid */}
      <Card className="mb-5 border-line bg-card">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[13px] font-semibold text-muted">
              Total Saldo Wallet Aktif{sel ? ` · ${sel.name}` : d.workspaces.length > 1 ? " · Semua Buku" : ""}
            </div>
            <div className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl" data-amount>
              <AnimatedCurrency value={d.totalBalance} type="balance" />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-muted">
              <span className="rounded-full bg-surface px-2.5 py-0.5 font-semibold text-text">
                {d.wallets.length} wallet aktif
              </span>
              {d.archivedWalletsCount > 0 && (
                <Link
                  href="/wallet#arsip"
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs font-semibold text-muted transition hover:border-primary/40 hover:text-primary max-md:min-h-[44px]"
                  data-amount
                >
                  <span>{d.archivedWalletsCount} diarsipkan · Saldo historis</span>
                  <FinancialAmount value={d.archivedBalance} type="balance" className="font-bold" />
                </Link>
              )}
              {savingRate !== null && (
                <span
                  className={cx(
                    "rounded-full px-2.5 py-0.5 font-semibold",
                    getFinancialColor("balance", savingRate).softBg,
                    getFinancialColor("balance", savingRate).text,
                  )}
                >
                  Rasio simpan {savingRate}%
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/transaksi/baru"
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-b from-[#1778FF] to-primary px-5 py-2.5 text-sm font-bold text-white shadow-[0_4px_14px_rgba(10,104,244,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(10,104,244,0.36)] active:scale-95 max-md:min-h-[44px]"
            >
              + Catat Transaksi
            </Link>
            <Link
              href="/wallet/baru"
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-bold text-text transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:bg-primary-soft/60 hover:text-primary active:scale-95 max-md:min-h-[44px]"
            >
              + Wallet
            </Link>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 border-t border-line pt-4 sm:grid-cols-3">
          <Link href={`/transaksi?jenis=income${sel ? `&ws=${sel.workspaceId}` : ""}`} className="rounded-xl bg-surface p-3.5 transition hover:ring-1 hover:ring-income/40 max-md:min-h-[44px]">
            <div className="text-[13px] font-medium text-muted">Pemasukan · {monthName(d.month)}</div>
            <div className="mt-1 text-xl font-bold" data-amount>
              <AnimatedCurrency value={d.income} type="income" />
            </div>
            <div className="mt-1 text-xs font-medium text-muted">{incDelta ?? "Lihat rincian →"}</div>
          </Link>

          <Link href={`/transaksi?jenis=expense${sel ? `&ws=${sel.workspaceId}` : ""}`} className="rounded-xl bg-surface p-3.5 transition hover:ring-1 hover:ring-expense/40 max-md:min-h-[44px]">
            <div className="text-[13px] font-medium text-muted">Pengeluaran · {monthName(d.month)}</div>
            <div className="mt-1 text-xl font-bold" data-amount>
              <AnimatedCurrency value={d.expense} type="expense" />
            </div>
            <div className="mt-1 text-xs font-medium text-muted">{expDelta ?? "Lihat rincian →"}</div>
          </Link>

          <div className="rounded-xl bg-surface p-3.5">
            <div className="text-[13px] font-medium text-muted">Arus Kas Bersih</div>
            <div className="mt-1 text-xl font-bold" data-amount>
              <AnimatedCurrency value={d.net} type="balance" sign />
            </div>
            <div className="mt-1 text-xs font-medium text-muted">
              {d.net > 0 ? "Surplus bulan ini" : d.net < 0 ? "Defisit bulan ini" : "Seimbang bulan ini"}
            </div>
          </div>
        </div>
      </Card>

      {/* Cross-workspace transfers & Business / Debt Callouts */}
      {sel && (d.transferIn > 0 || d.transferOut > 0) && (
        <Card className="mb-4 space-y-1 text-sm">
          <div className="flex justify-between">
            <span className="text-muted">Transfer masuk dari buku lain</span>
            <span data-amount><FinancialAmount value={d.transferIn} type="transfer" className="font-bold" /></span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Transfer keluar ke buku lain</span>
            <span data-amount><FinancialAmount value={d.transferOut} type="transfer" className="font-bold" /></span>
          </div>
          <p className="text-xs text-muted">Bukan pemasukan/pengeluaran, hanya perpindahan uang antar buku kamu.</p>
        </Card>
      )}

      {(sel?.type === "business" || d.debts.receivable > 0 || d.debts.payable > 0) && (
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {sel?.type === "business" && (
            <Link
              href={`/usaha/${sel.workspaceId}`}
              className="flex items-center justify-between rounded-2xl border border-primary/40 bg-primary/5 px-4 py-3 text-sm font-semibold text-primary transition hover:bg-primary/10 max-md:min-h-[44px]"
            >
              <span>Ringkasan Laba Rugi {sel.name}</span>
              <span>Buka →</span>
            </Link>
          )}
          {(d.debts.receivable > 0 || d.debts.payable > 0) && (
            <Link
              href={`/hutang${qs}`}
              className="flex items-center justify-between rounded-2xl border border-line bg-card px-4 py-3 text-sm transition hover:border-primary/40 max-md:min-h-[44px]"
            >
              <div>
                <div className="font-semibold">Hutang &amp; Piutang Berjalan</div>
                <div className="mt-0.5 text-xs text-muted" data-amount>
                  Piutang: <FinancialAmount value={d.debts.receivable} type="income" className="font-semibold" /> · Hutang:{" "}
                  <FinancialAmount value={d.debts.payable} type="expense" className="font-semibold" />
                </div>
              </div>
              <span className="text-primary">→</span>
            </Link>
          )}
        </div>
      )}

      {/* Animated Financial Health Barometer + Target Gaji + Sumber Mutasi/Satuan */}
      <FinancialBarometer
        userId={user.id}
        income={d.income}
        expense={d.expense}
        net={d.net}
        monthLabel={`${monthName(d.month)} ${d.year}`}
        sourceBreakdown={d.sourceBreakdown}
      />

      {/* Interactive Analytics Row */}
      <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <CashflowTrendChart data={d.monthlyTrend} activeKey={activeKey} workspaceId={sel?.workspaceId} />
        <InteractiveCategoryChart items={d.topCategories} workspaceId={sel?.workspaceId} />
      </div>

      {/* Wallets + Interactive Recent Transactions Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Distribusi Wallet</h2>
            <Link href="/wallet" className="text-sm font-medium text-primary hover:underline max-md:min-h-[44px] max-md:inline-flex max-md:items-center">
              Kelola →
            </Link>
          </div>
          {d.wallets.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-surface/60 p-4 text-xs leading-relaxed text-muted">
              {d.archivedWalletsCount > 0 ? (
                <>
                  Saat ini belum ada wallet aktif. Kamu memiliki <b className="text-text">{d.archivedWalletsCount} wallet diarsipkan</b> (saldo historis{" "}
                  <FinancialAmount value={d.archivedBalance} type="balance" className="font-bold" />).{" "}
                  <Link href="/wallet#arsip" className="font-bold text-primary hover:underline max-md:min-h-[44px] max-md:inline-flex max-md:items-center">
                    Aktifkan kembali atau tambah wallet baru →
                  </Link>
                </>
              ) : (
                "Belum ada wallet aktif. Tambahkan wallet untuk memantau distribusi saldo."
              )}
            </div>
          ) : (
            <ul className="space-y-2.5">
              {d.wallets.map((w) => {
                const pct = w.balance > 0 ? Math.min(100, Math.round((w.balance / positiveWalletSum) * 100)) : 0;
                return (
                  <li key={w.id}>
                    <Link href={`/wallet/${w.id}`} className="block rounded-xl p-2 transition hover:bg-line/40 max-md:min-h-[44px]">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="size-2.5 shrink-0 rounded-full" style={{ background: w.color }} />
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium">{w.name}</div>
                            <div className="text-xs text-muted">
                              {WALLET_TYPE_LABEL[w.walletType]}
                              {!sel && d.workspaces.length > 1 && ` · ${w.workspaceName}`}
                              {!w.includeInTotal && " · tidak masuk total"}
                            </div>
                          </div>
                        </div>
                        <span className="shrink-0 text-sm font-bold" data-amount>
                          <AnimatedCurrency value={w.balance} type="balance" />
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 rounded-full bg-line">
                        <div className="h-1.5 rounded-full" style={{ width: `${pct}%`, background: w.color }} />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <RecentTransactionsPanel
          items={d.recent.map((r) => ({
            id: r.id,
            type: r.type,
            signed: r.signed,
            occurredAt: r.occurredAt.toISOString(),
            description: r.description,
            walletName: r.walletName,
            categoryName: r.categoryName,
            categoryColor: r.categoryColor,
            transferId: r.transferId,
            status: r.status,
          }))}
          tz={d.tz}
          allHref={`/transaksi${qs}`}
        />
      </div>
    </HideAmounts>
  );
}
