/**
 * Ringkasan dashboard (Blueprint C.3, F.3).
 *   Pemasukan   = Σ income − Σ refund atas income
 *   Pengeluaran = Σ expense − Σ refund atas expense
 *   Net         = Pemasukan − Pengeluaran
 * Transfer, adjustment, dan saldo awal tidak ikut.
 */
import { and, desc, eq, gte, inArray, isNull, lt, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { DB } from "@/db/client";
import { categories, transactions, transfers, wallets } from "@/db/schema";
import { currentMonth, monthName, monthRange, toLocalDateString } from "@/lib/dates";
import { listMemberships } from "./access";
import { outstandingTotals } from "./debts";
import { listTransactions } from "./transactions";
import { getUserTimezone, listWallets } from "./wallets";

export async function periodTotals(db: DB, workspaceIds: string[], start: Date, end: Date) {
  if (workspaceIds.length === 0) return { income: 0, expense: 0, net: 0 };
  const [r] = await db
    .select({
      income: sql<string>`coalesce(sum(case when ${transactions.type} = 'income' then ${transactions.amount} else 0 end), 0)`,
      expense: sql<string>`coalesce(sum(case when ${transactions.type} = 'expense' then ${transactions.amount} else 0 end), 0)`,
      refundExpense: sql<string>`coalesce(sum(case when ${transactions.type} = 'refund' and ${transactions.direction} = 1 then ${transactions.amount} else 0 end), 0)`,
      refundIncome: sql<string>`coalesce(sum(case when ${transactions.type} = 'refund' and ${transactions.direction} = -1 then ${transactions.amount} else 0 end), 0)`,
    })
    .from(transactions)
    .where(
      and(
        inArray(transactions.workspaceId, workspaceIds),
        isNull(transactions.deletedAt),
        ne(transactions.status, "void"),
        gte(transactions.occurredAt, start),
        lt(transactions.occurredAt, end),
      ),
    );
  const income = Number(r.income) - Number(r.refundIncome);
  const expense = Number(r.expense) - Number(r.refundExpense);
  return { income, expense, net: income - expense };
}

/** 5 kategori pengeluaran terbesar; subkategori dijumlahkan ke induknya (AC-40). */
export async function topExpenseCategories(db: DB, workspaceIds: string[], start: Date, end: Date, limit = 5) {
  if (workspaceIds.length === 0) return [];
  const rows = await db
    .select({
      categoryId: transactions.categoryId,
      parentId: categories.parentId,
      total: sql<string>`sum(case when ${transactions.type} = 'refund' then -${transactions.amount} else ${transactions.amount} end)`,
    })
    .from(transactions)
    .innerJoin(categories, eq(categories.id, transactions.categoryId))
    .where(
      and(
        inArray(transactions.workspaceId, workspaceIds),
        eq(categories.kind, "expense"),
        inArray(transactions.type, ["expense", "refund"]),
        isNull(transactions.deletedAt),
        ne(transactions.status, "void"),
        gte(transactions.occurredAt, start),
        lt(transactions.occurredAt, end),
      ),
    )
    .groupBy(transactions.categoryId, categories.parentId);
  const totals = new Map<string, number>();
  for (const r of rows) {
    const key = r.parentId ?? r.categoryId!;
    totals.set(key, (totals.get(key) ?? 0) + Number(r.total));
  }
  for (const [k, v] of totals) if (v <= 0) totals.delete(k);
  if (totals.size === 0) return [];
  const cats = await db.select().from(categories).where(inArray(categories.id, [...totals.keys()]));
  return cats
    .map((c) => ({ id: c.id, name: c.name, color: c.color, icon: c.icon, total: totals.get(c.id) ?? 0 }))
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
}

/**
 * Transfer yang melewati batas workspace, dilihat dari satu workspace (F.4.6):
 * tampil sebagai "transfer masuk dari / keluar ke workspace lain", bukan pemasukan/pengeluaran.
 */
export async function crossWorkspaceTransfers(db: DB, workspaceId: string, start: Date, end: Date) {
  const fw = alias(wallets, "fw");
  const tw = alias(wallets, "tw");
  const [r] = await db
    .select({
      inbound: sql<string>`coalesce(sum(case when ${tw.workspaceId} = ${workspaceId} and ${fw.workspaceId} <> ${workspaceId} then ${transfers.amount} else 0 end), 0)`,
      outbound: sql<string>`coalesce(sum(case when ${fw.workspaceId} = ${workspaceId} and ${tw.workspaceId} <> ${workspaceId} then ${transfers.amount} else 0 end), 0)`,
    })
    .from(transfers)
    .innerJoin(fw, eq(fw.id, transfers.fromWalletId))
    .innerJoin(tw, eq(tw.id, transfers.toWalletId))
    .where(and(isNull(transfers.deletedAt), gte(transfers.occurredAt, start), lt(transfers.occurredAt, end)));
  return { transferIn: Number(r.inbound), transferOut: Number(r.outbound) };
}

/**
 * Dashboard. `workspaceId` kosong = "Semua" (gabungan semua workspace user, AC-71).
 * ID workspace yang bukan milik user diabaikan → kembali ke "Semua" tanpa data orang lain (F2-024).
 */
export async function getDashboard(db: DB, userId: string, opts: { year?: number; month?: number; workspaceId?: string } = {}) {
  const tz = await getUserTimezone(db, userId);
  const memberships = await listMemberships(db, userId);
  const selected = memberships.find((m) => m.workspaceId === opts.workspaceId) ?? null;
  const wsIds = selected ? [selected.workspaceId] : memberships.map((m) => m.workspaceId);
  const cm = currentMonth(tz);
  const year = opts.year ?? cm.year;
  const month = opts.month ?? cm.month;
  const { start, end } = monthRange(year, month, tz);

  const allWallets = await listWallets(db, userId, {
    includeArchived: true,
    ...(selected ? { workspaceId: selected.workspaceId } : {}),
  });
  const walletList = allWallets.filter((w) => !w.archivedAt);
  const archivedWallets = allWallets.filter((w) => Boolean(w.archivedAt));
  // Total saldo aktif = Σ saldo wallet aktif yang "masuk total" (AC-70).
  const totalBalance = walletList.filter((w) => w.includeInTotal).reduce((s, w) => s + w.balance, 0);
  // Saldo historis wallet yang diarsipkan (tetap dipisahkan agar tidak tercampur dengan saldo aktif).
  const archivedBalance = archivedWallets.filter((w) => w.includeInTotal).reduce((s, w) => s + w.balance, 0);
  const [totals, top, recentRes, cross, debts, sourceRows, monthDateRows] = await Promise.all([
    periodTotals(db, wsIds, start, end),
    topExpenseCategories(db, wsIds, start, end),
    listTransactions(db, userId, { limit: 12, workspaceId: selected?.workspaceId }),
    selected ? crossWorkspaceTransfers(db, selected.workspaceId, start, end) : Promise.resolve({ transferIn: 0, transferOut: 0 }),
    outstandingTotals(db, userId, selected?.workspaceId),
    // Rincian sumber pencatatan bulan ini: Impor Mutasi (BCA/CSV) vs Catat Satuan / Scan Struk
    wsIds.length === 0
      ? Promise.resolve([])
      : db
          .select({
            imported: sql<boolean>`${transactions.importBatchId} is not null`,
            count: sql<string>`count(*)`,
            income: sql<string>`coalesce(sum(case when ${transactions.type} = 'income' then ${transactions.amount} else 0 end), 0)`,
            expense: sql<string>`coalesce(sum(case when ${transactions.type} = 'expense' then ${transactions.amount} else 0 end), 0)`,
            refundExpense: sql<string>`coalesce(sum(case when ${transactions.type} = 'refund' and ${transactions.direction} = 1 then ${transactions.amount} else 0 end), 0)`,
            refundIncome: sql<string>`coalesce(sum(case when ${transactions.type} = 'refund' and ${transactions.direction} = -1 then ${transactions.amount} else 0 end), 0)`,
          })
          .from(transactions)
          .where(
            and(
              inArray(transactions.workspaceId, wsIds),
              inArray(transactions.type, ["income", "expense", "refund"]),
              isNull(transactions.deletedAt),
              ne(transactions.status, "void"),
              gte(transactions.occurredAt, start),
              lt(transactions.occurredAt, end),
            ),
          )
          .groupBy(sql`${transactions.importBatchId} is not null`),
    // Daftar bulan yang memiliki transaksi agar user bisa lompat periode 1-ketuk
    wsIds.length === 0
      ? Promise.resolve([])
      : db
          .select({ occurredAt: transactions.occurredAt })
          .from(transactions)
          .where(
            and(
              inArray(transactions.workspaceId, wsIds),
              inArray(transactions.type, ["income", "expense", "refund"]),
              isNull(transactions.deletedAt),
              ne(transactions.status, "void"),
            ),
          )
          .orderBy(desc(transactions.occurredAt))
          .limit(3000),
  ]);

  const sourceBreakdown = {
    imported: { count: 0, income: 0, expense: 0 },
    manual: { count: 0, income: 0, expense: 0 },
  };
  for (const r of sourceRows) {
    const bucket = r.imported ? sourceBreakdown.imported : sourceBreakdown.manual;
    bucket.count += Number(r.count);
    bucket.income += Number(r.income) - Number(r.refundIncome);
    bucket.expense += Number(r.expense) - Number(r.refundExpense);
  }

  const monthMap = new Map<string, number>();
  for (const r of monthDateRows) {
    const ym = toLocalDateString(r.occurredAt, tz).slice(0, 7);
    monthMap.set(ym, (monthMap.get(ym) ?? 0) + 1);
  }
  const activeMonths = [...monthMap.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, 24)
    .map(([key, count]) => {
      const [yStr, mStr] = key.split("-");
      const y = Number(yStr);
      const m = Number(mStr);
      return { year: y, month: m, key, label: `${monthName(m)} ${y}`, shortLabel: `${monthName(m).slice(0, 3)} ${y}`, count };
    });

  // Tren 6 bulan berakhir pada periode terpilih untuk grafik interaktif dashboard.
  const trendPeriods: Array<{ year: number; month: number; key: string; label: string }> = [];
  for (let i = 5; i >= 0; i--) {
    const d0 = new Date(Date.UTC(year, month - 1 - i, 1));
    const py = d0.getUTCFullYear();
    const pm = d0.getUTCMonth() + 1;
    trendPeriods.push({
      year: py,
      month: pm,
      key: `${py}-${String(pm).padStart(2, "0")}`,
      label: monthName(pm).slice(0, 3),
    });
  }
  const monthlyTrend = await Promise.all(
    trendPeriods.map(async (p) => {
      const r = monthRange(p.year, p.month, tz);
      const t = await periodTotals(db, wsIds, r.start, r.end);
      return { ...p, ...t };
    }),
  );
  const prevTotals = monthlyTrend[monthlyTrend.length - 2] ?? { income: 0, expense: 0, net: 0 };

  return {
    tz,
    year,
    month,
    totalBalance,
    wallets: walletList,
    archivedWalletsCount: archivedWallets.length,
    archivedBalance,
    archivedWallets,
    ...totals,
    prevIncome: prevTotals.income,
    prevExpense: prevTotals.expense,
    monthlyTrend,
    activeMonths,
    sourceBreakdown,
    debts,
    topCategories: top,
    recent: recentRes.items,
    workspaces: memberships,
    selectedWorkspace: selected,
    ...cross,
  };
}

export { desc };
