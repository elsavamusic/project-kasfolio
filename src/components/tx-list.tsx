import Link from "next/link";
import { formatDateId, toLocalDateString, toLocalTimeString } from "@/lib/dates";
import type { TxListItem } from "@/server/transactions";
import { FinancialAmount } from "./financial-amount";
import { Dot, TX_TYPE_LABEL, TxAmount } from "./ui";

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
                <FinancialAmount value={dayTotal} type="balance" sign className="font-bold" />
              </div>
            )}
            <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
              {rows.map((r) => {
                const isUncat =
                  !r.transferId &&
                  (r.type === "expense" || r.type === "income") &&
                  (!r.categoryName || r.categoryName.toLowerCase().includes("belum dikategorikan"));
                return (
                  <li key={r.id}>
                    <Link href={`/transaksi/${r.id}`} className="flex items-center gap-3.5 px-4 py-3.5 transition hover:bg-surface max-md:min-h-[44px]">
                      {r.transferId ? (
                        <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-xs font-extrabold text-transfer">⇄</span>
                      ) : r.type === "refund" ? (
                        <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-lg bg-surface text-xs font-extrabold text-neutral">↩</span>
                      ) : r.type === "adjustment" ? (
                        <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-lg bg-surface text-xs font-extrabold text-muted">≈</span>
                      ) : (
                        <Dot color={r.categoryColor} />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[15px] font-bold text-[#0F172A]">{r.description || r.categoryName || TX_TYPE_LABEL[r.type]}</div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12px] text-muted">
                          {isUncat ? (
                            <span className="rounded-md bg-[#FFFBEB] px-1.5 py-0.5 text-[11px] font-bold text-amber-800 border border-amber-200">
                              Belum dikategorikan
                            </span>
                          ) : (
                            <span className="truncate">{r.transferId ? TX_TYPE_LABEL[r.type] : r.categoryName ?? TX_TYPE_LABEL[r.type]}</span>
                          )}
                          <span>·</span>
                          <span className="truncate font-medium">{r.walletName}</span>
                          <span>·</span>
                          <span>{groupByDate ? toLocalTimeString(r.occurredAt, tz) : formatDateId(r.occurredAt, tz)}</span>
                          {r.status === "pending" && <span className="font-semibold text-primary">· terjadwal</span>}
                        </div>
                      </div>
                      <div className="shrink-0 text-[15px]">
                        <TxAmount type={r.type} signed={r.signed} />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
