import { restoreTransactionAction } from "@/app/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { Empty, PageHeader, TX_TYPE_LABEL, TxAmount } from "@/components/ui";
import { formatDateId } from "@/lib/dates";
import { requireUser } from "@/server/auth";
import { listTrash, TRASH_DAYS } from "@/server/transactions";
import { getUserTimezone } from "@/server/wallets";

export const metadata = { title: "Sampah" };

export default async function TrashPage() {
  const { user, db } = await requireUser();
  const tz = await getUserTimezone(db, user.id);
  const items = await listTrash(db, user.id);
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Sampah" back="/menu" />
      <p className="mb-3 text-sm text-muted">Transaksi yang dihapus tampil di sini selama {TRASH_DAYS} hari dan bisa dipulihkan. Jejaknya tetap tersimpan di log.</p>
      {items.length === 0 ? (
        <Empty>Sampah kosong.</Empty>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
          {items.map((t) => (
            <li key={t.id} className="flex items-center gap-3 px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold text-[#0F172A]">{t.description || t.categoryName || TX_TYPE_LABEL[t.type]}</div>
                <div className="text-xs text-muted">
                  {t.transferId ? "Transfer" : t.categoryName} · {t.walletName} · Transaksi {formatDateId(t.occurredAt, tz)}
                  {t.deletedAt ? ` · Dihapus ${formatDateId(t.deletedAt, tz)}` : ""}
                </div>
              </div>
              <TxAmount type={t.type} signed={t.signed} />
              <ConfirmButton action={restoreTransactionAction.bind(null, t.id)} label="Pulihkan" variant="ghost" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
