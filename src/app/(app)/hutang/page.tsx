import Link from "next/link";
import { AnimatedCurrency, FinancialAmount } from "@/components/financial-amount";
import { WorkspaceTabs } from "@/components/workspace-tabs";
import { Card, Empty, PageHeader, cx } from "@/components/ui";
import { listMemberships } from "@/server/access";
import { requireUser } from "@/server/auth";
import { DEBT_STATUS_LABEL, listDebts } from "@/server/debts";

export const metadata = { title: "Hutang piutang" };

export default async function DebtsPage({ searchParams }: { searchParams: Promise<{ ws?: string; jenis?: string; lunas?: string }> }) {
  const sp = await searchParams;
  const { user, db } = await requireUser();
  const memberships = await listMemberships(db, user.id);
  const ws = memberships.find((m) => m.workspaceId === sp.ws)?.workspaceId;
  const kind = sp.jenis === "hutang" ? "payable" : "receivable";
  const all = await listDebts(db, user.id, { workspaceId: ws });
  const showPaid = sp.lunas === "1";
  const list = all.filter((d) => d.kind === kind && (showPaid || d.status !== "paid"));
  const open = all.filter((d) => d.status !== "paid");
  const sum = (k: string) => open.filter((d) => d.kind === k).reduce((s, d) => s + d.remaining, 0);
  const wsName = new Map(memberships.map((m) => [m.workspaceId, m.name]));
  const q = (extra: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { ws, jenis: sp.jenis, lunas: sp.lunas, ...extra };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/hutang?${s}` : "/hutang";
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader
        title="Hutang piutang"
        back="/menu"
        action={
          <Link
            href={`/hutang/baru${ws ? `?ws=${ws}` : ""}`}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-2xl border-b-[3px] border-[#074BB3] bg-gradient-to-b from-[#1E82FF] to-primary px-3.5 py-2 text-xs font-bold text-white shadow-[0_4px_14px_rgba(10,104,244,0.28)] transition hover:-translate-y-0.5 active:translate-y-[1px] active:border-b-0 sm:px-4 sm:text-sm max-md:min-h-[44px]"
          >
            + Catat
          </Link>
        }
      />
      <WorkspaceTabs basePath="/hutang" workspaces={memberships} selectedId={ws} />
      <div className="grid grid-cols-2 gap-3">
        <Link href={q({ jenis: undefined })}>
          <Card className={cx(kind === "receivable" && "border-primary")}>
            <div className="text-xs text-muted">Piutang (orang berhutang ke kamu)</div>
            <AnimatedCurrency value={sum("receivable")} type={sum("receivable") > 0 ? "income" : "neutral"} className="font-bold" />
          </Card>
        </Link>
        <Link href={q({ jenis: "hutang" })}>
          <Card className={cx(kind === "payable" && "border-primary")}>
            <div className="text-xs text-muted">Hutang (kamu berhutang)</div>
            <AnimatedCurrency value={sum("payable")} type={sum("payable") > 0 ? "expense" : "neutral"} className="font-bold" />
          </Card>
        </Link>
      </div>
      {list.length === 0 ? (
        <Empty>{kind === "receivable" ? "Tidak ada piutang yang belum dibayar." : "Tidak ada hutang yang belum dibayar."}</Empty>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
          {list.map((d) => (
            <li key={d.id}>
              <Link href={`/hutang/${d.id}`} className="flex items-center gap-3 px-3 py-2.5 hover:bg-line/40 max-md:min-h-[44px]">
                <div className="flex-1">
                  <div className="font-medium">{d.contactName}</div>
                  <div className="text-xs text-muted">
                    {DEBT_STATUS_LABEL[d.status]}
                    {d.overdue && <span className="font-semibold text-expense"> · Jatuh tempo {d.dueOn}</span>}
                    {!ws && memberships.length > 1 && ` · ${wsName.get(d.workspaceId)}`}
                    {d.description && ` · ${d.description}`}
                  </div>
                </div>
                <div className="text-right">
                  <FinancialAmount
                    value={d.remaining}
                    type={d.remaining === 0 ? "neutral" : d.kind === "receivable" ? "income" : "expense"}
                    className="font-bold"
                  />
                  {d.paid > 0 && <div className="text-xs text-muted">dari <FinancialAmount value={d.amount} type="neutral" /></div>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link href={q({ lunas: showPaid ? undefined : "1" })} className="block text-center text-sm text-primary max-md:min-h-[44px]">
        {showPaid ? "Sembunyikan yang sudah lunas" : "Tampilkan juga yang sudah lunas"}
      </Link>
    </div>
  );
}
