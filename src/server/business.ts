/**
 * Ringkasan usaha: laba rugi sederhana + modal/prive (Blueprint C.7, F.5, F.6).
 * Basis kas: hanya uang yang benar-benar masuk/keluar. Piutang belum dibayar tidak masuk omzet.
 *
 *   Omzet            = Σ income kelompok revenue − refund-nya
 *   Laba kotor       = Omzet − HPP
 *   Laba operasional = Laba kotor − Biaya operasional
 *   Laba bersih      = Laba operasional + Pendapatan lain − Beban lain − Pajak
 *   Margin           = Laba bersih ÷ Omzet × 100%  (Omzet 0 → null, ditampilkan "—")
 */
import { and, eq, gte, inArray, isNull, lt, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { DB } from "@/db/client";
import { categories, transactions, transfers, wallets } from "@/db/schema";
import { currentMonth, monthRange } from "@/lib/dates";
import { invalid } from "./errors";
import { outstandingTotals } from "./debts";
import { ownerLoanOutstanding } from "./transactions";
import { getUserTimezone, listWallets } from "./wallets";
import { getWorkspaceFor } from "./workspaces";

export type ProfitLoss = {
  revenue: number;
  cogs: number;
  grossProfit: number;
  opex: number;
  operatingProfit: number;
  otherIncome: number;
  otherExpense: number;
  tax: number;
  netProfit: number;
  /** null kalau omzet 0 (jangan bagi nol, AC-51). */
  marginPct: number | null;
};

export function computeProfitLoss(g: { revenue: number; cogs: number; opex: number; tax: number; other_income: number; other_expense: number }): ProfitLoss {
  const grossProfit = g.revenue - g.cogs;
  const operatingProfit = grossProfit - g.opex;
  const netProfit = operatingProfit + g.other_income - g.other_expense - g.tax;
  return {
    revenue: g.revenue, cogs: g.cogs, grossProfit, opex: g.opex, operatingProfit,
    otherIncome: g.other_income, otherExpense: g.other_expense, tax: g.tax, netProfit,
    marginPct: g.revenue > 0 ? Math.round((netProfit / g.revenue) * 1000) / 10 : null,
  };
}

/** Jumlah per kelompok laporan, refund mengurangi kelompok kategori aslinya. */
async function groupTotals(db: DB, workspaceId: string, start: Date, end: Date) {
  const rows = await db
    .select({
      group: categories.reportGroup,
      total: sql<string>`coalesce(sum(case
        when ${transactions.type} in ('income','expense') then ${transactions.amount}
        when ${transactions.type} = 'refund' then -${transactions.amount}
        else 0 end), 0)`,
      uncategorized: sql<string>`count(*) filter (where ${categories.systemKey} like 'uncategorized%')`,
    })
    .from(transactions)
    .innerJoin(categories, eq(categories.id, transactions.categoryId))
    .where(
      and(
        eq(transactions.workspaceId, workspaceId),
        inArray(transactions.type, ["income", "expense", "refund"]),
        isNull(transactions.deletedAt),
        ne(transactions.status, "void"),
        gte(transactions.occurredAt, start),
        lt(transactions.occurredAt, end),
      ),
    )
    .groupBy(categories.reportGroup);
  const g = { revenue: 0, cogs: 0, opex: 0, tax: 0, other_income: 0, other_expense: 0 };
  let uncategorized = 0;
  for (const r of rows) {
    if (r.group in g) g[r.group as keyof typeof g] += Number(r.total);
    uncategorized += Number(r.uncategorized);
  }
  return { g, uncategorized };
}

/** Transfer berjenis (modal, pinjaman, prive, pengembalian) yang menyentuh workspace ini. */
async function ownerFlows(db: DB, workspaceId: string, range?: { start: Date; end: Date }) {
  const fw = alias(wallets, "fw");
  const tw = alias(wallets, "tw");
  const conds = [isNull(transfers.deletedAt), ne(transfers.transferKind, "regular")];
  if (range) conds.push(gte(transfers.occurredAt, range.start), lt(transfers.occurredAt, range.end));
  const [r] = await db
    .select({
      capital: sql<string>`coalesce(sum(case when ${transfers.transferKind} = 'capital_injection' and ${tw.workspaceId} = ${workspaceId} then ${transfers.amount} else 0 end), 0)`,
      loan: sql<string>`coalesce(sum(case when ${transfers.transferKind} = 'owner_loan' and ${tw.workspaceId} = ${workspaceId} then ${transfers.amount} else 0 end), 0)`,
      draw: sql<string>`coalesce(sum(case when ${transfers.transferKind} = 'owner_draw' and ${fw.workspaceId} = ${workspaceId} then ${transfers.amount} else 0 end), 0)`,
      repay: sql<string>`coalesce(sum(case when ${transfers.transferKind} = 'loan_repayment' and ${fw.workspaceId} = ${workspaceId} then ${transfers.amount} else 0 end), 0)`,
    })
    .from(transfers)
    .innerJoin(fw, eq(fw.id, transfers.fromWalletId))
    .innerJoin(tw, eq(tw.id, transfers.toWalletId))
    .where(and(...conds));
  return { capital: Number(r.capital), loan: Number(r.loan), draw: Number(r.draw), repay: Number(r.repay) };
}

/** Arus kas usaha periode ini: semua uang masuk/keluar wallet usaha (kecuali saldo awal). */
async function cashFlow(db: DB, workspaceId: string, start: Date, end: Date) {
  const [r] = await db
    .select({
      cashIn: sql<string>`coalesce(sum(case when ${transactions.direction} = 1 then ${transactions.amount} else 0 end), 0)`,
      cashOut: sql<string>`coalesce(sum(case when ${transactions.direction} = -1 then ${transactions.amount} else 0 end), 0)`,
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.workspaceId, workspaceId),
        ne(transactions.type, "opening"),
        isNull(transactions.deletedAt),
        ne(transactions.status, "void"),
        gte(transactions.occurredAt, start),
        lt(transactions.occurredAt, end),
      ),
    );
  return { cashIn: Number(r.cashIn), cashOut: Number(r.cashOut) };
}

export async function getBusinessOverview(db: DB, userId: string, workspaceId: string, opts: { year?: number; month?: number } = {}) {
  const ws = await getWorkspaceFor(db, userId, workspaceId);
  if (ws.type !== "business") throw invalid("Ringkasan usaha hanya untuk workspace Usaha.");
  const tz = await getUserTimezone(db, userId);
  const cm = currentMonth(tz);
  const year = opts.year ?? cm.year;
  const month = opts.month ?? cm.month;
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12 || year < 2000 || year > 2100) {
    throw invalid("Periode tidak valid.");
  }
  const range = monthRange(year, month, tz);
  const { g, uncategorized } = await groupTotals(db, workspaceId, range.start, range.end);
  const pl = computeProfitLoss(g);
  const period = await ownerFlows(db, workspaceId, range);
  const allTime = await ownerFlows(db, workspaceId);
  const flow = await cashFlow(db, workspaceId, range.start, range.end);
  const walletList = await listWallets(db, userId, { workspaceId });
  const balance = walletList.reduce((s, w) => s + w.balance, 0);
  const debts = await outstandingTotals(db, userId, workspaceId);
  return {
    workspace: ws, tz, year, month, pl, uncategorized,
    capitalThisPeriod: period.capital,
    drawThisPeriod: period.draw,
    loanThisPeriod: period.loan,
    repayThisPeriod: period.repay,
    ownerLoanOutstanding: await ownerLoanOutstanding(db, workspaceId),
    /** "Berapa uang pribadi yang dipakai untuk usaha?" (F.5) */
    personalMoneyInBusiness: allTime.capital + allTime.loan - allTime.draw - allTime.repay,
    cashIn: flow.cashIn,
    cashOut: flow.cashOut,
    balance,
    wallets: walletList,
    receivable: debts.receivable,
    receivableCount: debts.receivableCount,
    payable: debts.payable,
    payableCount: debts.payableCount,
  };
}
