import Link from "next/link";
import { and, desc, inArray, isNull, ne } from "drizzle-orm";
import { transactions } from "@/db/schema";
import { AnimatedCurrency } from "@/components/financial-amount";
import { Alert, Card, Empty, PageHeader } from "@/components/ui";
import { TxFilterBar } from "@/components/tx-filter-bar";
import { TxList } from "@/components/tx-list";
import { WorkspaceTabs } from "@/components/workspace-tabs";
import { monthName, toLocalDateString } from "@/lib/dates";
import { listMemberships } from "@/server/access";
import { requireUser } from "@/server/auth";
import { listCategories } from "@/server/categories";
import { AppError } from "@/server/errors";
import { listTransactions, type TxFilter } from "@/server/transactions";
import { getUserTimezone, listWallets } from "@/server/wallets";

export const metadata = { title: "Transaksi" };

type SP = { ws?: string; q?: string; wallet?: string; kategori?: string; jenis?: string; dari?: string; sampai?: string; pesan?: string };

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { user, db } = await requireUser();
  const tz = await getUserTimezone(db, user.id);
  const memberships = await listMemberships(db, user.id);
  const ws = memberships.find((m) => m.workspaceId === sp.ws)?.workspaceId;
  const wallets = await listWallets(db, user.id, { includeArchived: true, workspaceId: ws });
  const cats = await listCategories(db, user.id, { includeArchived: true, workspaceId: ws });
  const wsIds = ws ? [ws] : memberships.map((m) => m.workspaceId);
  const monthDateRows =
    wsIds.length === 0
      ? []
      : await db
          .select({ occurredAt: transactions.occurredAt })
          .from(transactions)
          .where(
            and(
              inArray(transactions.workspaceId, wsIds),
              inArray(transactions.type, ["income", "expense", "refund", "transfer_in", "transfer_out"]),
              isNull(transactions.deletedAt),
              ne(transactions.status, "void"),
            ),
          )
          .orderBy(desc(transactions.occurredAt))
          .limit(3000);
  const monthCountMap = new Map<string, number>();
  for (const r of monthDateRows) {
    const ym = toLocalDateString(r.occurredAt, tz).slice(0, 7);
    monthCountMap.set(ym, (monthCountMap.get(ym) ?? 0) + 1);
  }
  const activeMonths = [...monthCountMap.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, 12)
    .map(([key, count]) => {
      const [yStr, mStr] = key.split("-");
      const y = Number(yStr);
      const m = Number(mStr);
      const lastDay = new Date(y, m, 0).getDate();
      return {
        key,
        label: `${monthName(m).slice(0, 3)} ${y}`,
        from: `${yStr}-${mStr}-01`,
        to: `${yStr}-${mStr}-${String(lastDay).padStart(2, "0")}`,
        count,
      };
    });
  const filter: TxFilter = {
    workspaceId: ws,
    q: sp.q || undefined,
    walletId: sp.wallet || undefined,
    categoryId: sp.kategori || undefined,
    type: (["income", "expense", "transfer", "adjustment", "refund"] as const).find((t) => t === sp.jenis),
    from: sp.dari || undefined,
    to: sp.sampai || undefined,
  };
  let result: Awaited<ReturnType<typeof listTransactions>> | null = null;
  let error: string | null = null;
  try {
    result = await listTransactions(db, user.id, filter);
  } catch (err) {
    if (err instanceof AppError) error = err.message;
    else throw err;
  }
  const active = Object.entries(filter).some(([k, v]) => k !== "workspaceId" && Boolean(v));
  const uncatIds = cats
    .filter((c) => c.systemKey === "uncategorized_expense" || c.systemKey === "uncategorized_income")
    .map((c) => c.id);
  const uncatExpenseId = cats.find((c) => c.systemKey === "uncategorized_expense")?.id ?? uncatIds[0];
  const uncatInResult = result
    ? result.items.filter(
        (t) =>
          (t.type === "expense" || t.type === "income") &&
          (!t.categoryName || t.categoryName.toLowerCase().includes("belum dikategorikan")),
      ).length
    : 0;
  const exportParams = new URLSearchParams();
  if (ws) exportParams.set("ws", ws);
  if (sp.q) exportParams.set("q", sp.q);
  if (sp.wallet) exportParams.set("wallet", sp.wallet);
  if (sp.kategori) exportParams.set("kategori", sp.kategori);
  if (sp.jenis) exportParams.set("jenis", sp.jenis);
  if (sp.dari) exportParams.set("dari", sp.dari);
  if (sp.sampai) exportParams.set("sampai", sp.sampai);
  const exportHref = `/api/export/transaksi${exportParams.toString() ? `?${exportParams.toString()}` : ""}`;
  const net = result ? result.totalIn - result.totalOut : 0;

  return (
    <div>
      <PageHeader
        title="Transaksi"
        action={
          <div className="flex items-center gap-2">
            <a
              href={exportHref}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl border border-line border-b-[3px] border-b-[#CBD5E1] bg-gradient-to-b from-white to-surface px-3 py-2 text-xs font-bold text-text transition hover:-translate-y-0.5 hover:border-primary/40 hover:text-primary active:translate-y-[1px] active:border-b sm:px-3.5 sm:text-sm max-md:min-h-[44px]"
            >
              <span>↓</span>
              <span>CSV</span>
            </a>
            <Link
              href="/transaksi/baru"
              className="inline-flex min-h-[40px] items-center gap-1 rounded-2xl border-b-[3px] border-[#074BB3] bg-gradient-to-b from-[#1E82FF] to-primary px-3.5 py-2 text-xs font-bold text-white shadow-[0_4px_14px_rgba(10,104,244,0.28)] transition hover:-translate-y-0.5 active:translate-y-[1px] active:border-b-0 sm:px-4 sm:text-sm max-md:min-h-[44px]"
            >
              <span>+</span>
              <span>Catat</span>
            </Link>
          </div>
        }
      />
      {sp.pesan === "tersimpan" && <div className="mb-3"><Alert tone="success">Transaksi berhasil tersimpan.</Alert></div>}
      {sp.pesan === "dihapus" && <div className="mb-3"><Alert tone="success">Dipindah ke Sampah. <Link href="/sampah" className="font-bold underline">Buka Sampah</Link></Alert></div>}

      <WorkspaceTabs basePath="/transaksi" workspaces={memberships} selectedId={ws} />

      <TxFilterBar
        ws={ws}
        q={sp.q}
        wallet={sp.wallet}
        kategori={sp.kategori}
        jenis={sp.jenis}
        dari={sp.dari}
        sampai={sp.sampai}
        activeMonths={activeMonths}
        wallets={wallets.map((w) => ({ id: w.id, name: w.name, archivedAt: w.archivedAt }))}
        categories={cats.map((c) => ({
          id: c.id,
          name: c.name,
          kind: c.kind,
          children: c.children.map((ch) => ({ id: ch.id, name: ch.name })),
        }))}
      />

      {error && <Alert>{error}</Alert>}
      {uncatInResult > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-amber-300/70 bg-[#FFFBEB] px-4 py-3 text-xs text-amber-900">
          <div className="min-w-0 flex-1">
            Ada <b className="font-extrabold">{uncatInResult} transaksi</b> masih berlabel <b>&ldquo;Belum dikategorikan&rdquo;</b>. Ketuk transaksi untuk memilih kategori agar laporan komposisi pengeluaran lebih akurat.
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {uncatExpenseId && sp.kategori !== uncatExpenseId && (
              <Link
                href={`/transaksi?${new URLSearchParams({ ...(ws ? { ws } : {}), kategori: uncatExpenseId }).toString()}`}
                className="rounded-xl bg-amber-600 px-3 py-1.5 font-bold text-white transition hover:bg-amber-700 max-md:min-h-[44px] max-md:inline-flex max-md:items-center"
              >
                Filter Belum Dikategorikan
              </Link>
            )}
            <Link
              href="/kategori"
              className="rounded-xl border border-amber-300 bg-white px-3 py-1.5 font-bold text-amber-900 transition hover:bg-amber-50 max-md:min-h-[44px] max-md:inline-flex max-md:items-center"
            >
              Aturan Kategori
            </Link>
          </div>
        </div>
      )}
      {result && (
        <>
          <Card className="mb-5 !p-3.5 sm:!p-4">
            <div className="mb-2.5 flex items-center justify-between text-xs">
              <span className="font-bold text-muted">Ringkasan Hasil Filter</span>
              <span className="rounded-full bg-surface px-2.5 py-0.5 font-extrabold text-text">{result.count} transaksi</span>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <div className="min-w-0 rounded-xl bg-[#ECFDF5]/70 px-2 py-2.5 sm:px-3.5">
                <div className="text-[11px] font-semibold text-muted">Pemasukan</div>
                <div className="mt-0.5 truncate text-[11px] font-extrabold sm:text-base" data-amount>
                  <AnimatedCurrency value={result.totalIn} type="income" />
                </div>
              </div>
              <div className="min-w-0 rounded-xl bg-[#FFF1F2]/70 px-2 py-2.5 sm:px-3.5">
                <div className="text-[11px] font-semibold text-muted">Pengeluaran</div>
                <div className="mt-0.5 truncate text-[11px] font-extrabold sm:text-base" data-amount>
                  <AnimatedCurrency value={result.totalOut} type="expense" />
                </div>
              </div>
              <div className="min-w-0 rounded-xl bg-surface px-2 py-2.5 sm:px-3.5">
                <div className="text-[11px] font-semibold text-muted">Arus Bersih</div>
                <div className="mt-0.5 truncate text-[11px] font-extrabold sm:text-base" data-amount>
                  <AnimatedCurrency value={net} type="balance" sign />
                </div>
              </div>
            </div>
          </Card>

          {result.items.length === 0 ? (
            <Empty>{active ? "Tidak ada transaksi yang cocok dengan filter ini." : "Belum ada transaksi. Tekan tombol + Catat untuk mulai mencatat."}</Empty>
          ) : (
            <TxList items={result.items} tz={tz} />
          )}
          {result.count > result.items.length && (
            <p className="mt-3 text-center text-xs text-muted">Menampilkan {result.items.length} dari {result.count} transaksi terbaru. Persempit filter untuk melihat sisanya.</p>
          )}
        </>
      )}
    </div>
  );
}
