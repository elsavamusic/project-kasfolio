import Link from "next/link";
import { formatDateId, toLocalDateString, toLocalTimeString } from "@/lib/dates";
import type { TxListItem } from "@/server/transactions";
import { Dot, Money, TX_TYPE_LABEL, TxAmount } from "./ui";

/** Daftar transaksi dikelompokkan per tanggal dengan total harian. */
export function TxList({ items, tz, groupByDate = true }: { items: TxListItem[]; tz: string; groupByDate?: boolean }) {
  const groups = new Map<string, TxListItem[]>();
  for (const it of items) {
    const key = groupByDate ? toLocalDateString(it.occurredAt, tz) : "all";
    groups.set(key, [...(groups.get(key) ?? []), it]);
  }
  return (
    <div className="space-y-4">
      {[...groups.entries()].map(([key, rows]) => {
        const dayTotal = rows.filter((r) => r.type === "income" || r.type === "expense").reduce((s, r) => s + r.signed, 0);
        return (
          <section key={key}>
            {groupByDate && (
              <div className="mb-1 flex justify-between px-1 text-xs font-medium text-muted">
                <span>{formatDateId(rows[0].occurredAt, tz)}</span>
                <Money value={dayTotal} sign />
              </div>
            )}
            <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
              {rows.map((r) => (
                <li key={r.id}>
                  <Link href={`/transaksi/${r.id}`} className="flex items-center gap-3.5 px-4 py-3.5 transition hover:bg-surface">
                    {r.transferId ? <span className="w-2.5 text-center text-xs text-muted">⇄</span> : <Dot color={r.categoryColor} />}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15px] font-semibold text-text">{r.description || r.categoryName || TX_TYPE_LABEL[r.type]}</div>
                      <div className="mt-0.5 truncate text-[13px] text-muted">
                        {r.transferId ? TX_TYPE_LABEL[r.type] : r.categoryName ?? TX_TYPE_LABEL[r.type]} · {r.walletName}
                        {!groupByDate && ` · ${formatDateId(r.occurredAt, tz)}`}
                        {groupByDate && ` · ${toLocalTimeString(r.occurredAt, tz)}`}
                        {r.status === "pending" && " · terjadwal"}
                      </div>
                    </div>
                    <div className="shrink-0 text-[15px]">
                      <TxAmount type={r.type} signed={r.signed} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
