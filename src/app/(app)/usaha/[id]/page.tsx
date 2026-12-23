import Link from "next/link";
import { notFound } from "next/navigation";
import { RenameWorkspaceForm } from "@/components/business-forms";
import { AnimatedCurrency, FinancialAmount } from "@/components/financial-amount";
import { Alert, Card, PageHeader, cx } from "@/components/ui";
import { monthName } from "@/lib/dates";
import type { FinancialValueType } from "@/lib/financial-colors";
import { requireUser } from "@/server/auth";
import { getBusinessOverview } from "@/server/business";
import { AppError } from "@/server/errors";

export const metadata = { title: "Ringkasan usaha" };

function Row({
  label,
  value,
  type = "neutral",
  strong,
  minus,
  animate,
  hint,
}: {
  label: string;
  value: number;
  type?: FinancialValueType;
  strong?: boolean;
  minus?: boolean;
  animate?: boolean;
  hint?: string;
}) {
  return (
    <div className={cx("flex items-baseline justify-between py-1.5", strong && "border-t border-line font-semibold")}>
      <span>
        {minus && <span className="text-muted">− </span>}
        {label}
        {hint && <span className="block text-xs font-normal text-muted">{hint}</span>}
      </span>
      {animate ? (
        <AnimatedCurrency value={value} type={type} className={strong ? "font-extrabold" : "font-semibold"} />
      ) : (
        <FinancialAmount value={value} type={type} className={strong ? "font-extrabold" : "font-semibold"} />
      )}
    </div>
  );
}

export default async function BusinessOverviewPage({
  params, searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ bulan?: string; pesan?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const { user, db } = await requireUser();
  const m = /^(\d{4})-(\d{2})$/.exec(sp.bulan ?? "");
  let o;
  try {
    o = await getBusinessOverview(db, user.id, id, m ? { year: Number(m[1]), month: Number(m[2]) } : {});
  } catch (err) {
    if (err instanceof AppError) notFound();
    throw err;
  }
  const prev = o.month === 1 ? `${o.year - 1}-12` : `${o.year}-${String(o.month - 1).padStart(2, "0")}`;
  const next = o.month === 12 ? `${o.year + 1}-01` : `${o.year}-${String(o.month + 1).padStart(2, "0")}`;
  const pl = o.pl;
  const canManage = o.workspace.role === "owner" || o.workspace.role === "admin";

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <PageHeader title={o.workspace.name} back="/usaha" />
      {sp.pesan === "baru" && (
        <Alert tone="success">
          Usaha dibuat dengan kategori usaha bawaan. Langkah berikutnya: <Link href="/wallet/baru" className="underline">tambah wallet usaha</Link> (misalnya &ldquo;Kas Warung&rdquo;).
        </Alert>
      )}

      <div className="flex items-center justify-between">
        <Link href={`/usaha/${id}?bulan=${prev}`} className="rounded-lg px-3 py-1 text-primary hover:bg-line max-md:min-h-[44px] max-md:inline-flex max-md:items-center" aria-label="Bulan sebelumnya">←</Link>
        <div className="font-semibold">{monthName(o.month)} {o.year}</div>
        <Link href={`/usaha/${id}?bulan=${next}`} className="rounded-lg px-3 py-1 text-primary hover:bg-line max-md:min-h-[44px] max-md:inline-flex max-md:items-center" aria-label="Bulan berikutnya">→</Link>
      </div>

      <Card>
        <div className="mb-1 text-sm font-semibold">Laba rugi (basis kas)</div>
        <div className="text-sm">
          <Row label="Omzet" value={pl.revenue} type="income" animate />
          <Row label="HPP (harga pokok)" value={pl.cogs} type="expense" minus />
          <Row label="Laba kotor" value={pl.grossProfit} type="balance" strong animate />
          <Row label="Biaya operasional" value={pl.opex} type="expense" minus />
          {(pl.otherIncome !== 0 || pl.otherExpense !== 0) && (
            <>
              <Row label="Pendapatan lain" value={pl.otherIncome} type="income" />
              <Row label="Beban lain" value={pl.otherExpense} type="expense" minus />
            </>
          )}
          <Row label="Pajak" value={pl.tax} type="expense" minus />
          <Row label="Laba bersih" value={pl.netProfit} type="balance" strong animate />
          <div className="flex justify-between pt-1 text-muted">
            <span>Margin laba</span>
            <span data-testid="margin">{pl.marginPct === null ? "—" : `${pl.marginPct.toLocaleString("id-ID")}%`}</span>
          </div>
        </div>
      </Card>
      {o.uncategorized > 0 && (
        <Alert tone="warn">{o.uncategorized} transaksi bulan ini masih &ldquo;Belum dikategorikan&rdquo;. Kategorikan supaya laba rugi akurat.</Alert>
      )}

      <Card className="text-sm">
        <div className="mb-1 font-semibold">Uang pemilik</div>
        <Row label="Modal disetor bulan ini" value={o.capitalThisPeriod} type="transfer" hint="Bukan omzet" />
        <Row label="Prive (diambil untuk pribadi) bulan ini" value={o.drawThisPeriod} type="transfer" hint="Bukan biaya usaha" />
        <Row label="Hutang usaha ke pemilik" value={o.ownerLoanOutstanding} type="balance" hint="Sisa pinjaman pemilik yang belum dikembalikan" />
        <Row label="Total uang pribadi di usaha" value={o.personalMoneyInBusiness} type="balance" strong animate hint="Modal + pinjaman − prive − pengembalian (sejak awal)" />
      </Card>

      <Card className="text-sm">
        <div className="mb-1 font-semibold">Arus kas usaha bulan ini</div>
        <Row label="Uang masuk" value={o.cashIn} type="income" animate hint="Termasuk transfer masuk & setoran modal" />
        <Row label="Uang keluar" value={o.cashOut} type="expense" minus animate />
        <Row label="Saldo semua wallet usaha sekarang" value={o.balance} type="balance" strong animate />
      </Card>

      <Link href={`/hutang?ws=${id}`}>
        <Card className="text-sm hover:bg-line/40">
          <div className="mb-1 font-semibold">Hutang piutang berjalan →</div>
          <div className="flex justify-between py-1"><span>Piutang belum dibayar ({o.receivableCount})</span><FinancialAmount value={o.receivable} type={o.receivable > 0 ? "income" : "neutral"} className="font-semibold" /></div>
          <div className="flex justify-between py-1"><span>Hutang belum dibayar ({o.payableCount})</span><FinancialAmount value={o.payable} type={o.payable > 0 ? "expense" : "neutral"} className="font-semibold" /></div>
          <p className="text-xs text-muted">Piutang baru masuk omzet saat benar-benar dibayar.</p>
        </Card>
      </Link>

      <div className="grid grid-cols-2 gap-2 text-sm">
        <Link href={`/?ws=${id}`} className="rounded-xl border border-line bg-card px-3 py-2 text-center max-md:min-h-[44px]">Beranda usaha</Link>
        <Link href={`/transaksi?ws=${id}`} className="rounded-xl border border-line bg-card px-3 py-2 text-center max-md:min-h-[44px]">Transaksi usaha</Link>
        <Link href={`/kategori?ws=${id}`} className="rounded-xl border border-line bg-card px-3 py-2 text-center max-md:min-h-[44px]">Kategori usaha</Link>
        <Link href="/wallet/baru" className="rounded-xl border border-line bg-card px-3 py-2 text-center max-md:min-h-[44px]">+ Wallet usaha</Link>
      </div>

      {canManage && (
        <details className="rounded-2xl border border-line bg-card p-4">
          <summary className="cursor-pointer text-sm font-semibold max-md:min-h-[44px]">Pengaturan usaha</summary>
          <div className="mt-3"><RenameWorkspaceForm workspaceId={id} name={o.workspace.name} /></div>
        </details>
      )}
    </div>
  );
}
